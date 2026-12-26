import {useMemo, useState} from "react";

import {matcher, toggled} from "../controls/filter";
import Icon, {COLORS, type IconName} from "../controls/Icon";
import List from "../controls/List";
import Search from "../controls/Search";
import TopicChips from "../controls/TopicChips";
import {rowsOf, type TreeNode} from "../controls/treeNodes";
import {KINDS} from "../flow/looks";
import {tokensOf, withSpaces} from "../flow/luau";
import {type Component, type Example, type FlowKind, type Group, type Pack, type Piece, subjectOf, type Topic} from "../flow/pack";
import {VALUE_GROUPS} from "../flow/values";

const HEAD = 72;
const CHIP_LINE = 26;
const ADVANCED_LINE = 22;
const CHIP_WIDTH = 78;
const ROW = 26;
const TALL_ROW = 40;
const PREVIEW = 210;
const SHORT_PREVIEW = 104;

type Item = {piece: Piece; example?: undefined} | {example: Example; piece?: undefined};
type Shows = "list" | "tiles";
type Sorts = "does" | "about";
export type Tab = "blocks" | "components" | "examples" | "values";

const TABS: [Tab, string][] = [
  ["blocks", "Blocks"],
  ["components", "Components"],
  ["examples", "Examples"],
];

const HINTS: Record<Tab, string> = {
  blocks: "Drag a block onto a wire",
  components: "Drag a component onto a wire",
  examples: "Adds whole flows",
  values: "Changes the marked value",
};

export const componentPiece = (component: Component): Piece => ({title: component.title, note: component.note, code: component.call, components: [component], icon: "piece", color: COLORS.area, topic: component.topic, expert: component.expert});
const savedPiece = (component: Component): Piece => ({...componentPiece(component), topic: component.topic ?? "own", saved: component, holes: Object.values(component.holes ?? {})});

function leaf(piece: Piece, group: string, pack: Pack): TreeNode<Item> {
  const {icon, color} = piece.topic === undefined || piece.topic === "logic" ? {icon: piece.icon ?? "play", color: piece.color ?? COLORS.door} : subjectOf(pack, piece.topic);
  return {key: `${group} ${piece.title}`, title: piece.title, icon, color, value: {piece}};
}

function folders(groups: Group<Piece>[], pack: Pack, matches: (text: string) => boolean, startsOpen: boolean): TreeNode<Item>[] {
  return groups.flatMap(({title, items}) => {
    const children = items.filter((one) => matches(`${title} ${one.title} ${one.note} ${one.code}`)).map((one) => leaf(one, title, pack));
    return children.length === 0 ? [] : [{key: title, title, icon: "folder" as IconName, color: COLORS.quiet, count: children.length, startsOpen, children}];
  });
}

const topicOf = (piece: Piece): Topic => piece.topic ?? "logic";

function byTopic(groups: Group<Piece>[], {topics}: Pack): Group<Piece>[] {
  const all = groups.flatMap(({items}) => items);
  return Object.entries(topics).map(([topic, {title}]) => ({title, items: all.filter((one) => topicOf(one) === topic)}));
}

function Tiles({nodes, chosen, height, onPick}: {nodes: TreeNode<Item>[]; chosen?: string; height: number; onPick: (node: TreeNode<Item>) => void}) {
  const leaves = (node: TreeNode<Item>): TreeNode<Item>[] => (node.children === undefined ? [node] : node.children.flatMap(leaves));
  return (
    <div className="flow-pieces" style={{height}}>
      {nodes.map((group) => (
        <div key={group.key} className="flow-piece-group">
          <span className="guide-heading">{group.title}</span>
          <div className="flow-piece-row">
            {leaves(group).map((node) => (
              <div key={node.key} className={node.key === chosen ? "flow-piece on" : "flow-piece"} onClick={() => onPick(node)}>
                <Icon name={node.icon} size={18} color={node.color} />
                <span className="flow-piece-title">{node.title}</span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function exampleNodes(examples: Example[], pack: Pack, matches: (text: string) => boolean): TreeNode<Item>[] {
  const shown = examples.filter(({title, note, topic, kind}) => matches(`${title} ${note} ${topic} ${KINDS[kind].title}`));
  const byKind = Map.groupBy(shown, ({kind}) => kind);
  const kinds = (Object.keys(KINDS) as FlowKind[]).flatMap((kind) => (byKind.has(kind) ? [{kind, inside: byKind.get(kind)!}] : []));
  return kinds.map(({kind, inside}) => ({
    ...KINDS[kind],
    key: kind,
    count: inside.length,
    startsOpen: true,
    children: [...Map.groupBy(inside, ({topic}) => topic)].map(([topic, own]) => ({
      key: `${kind} ${topic}`,
      title: topic,
      icon: "folder" as IconName,
      color: COLORS.quiet,
      count: own.length,
      children: own.map((example) => {
        const {icon, color} = example.subject === undefined ? KINDS[kind] : subjectOf(pack, example.subject);
        return {key: `${kind} ${example.title}`, title: example.title, icon, color, value: {example}};
      }),
    })),
  }));
}

export function exampleText({flows = {}, code}: Example) {
  const written = Object.entries(flows).map(([name, inside]) => `function Script:${name}\n${inside.split("\n").map((line) => `\t${line}`).join("\n")}\nend`);
  return [...written, ...(code === undefined ? [] : [code])].join("\n\n");
}

const noteOf = ({value}: TreeNode<Item>) => (value === undefined ? "" : (value.example ?? value.piece).note);

function Preview({item, simple, onAdd, onEditSaved, onForget}: {item: Item; simple: boolean; onAdd: () => void; onEditSaved: (component: Component) => void; onForget: (component: Component) => void}) {
  const saved = item.piece?.saved;
  const {title, note} = item.example ?? item.piece;
  const code = item.example !== undefined ? exampleText(item.example) : (item.piece.components?.[0]?.code ?? item.piece.code);
  return (
    <div className="flow-preview" style={{height: simple ? SHORT_PREVIEW : PREVIEW}}>
      <div className="flow-preview-head">
        <span className="strong line-name">{title}</span>
        <div className="grow" />
        <button className="action primary" onClick={onAdd}>
          <Icon name="add" size={11} color={COLORS.white} />
          <span>Add</span>
        </button>
      </div>
      {note !== "" && <span className="quiet">{note}</span>}
      {simple && <span className="guide-note">{item.piece?.begins !== undefined || item.example !== undefined ? "Starts something new" : "Goes at the end, or drag it to a +"}</span>}
      {saved !== undefined && (
        <div className="flow-picker-path">
          <button className="link" onClick={() => onEditSaved(saved)}>
            Edit
          </button>
          <button className="link" onClick={() => onForget(saved)}>
            Remove from my components
          </button>
        </div>
      )}
      {!simple && <div className="flow-preview-code">
        {withSpaces(code).split("\n").map((line, at) => (
          <pre key={at} className="flow-preview-line">
            {tokensOf(line).map(({text, color}, index) => (
              <span key={index} style={{color}}>
                {text}
              </span>
            ))}
          </pre>
        ))}
      </div>}
    </div>
  );
}

interface Props {
  simple: boolean;
  advanced: boolean;
  onAdvanced: () => void;
  who: string;
  pack: Pack;
  saved: Component[];
  own: Piece[];
  without?: Piece;
  others: Group<Piece>[];
  width: number;
  height: number;
  aimed: boolean;
  changing: boolean;
  onPiece: (piece: Piece) => void;
  onExample: (example: Example) => void;
  onDrag: (piece: Piece, event: {clientX: number; clientY: number}) => void;
  onWrite: () => void;
  onEditSaved: (component: Component) => void;
  onForget: (component: Component) => void;
}

export default function Library({simple, advanced, onAdvanced, who, pack, saved, own: made, without, others, width, height, aimed, changing, onPiece, onExample, onDrag, onWrite, onEditSaved, onForget}: Props) {
  const [picked, setPicked] = useState<Tab>("blocks");
  const [words, setWords] = useState("");
  const [turned, setTurned] = useState<ReadonlySet<string>>(new Set());
  const [chosen, setChosen] = useState<{key: string; item: Item} | null>(null);
  const [on, setOn] = useState<ReadonlySet<Topic>>(new Set());
  const [shows, setShows] = useState<Shows>("list");
  const [sorts, setSorts] = useState<Sorts>("does");
  const tab = changing ? "values" : picked;
  const examples = useMemo(() => pack.examples.filter((one) => (one.who === who || one.who === "any") && (!simple || advanced || one.expert !== true)), [pack, who, simple, advanced]);
  const groups = useMemo(() => {
    const own: Group<Piece>[] = [{title: simple ? `In this ${pack.thing}` : "In this script", items: made.filter((one) => one !== without)}, ...others, {title: "Saved by you", items: saved.map(savedPiece)}, ...pack.components.map(({title, items}) => ({title, items: items.map(componentPiece)}))];
    const isStart = ({items}: Group<Piece>) => items.some(({begins}) => begins !== undefined);
    const blocks = simple ? [...pack.blocks.filter((one) => !isStart(one)), ...pack.blocks.filter(isStart)] : pack.blocks;
    return (tab === "blocks" ? blocks : own).map(({title, items}) => ({title, items: items.filter(({expert}) => !simple || advanced || expert !== true)}));
  }, [tab, pack, made, without, others, saved, simple, advanced]);
  const topics = useMemo(() => [...new Set(tab === "examples" ? examples.map(({subject = "logic"}) => subject) : groups.flatMap(({items}) => items.map(topicOf)))], [tab, groups, examples]);
  const nodes = useMemo(() => {
    const matches = matcher(words);
    const isOn = (topic: Topic) => on.size === 0 || on.has(topic);
    if (tab === "values") return folders(VALUE_GROUPS, pack, matches, true);
    if (tab === "examples") return exampleNodes(examples.filter(({subject = "logic"}) => isOn(subject)), pack, matches);
    const shownGroups = groups.map(({title, items}) => ({title, items: items.filter((one) => isOn(topicOf(one)))}));
    return folders(sorts === "about" ? byTopic(shownGroups, pack) : shownGroups, pack, matches, true);
  }, [tab, groups, examples, words, on, sorts]);
  const chipLines = tab === "values" ? 0 : Math.ceil(topics.length / Math.floor((width - 12) / CHIP_WIDTH));
  const hasAdvanced = simple && tab !== "values";
  const head = HEAD + chipLines * CHIP_LINE + (hasAdvanced ? ADVANCED_LINE : 0);
  const row = simple && tab !== "values" ? TALL_ROW : ROW;
  const rows = useMemo(() => rowsOf(nodes, turned, words.trim() !== ""), [nodes, turned, words]);
  const add = ({piece, example}: Item) => (example === undefined ? onPiece(piece) : onExample(example));
  const pick = (next: Tab) => {
    setPicked(next);
    setChosen(null);
    setOn(new Set());
  };
  const isDirect = aimed || changing;
  const shown = isDirect ? null : chosen;
  const listHeight = height - head - (shown === null ? 0 : simple ? SHORT_PREVIEW : PREVIEW);
  const choose = (node: TreeNode<Item>) => {
    if (node.value === undefined) return setTurned(toggled(turned, node.key));
    if (isDirect && node.value.piece !== undefined) return onPiece(node.value.piece);
    setChosen({key: node.key, item: node.value});
  };
  return (
    <div className="column">
      <div className="flow-library-head" style={{height: head}}>
        <div className="flow-tabs">
          {changing && <span className="strong">Change the value</span>}
          {!changing && TABS.map(([key, title]) => (
            <button key={key} className={tab === key ? "action on" : "action"} onClick={() => pick(key)}>
              {title}
            </button>
          ))}
          <div className="grow" />
          {tab === "components" && (!simple || advanced) && (
            <button className="action" onClick={onWrite}>
              <Icon name="script" size={11} />
              <span>Write</span>
            </button>
          )}
        </div>
        <div className="flow-library-search">
          <Search hint={isDirect && !changing ? "Click one to add it at +" : simple && !changing ? "Search" : HINTS[tab]} value={words} onChange={setWords} />
          {!changing && tab !== "examples" && (
            <button className="action" onClick={() => setSorts(sorts === "does" ? "about" : "does")}>
              {sorts === "does" ? "By what it does" : "By subject"}
            </button>
          )}
          {!changing && (
            <button className="tool-button" onClick={() => setShows(shows === "list" ? "tiles" : "list")}>
              <Icon name={shows === "list" ? "assets" : "list"} size={12} color={COLORS.quiet} />
            </button>
          )}
        </div>
        {tab !== "values" && <TopicChips subjects={pack.topics} topics={topics} on={on} onTurn={(topic) => setOn(toggled(on, topic))} />}
        {hasAdvanced && (
          <button className="link" onClick={onAdvanced}>
            {advanced ? "Hide advanced" : "Show advanced"}
          </button>
        )}
      </div>
      {shows === "tiles" && !changing ? <Tiles nodes={nodes} chosen={shown?.key} height={listHeight} onPick={choose} /> : <List items={rows} row={row} height={listHeight} keyOf={({node}) => node.key}>
        {({node, depth, open}) => (
          <div
            className={shown?.key === node.key ? "line chosen" : "line"}
            style={{height: row, paddingLeft: 6 + depth * 14}}
            onPointerDown={(event) => !changing && node.value?.piece && onDrag(node.value.piece, event)}
            onClick={() => choose(node)}
          >
            {node.children !== undefined && <Icon name={open ? "closed" : "open"} size={9} color={COLORS.quiet} />}
            <Icon name={node.icon} size={12} color={node.color} />
            <div className="flow-library-words">
              <span className={depth === 0 ? "line-name strong" : "line-name"}>{node.title}</span>
              {row === TALL_ROW && noteOf(node) !== "" && <span className="guide-note">{noteOf(node)}</span>}
            </div>
            {node.count !== undefined && <span className="tree-count">{node.count}</span>}
          </div>
        )}
      </List>}
      {shown !== null && <Preview item={shown.item} simple={simple} onAdd={() => add(shown.item)} onEditSaved={onEditSaved} onForget={(component) => {
        setChosen(null);
        onForget(component);
      }} />}
    </div>
  );
}
