import {useEffect, useMemo, useState} from "react";

import {matcher, toggled} from "../controls/filter";
import Icon, {COLORS} from "../controls/Icon";
import List from "../controls/List";
import Search from "../controls/Search";
import Title from "../controls/Title";
import {KINDS} from "../flow/looks";
import {codeOf} from "../flow/node";
import {doesOf, fileTitle, isTestFile, type Line, linesOf, sharedLines} from "../flow/outline";
import type {Pack} from "../flow/pack";
import type {Project, Source, Target, Trigger} from "../flow/project";

const HEAD = 52;
const COLUMNS = 28;
const HELPERS = "helpers";
const ROW = 28;

type Row =
  | {kind: "section"; key: string; title: string; about: string; sum: string; count: number; open: boolean}
  | {kind: "trigger"; key: string; trigger: Trigger; does: string; repeats: boolean; open: boolean}
  | {kind: "line"; key: string; line: Line}
  | {kind: "helper"; key: string; helper: Helper};

interface Helper {
  source: Source;
  users: string;
}

interface Section {
  key: string;
  title: string;
  about: string;
  startsOpen: boolean;
  triggers: Trigger[];
}

const isTest = ({target}: Trigger) => isTestFile(target.source);

function sectionsOf(triggers: Trigger[]): Section[] {
  const starts = triggers.filter(({heard}) => heard.isMod === true);
  const others = triggers.filter((one) => one.heard.isMod !== true && !isTest(one));
  const files = [...Map.groupBy(others, ({target}) => target.source)].map(([source, own]) => ({key: source.name, title: fileTitle(source), about: source.name, startsOpen: false, triggers: own}));
  const tests = triggers.filter((one) => one.heard.isMod !== true && isTest(one));
  return [
    {key: "mod", title: "The start", about: "Starts here", startsOpen: true, triggers: starts},
    ...files,
    {key: "tests", title: "Tests", about: "Only while testing", startsOpen: false, triggers: tests},
  ].filter((section) => section.triggers.length > 0);
}

function helpersOf({sources, triggers, entriesOf, usedBy}: Project): Helper[] {
  const busy = new Set(triggers.map(({target}) => target.source));
  return sources.filter((source) => !busy.has(source) && !isTestFile(source)).map((source) => {
    const flows = entriesOf(source).flatMap(({node}) => (node === undefined ? [] : [{source, node, parents: []}]));
    const users = new Set(flows.flatMap(usedBy).map((user) => user.source).filter((user) => user !== source));
    return {source, users: [...users].map(fileTitle).join(", ")};
  });
}

const wordsIn = ({heard, target, owner}: Trigger, does: string) =>
  `${heard.title} ${heard.raw} ${does} ${target.source.name} ${codeOf(target.source.text, target.node)} ${owner?.node.note ?? ""}`;

function LineRow({line, onTurn, onOpen, onJump}: {line: Line; onTurn: () => void; onOpen: (target: Target) => void; onJump: (trigger: Trigger) => void}) {
  const {depth, icon, color, title, text, target, open, jump} = line;
  const press = () => {
    if (jump !== undefined) return onJump(jump);
    if (open !== undefined) onTurn();
  };
  return (
    <div className="flow-map-line" style={{paddingLeft: 34 + depth * 18}} onClick={press}>
      {open === undefined ? <div className="flow-map-space" /> : <Icon name={open ? "closed" : "open"} size={9} color={COLORS.area} />}
      <Icon name={icon} size={11} color={color} />
      <span className={jump === undefined ? "flow-title" : "flow-title flow-map-jump"}>{title}</span>
      <span className="flow-raw">{text}</span>
      <div className="grow" />
      {target !== undefined && (
        <button
          className="link"
          onClick={(event) => {
            event.stopPropagation();
            onOpen(target);
          }}
        >
          Open
        </button>
      )}
    </div>
  );
}

interface Props {
  project: Project;
  pack: Pack;
  title: string;
  width: number;
  height: number;
  onOpen: (target: Target) => void;
  onFile: (name: string) => void;
  onMap: () => void;
  onRename?: (key: string, title: string) => void;
}

export default function MapView({project, pack, title, width, height, onOpen, onFile, onMap, onRename}: Props) {
  const [words, setWords] = useState("");
  const [turned, setTurned] = useState<ReadonlySet<string>>(new Set());
  const [reveal, setReveal] = useState<string | null>(null);
  useEffect(() => setReveal(null), [reveal]);
  const turn = (key: string) => setTurned(toggled(turned, key));
  const sections = useMemo(() => sectionsOf(project.triggers), [project]);
  const helpers = useMemo(() => helpersOf(project), [project]);
  const rows = useMemo(() => {
    const matches = matcher(words);
    const main = sections.flatMap((section): Row[] => {
      const shown = section.triggers.map((trigger) => ({trigger, does: doesOf(trigger, project, pack)})).filter(({trigger, does}) => matches(wordsIn(trigger, does)));
      if (shown.length === 0) return [];
      const {key, title: name, about, startsOpen} = section;
      const open = words !== "" || turned.has(key) !== startsOpen;
      const head: Row = {kind: "section", key, title: name, about, sum: [...new Set(shown.map((one) => one.does))].join(", "), count: shown.length, open};
      if (!open) return [head];
      const inside = shown.flatMap(({trigger, does}, at): Row[] => {
        const isOpen = turned.has(trigger.key);
        const lines = isOpen ? [...sharedLines(trigger, "to", project, turned), ...linesOf(trigger.target, trigger.key, 0, project, pack, turned), ...sharedLines(trigger, "from", project, turned)] : [];
        const repeats = at > 0 && !turned.has(shown[at - 1]!.trigger.key) && shown[at - 1]!.trigger.owner?.node === trigger.owner?.node && trigger.owner !== undefined;
        return [{kind: "trigger", key: trigger.key, trigger, does, repeats, open: isOpen}, ...lines.map((line): Row => ({kind: "line", key: line.key, line}))];
      });
      return [head, ...inside];
    });
    const shown = helpers.filter(({source, users}) => matches(`${fileTitle(source)} ${source.name} ${users}`));
    if (shown.length === 0) return main;
    const open = words !== "" || turned.has(HELPERS);
    const head: Row = {kind: "section", key: HELPERS, title: "Helpers", about: "Files that other files use", sum: shown.map(({source}) => fileTitle(source)).join(", "), count: shown.length, open};
    return [...main, head, ...(open ? shown.map((helper): Row => ({kind: "helper", key: `helper ${helper.source.name}`, helper})) : [])];
  }, [sections, helpers, words, turned, project, pack]);
  const jump = ({key}: Trigger) => {
    const section = sections.find(({triggers}) => triggers.some((one) => one.key === key))!;
    const isShut = turned.has(section.key) === section.startsOpen;
    setWords("");
    setTurned(new Set([...(isShut ? toggled(turned, section.key) : turned), key]));
    setReveal(key);
  };
  const renaming = (key: string | undefined) => (key === undefined || onRename === undefined ? undefined : (name: string) => onRename(key, name));
  const half = Math.floor(width * 0.55);
  const side = Math.floor(width * 0.3);
  const closed = [...sections.filter(({startsOpen}) => !startsOpen).map(({key}) => key), HELPERS];
  const isAllOpen = closed.every((key) => turned.has(key));
  const reacts = project.triggers.filter((one) => one.heard.isMod !== true && !isTest(one));

  const rowOf = (row: Row) => {
    if (row.kind === "line") return <LineRow line={row.line} onTurn={() => turn(row.key)} onOpen={onOpen} onJump={jump} />;
    if (row.kind === "section") {
      return (
        <div className="flow-map-section" onClick={() => turn(row.key)}>
          <div className="flow-map-when" style={{width: side}}>
            <Icon name={row.open ? "closed" : "open"} size={9} color={COLORS.quiet} />
            <span className="strong">{row.title}</span>
            <span className="flow-raw">{row.about}</span>
          </div>
          <span className="flow-map-sum">{row.open ? "" : row.sum}</span>
          <span className="tree-count">{row.count}</span>
        </div>
      );
    }
    if (row.kind === "helper") {
      const {source, users} = row.helper;
      return (
        <div className="flow-map-trigger" onClick={() => onFile(source.name)}>
          <div className="flow-map-when" style={{width: half}}>
            <Icon name="script" size={12} color={COLORS.area} />
            <span className="flow-title flow-map-title">{fileTitle(source)}</span>
            <span className="flow-raw">{source.name}</span>
          </div>
          <span className="flow-map-sum">{users === "" ? "No other file here calls it" : `Used by ${users}`}</span>
        </div>
      );
    }
    const {heard, target, owner} = row.trigger;
    const {icon, color} = KINDS[heard.kind];
    const does = owner ?? target;
    const next = [...new Map(project.links().filter(({from}) => from === row.trigger).map(({to}) => [to.heard.title, to])).values()];
    const isOff = owner !== undefined && project.startedBy(owner).length === 0;
    return (
      <div className={row.open ? "flow-map-trigger open" : "flow-map-trigger"} onClick={() => turn(row.key)}>
        <div className="flow-map-when" style={{width: half}}>
          <Icon name={row.open ? "closed" : "open"} size={9} color={COLORS.quiet} />
          <Icon name={icon} size={12} color={color} />
          <Title className="flow-title flow-map-title" title={heard.title} onRename={row.open ? renaming(heard.nameKey) : undefined} />
          <span className="flow-raw">{heard.raw}</span>
        </div>
        <Icon name="open" size={10} color={COLORS.faint} />
        <button
          className={row.repeats ? "flow-map-does repeats" : "flow-map-does"}
          onClick={(event) => {
            event.stopPropagation();
            onOpen(does);
          }}
        >
          {row.does}
        </button>
        {isOff && <span className="flow-map-off">Nothing turns this on</span>}
        {next[0] !== undefined && (
          <button
            className="flow-map-next"
            onClick={(event) => {
              event.stopPropagation();
              jump(next[0]!);
            }}
          >
            {`passes a value to: ${next[0].heard.title}${next.length > 1 ? ` +${next.length - 1}` : ""}`}
          </button>
        )}
      </div>
    );
  };
  return (
    <div className="flow-map" style={{width, height}}>
      <div className="flow-map-head" style={{height: HEAD}}>
        <span className="strong">{`What ${title} does`}</span>
        <span className="flow-map-about">{`It reacts to ${reacts.length} things, across ${new Set(reacts.map(({target}) => target.source)).size} of its ${project.sources.length} files`}</span>
        <button className="action" onClick={onMap}>
          Show as a map
        </button>
        <button className="action" onClick={() => setTurned(new Set(isAllOpen ? [] : [...turned, ...closed]))}>
          {isAllOpen ? "Close all" : "Open all"}
        </button>
        <div className="flow-map-search">
          <Search hint="Search what happens, such as shop or chest" value={words} onChange={setWords} />
        </div>
      </div>
      <div className="flow-map-columns" style={{height: COLUMNS}}>
        <span>Each line is one part and what it does. Open it to see when each thing happens.</span>
      </div>
      <List items={rows} row={ROW} height={height - HEAD - COLUMNS} shown={reveal === null ? undefined : rows.findIndex(({key}) => key === reveal)} keyOf={({key}) => key}>
        {rowOf}
      </List>
    </div>
  );
}
