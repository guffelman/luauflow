import type {CrElement} from "@getcreact/creact";
import {useEffect, useMemo, useRef, useState} from "react";

import {followPointer} from "../controls/drag";
import Icon, {COLORS} from "../controls/Icon";
import NameField from "../controls/NameField";
import Title from "../controls/Title";
import {isSameCode, nameIn, savedFrom} from "../flow/components";
import {type Detail, type Details, flowKey, type Gone, namesFrom, stepKey, stepWith, withDetail} from "../flow/details";
import {endSlot, extracted, withBranch, hasFunction, ownerOf, styled, withCode, withExample, type Lift, withFlow, withFlowAbove, withoutPart, withoutStep, withNeeds, withPiece, withRoom, withSpread, withStepAt, withValue, wrapped} from "../flow/edit";
import {guideRows, guideTitle, momentOf, NEAR_GROUPS, noteOf, originIn, type Offer, type Scope, scopeAt, type SignBox, textWith} from "../flow/guide";
import {around, asks, canAsk, clashOf, fitted, freeSetting, isWritten, parentsOf, withSavedDetails} from "../flow/inside";
import type {PlacedSlot} from "../flow/layout";
import {type FlowEntry, KINDS, wordsOf} from "../flow/looks";
import {occasionsOf} from "../flow/moments";
import {flowNameOf, nameProblem} from "../flow/names";
import {type Answer, isNamedFlow, methodOf, type Node} from "../flow/node";
import {type Owned, ownedIn} from "../flow/own";
import {answeredWith, beginsFlow, type Component, type Example, type FlowKind, type Hole, type Pack, type Piece, startOf, subjectOf} from "../flow/pack";
import {type Problem, problemsOf} from "../flow/problems";
import {readProject, type Source, type Target} from "../flow/project";
import {type Run, trialOf} from "../flow/run";
import {type Change, isUsed, withAnswer, withoutAnswer, withoutSetting, withSetting, withStart} from "../flow/settings";
import {sharedPieces} from "../flow/shared";
import {nodeAt, type World} from "../flow/world";
import Canvas from "./Canvas";
import type {CardEdits} from "./Card";
import ComponentMaker from "./ComponentMaker";
import FlowDetails, {type Parts} from "./FlowDetails";
import Library from "./Library";
import LinkStrip, {linkRows} from "./LinkStrip";
import OccasionList from "./OccasionList";
import Picker from "./Picker";
import ProblemList, {PROBLEM_LIST_WIDTH} from "./ProblemList";
import RecipeForm from "./RecipeForm";
import RunBar, {RUN_BAR} from "./RunBar";
import StartPage from "./StartPage";
import StepDetails from "./StepDetails";
import {useTrial} from "./useTrial";

const NARROW = 1100;
const WIDE_SIDES = {side: 236, library: 336};
const NARROW_SIDES = {side: 192, library: 292};
const READ_ROOM = 44;

export interface FlowHost {
  answers: (text: string) => Answer | null;
  ask: (text: string) => void;
  onChecking: (now: boolean) => void;
  saved: Component[];
  save: (components: Component[]) => void;
}

interface Props {
  name: string;
  who: string;
  textOf: (file: string) => string;
  files?: Source[];
  wanted?: Target | null;
  pack: Pack;
  plugin: string;
  simple: boolean;
  host: FlowHost;
  width: number;
  height: number;
  onChange: (changes: Change[], details?: Details) => void;
  onShow?: (target: Target) => void;
  onMap?: () => void;
  details?: Details;
  editing?: Component;
  onEditSaved: (component: Component) => void;
  onLeave?: () => void;
  run?: Run;
  world?: World;
  own?: Pack["choices"];
  offered?: Example;
  onOffered?: () => void;
}

type Panel = {type: "flow"} | {type: "step"; file: string; key: string};

const LETTER = 7;
const SENTENCE_LINES = 2;

function fitting(words: string, width: number) {
  const most = Math.floor(width / LETTER) * SENTENCE_LINES;
  return words.length > most ? `${words.slice(0, most)}…` : words;
}

const recipeKey = (script: string, {title}: Example) => `${script.replace("/", " ").trim()}: ${title}`;

const ALONE: Source[] = [];
const NO_DETAILS: Details = {};

function withOwn(choices: Pack["choices"], own: Pack["choices"] = {}): Pack["choices"] {
  const kinds = Object.keys(own).map((kind) => {
    const known = choices[kind] ?? [];
    const codes = new Set(known.map(({code}) => code));
    return [kind, [...known, ...(own[kind] ?? []).filter(({code}) => !codes.has(code))]];
  });
  return {...choices, ...Object.fromEntries(kinds)};
}

function Names({entries, width, shown, problemOf, onPick, onMake}: {entries: FlowEntry[]; width: number; shown?: string; problemOf: (words: string) => string; onPick: (key: string) => void; onMake: (words: string) => void}) {
  return (
    <div className="flow-names" style={{width}}>
      <NameField button="New flow" hint="What does it do?" problemOf={problemOf} onMake={onMake} />
      {(Object.keys(KINDS) as FlowKind[]).map((kind) => {
        const own = entries.filter((entry) => entry.kind === kind);
        const {title, icon, color, about} = KINDS[kind];
        return (
          <div key={kind} className="flow-group">
            <div className="flow-group-head">
              <Icon name={icon} size={12} color={color} />
              <span className="strong">{title}</span>
              <div className="grow" />
              <span className="tree-count">{own.length}</span>
            </div>
            {own.length === 0 && <div className="flow-none">{about}</div>}
            {own.map((entry) => (
              <div key={entry.key} className={entry.key === shown ? "flow-name chosen" : "flow-name"} onClick={() => onPick(entry.key)}>
                <span className="line-name">{entry.title}</span>
                {entry.note !== "" && <span className="flow-small">{entry.note}</span>}
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}

export default function FlowEditor({name, who, textOf, files = ALONE, wanted: asked, pack: basePack, plugin, simple, host, width, height, onChange, onShow, onMap, details: givenDetails, editing, onEditSaved, onLeave, run, world, own, offered, onOffered}: Props) {
  const text = textOf(name);
  const details = givenDetails ?? NO_DETAILS;
  const names = useMemo(() => namesFrom(details), [details]);
  const good = useRef<Source | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [slot, setSlot] = useState<PlacedSlot | null>(null);
  const [aimed, setAimed] = useState<{source: Source; node: Node; hole?: Hole; scope?: Scope} | null>(null);
  const [menu, setMenu] = useState<{sign: SignBox; source: Source; x: number; y: number} | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [advanced, setAdvanced] = useState(false);
  const keysBefore = useRef<ReadonlySet<string> | null>(null);
  const [dragging, setDragging] = useState<{title: string; x: number; y: number} | null>(null);
  const [showsProblems, setShowsProblems] = useState(false);
  const [recipe, setRecipe] = useState<Example | null>(null);
  const [making, setMaking] = useState(false);
  const [told, setTold] = useState("");
  const [panel, setPanel] = useState<Panel | null>(editing === undefined ? null : {type: "flow"});
  const near = useRef<(x: number, y: number) => PlacedSlot | null>(() => null);
  const box = useRef<CrElement>(null);
  const wanted = useRef<string | null>(editing === undefined ? null : methodOf(editing.name));
  const dismiss = () => {
    setSlot(null);
    setAimed(null);
    setMenu(null);
  };
  useEffect(() => {
    dismiss();
    setPanel((one) => (one?.type === "step" ? null : one));
  }, [name]);
  const latest = host.answers(text);
  useEffect(() => host.ask(text), [name, text]);
  const source = useMemo(() => {
    const kept = files.find((file) => file.name === name);
    if (kept?.text === text) return kept;
    if (latest?.problem === "") return {name, text, body: latest.body};
    return good.current?.name === name ? good.current : (kept ?? null);
  }, [latest, name, text, files]);
  good.current = source;
  const project = useMemo(() => (source === null ? null : readProject([source, ...files.filter((file) => file.name !== name)], basePack, names)), [source, files, basePack, names]);
  const owned = useMemo((): Owned => (project === null ? new Map() : ownedIn(project, basePack, details)), [project, basePack, details]);
  const pack = useMemo(() => ({...basePack, choices: withOwn(basePack.choices, own), own: owned}), [basePack, owned, own]);
  const entries = useMemo(() => (source === null || project === null ? [] : project.entriesOf(source)), [source, project]);
  const occasions = useMemo(() => (simple && source !== null && project !== null ? occasionsOf(source, entries, project, pack, advanced) : []), [simple, advanced, source, entries, project, pack]);
  const problems = useMemo(() => (source === null || project === null ? [] : problemsOf(source, project, pack)), [source, project, pack]);
  const others = useMemo(() => (source === null || project === null ? [] : sharedPieces(project, source, owned)), [source, project, owned]);
  const ownPieces = useMemo(() => [...owned].flatMap(([node, {piece}]) => (source?.body.steps.includes(node) ? [piece] : [])), [source, owned]);
  const saved = useMemo(() => host.saved.filter((one) => one.plugin === undefined || one.plugin === plugin), [host.saved, plugin]);
  const answered = useRef<Target | null>(null);
  useEffect(() => {
    if (!asked || asked === answered.current || asked.source.name !== name) return;
    const target = entries.find(({node}) => node?.code[0] === asked.node.code[0] && node.kind === asked.node.kind);
    if (target === undefined) return;
    answered.current = asked;
    setPicked(target.key);
  }, [asked, entries]);
  useEffect(() => {
    const target = entries.find(({node}) => node?.name !== undefined && methodOf(node.name) === wanted.current);
    if (target === undefined) return;
    wanted.current = null;
    setPicked(target.key);
  }, [entries]);

  useEffect(() => {
    const before = keysBefore.current;
    const fresh = before === null ? undefined : occasions.find(({key}) => !before.has(key));
    if (fresh === undefined) return;
    keysBefore.current = null;
    setPicked(fresh.key);
  }, [occasions]);
  useEffect(() => {
    if (!world?.pointed || source === null || source.text !== text) return;
    const {aim, code} = world.pointed;
    world.onTaken();
    setPicked(aim.flow);
    const node = nodeAt(source, aim.span);
    if (code !== null && node !== undefined) attempt([{name, text: withValue(text, node, code)}]);
  }, [world?.pointed, source]);
  useEffect(() => {
    if (offered === undefined || source === null || source.text !== text) return;
    onOffered!();
    addExample(offered);
  }, [offered, source]);
  const attempt = useTrial({
    project,
    details,
    textOf,
    answers: host.answers,
    ask: host.ask,
    onChecking: host.onChecking,
    onRefused: (problem) => setTold(`That would break the ${pack.thing}, so nothing was changed. ${problem}`),
    onDone: (changes, next, moved) => {
      if (panel?.type === "step" && moved.has(panel.file)) {
        const key = moved.get(panel.file)!.get(panel.key);
        setPanel(key === undefined ? null : {...panel, key});
      }
      onChange(changes, next);
    },
  });

  const problem = latest?.problem ?? "";
  const begins = entries.filter(({node}) => node !== undefined && beginsFlow(pack, methodOf(node.name ?? "")));
  const occasion = occasions.find(({key}) => key === picked) ?? occasions[0];
  const entry = (simple ? occasion : undefined) ?? entries.find(({key}) => key === picked) ?? begins.find(({block}) => block.steps.length > 0) ?? begins[0] ?? entries[0];
  if (source === null || project === null || entry === undefined) return <div className="flow-empty" style={{width, height}}>{problem === "" ? "Reading the script" : problem}</div>;

  const isCurrent = source.text === text;
  const apply = (changes: Change[], given?: Details, gone?: Gone) => {
    setTold("");
    dismiss();
    attempt(changes, given, gone);
  };
  const edit = (from: Source, next: string, given?: Details, gone?: Gone) => apply([{name: from.name, text: next}], given, gone);
  const pickFlow = (key: string | null) => {
    dismiss();
    setPanel(null);
    setChoosing(false);
    setPicked(key);
  };
  const addOccasion = ({begins: flow = "", code, needs, components}: Piece) => {
    const there = code === "" ? occasions.find(({node}) => node?.name !== undefined && methodOf(node.name) === flow.split("(")[0]) : undefined;
    if (there !== undefined) return pickFlow(there.key);
    keysBefore.current = new Set(occasions.map(({key}) => key));
    setChoosing(false);
    edit(source, withExample({...source, problem: ""}, {kind: "triggered", topic: "", title: "", note: "", who: "any", flows: {[flow]: code}, needs, components}, pack));
  };
  const addPiece = (piece: Piece, at: PlacedSlot | null) => {
    if (simple && piece.begins !== undefined) return addOccasion(piece);
    if (aimed !== null) return edit(aimed.source, wrapped(aimed.source.text, aimed.node, piece.code));
    const place = at ?? endSlot(entry.block);
    const from = at?.source ?? source;
    if (place === null) return;
    const {saved} = piece;
    const clash = clashOf(from, piece.components ?? []);
    if (clash !== undefined) return setTold(`There already is a different "${clash.title}" here. Give one of them another name first`);
    const made = saved === undefined ? undefined : [...owned].find(([node]) => from.body.steps.includes(node) && node.name === nameIn(from.text, saved))?.[1].piece;
    const above = around(from, place.at);
    const {code, problem: reason} = fitted(made ?? piece, above, project, pack);
    if (reason !== "") return setTold(reason);
    if (code.startsWith("self:") && !canAsk(above)) return setTold(`This flow cannot reach the components of the ${pack.thing}. Add it to a flow that starts with a moment`);
    const added = saved === undefined || made !== undefined ? details : withSavedDetails(details, from, saved);
    const target = [...owned].find(([, own]) => own.piece === piece)?.[0];
    const {text: ordered, at: spot} = target === undefined || !from.body.steps.includes(target) ? {text: from.text, at: place.at} : withFlowAbove(from.text, from.body, target, place.at);
    edit(from, withPiece(ordered, {...place, at: spot}, {...(made ?? piece), code}), added);
  };
  const addExample = (example: Example) => {
    if (example.asks !== undefined) return setRecipe(example);
    setRecipe(null);
    if (simple) keysBefore.current = new Set(occasions.map(({key}) => key));
    else wanted.current = Object.keys(example.flows ?? {})[0]?.split("(")[0] ?? null;
    setChoosing(false);
    if (example.code !== undefined) setPicked(entries[0]!.key);
    edit(source, withExample({...source, problem: ""}, example, pack));
  };
  const addFlow = (words: string) => {
    setChoosing(false);
    wanted.current = flowNameOf(words);
    edit(source, withFlow(source, wanted.current));
  };
  const flowProblem = (words: string) => {
    const own = flowNameOf(words);
    return nameProblem(own, hasFunction(source.text, own));
  };
  const makeComponent = (words: string) => {
    const own = flowNameOf(words);
    const owner = ownerOf(source.text);
    setChoosing(false);
    setPanel(givenDetails === undefined ? null : {type: "flow"});
    wanted.current = own;
    edit(source, withFlow(source, own), withDetail(details, flowKey(name, owner === undefined ? own : `${owner}:${own}`), {title: words.trim(), topic: "own"}));
  };
  const save = (component: Component) => host.save([...host.saved.filter((one) => one.name !== component.name || one.plugin !== plugin), {...component, plugin}]);
  const open = (target: Target) => (target.source.name === name ? pickFlow([...occasions, ...entries].find((one) => one.node === target.node)?.key ?? null) : onShow?.(target));

  const extract = (from: Source, step: Node, parents: Node[], title: string) => {
    const {facts} = scopeAt(from, parents, step.code[0], project, pack);
    const nearFacts = facts.filter(({group, holes}) => holes === undefined && NEAR_GROUPS.has(group ?? ""));
    const lifts: Lift[] = [];
    for (const {code, title: own} of nearFacts.filter(({code}) => !/^\w+$/.test(code) && !code.startsWith("self."))) {
      lifts.push({code, name: freeSetting(step, from, flowNameOf(own), lifts.map((one) => one.name))});
    }
    const out = extracted({...from, problem: ""}, step, parents, flowNameOf(title), isWritten(step, lifts, from.text) ? [] : lifts);
    if (out.problem !== "") return setTold(out.problem);
    const settings = Object.fromEntries(out.settings.map((own): [string, Hole] => {
      const code = lifts.find((one) => one.name === own)?.code ?? own;
      const fact = nearFacts.find((one) => one.code === code);
      if (fact === undefined) return [own, {title: wordsOf(own), kind: "any", start: "nil", from: originIn(parents, own, project, pack)}];
      const {title: named, note, kind, unit} = fact;
      return [own, {title: named, about: note, kind, unit, start: startOf(kind, pack)}];
    }));
    const made = `${out.owner}${out.name}`;
    if (from.name === name) wanted.current = out.name;
    setPanel({type: "flow"});
    edit(from, out.text, withDetail(details, flowKey(from.name, made), {title, topic: "own", settings}), {step, into: made});
  };

  const editsOf = (from: Source): CardEdits => ({
    onCode: (span, code) => edit(from, withCode(from.text, span, code)),
    onValue: (value, code) => edit(from, withValue(from.text, value, code)),
    onAim: (node) => {
      setSlot(null);
      setAimed(aimed?.node === node ? null : {source: from, node});
    },
    onAdd: ({room, added}) => edit(from, withRoom(from.text, room!, added!)),
    onRemovePart: (siblings, part) => edit(from, withoutPart(from.text, siblings.filter(({role}) => role === part.role), part)),
    onOpen: (node) => open({source: from, node, parents: []}),
    onBranch: (step, isElse) => edit(from, withBranch(from.text, step, isElse)),
    onRemove: (step) => edit(from, withoutStep(from.text, step), undefined, {step}),
    onPick: (node, hole, scope) => {
      setSlot(null);
      setAimed(aimed?.node === node ? null : {source: from, node, hole, scope});
    },
    onSign: (sign, {clientX, clientY}) => {
      const {left, top} = box.current!.getBoundingClientRect();
      setMenu({sign, source: from, x: clientX - left, y: clientY - top});
    },
    onWrap: (node, template, needs) => edit(from, withNeeds(wrapped(from.text, node, template), needs)),
    onExtract: ({step, parents}) => extract(from, step, parents, "New component"),
  });

  const pick = ({code, needs, components, fact}: Pick<Offer, "code" | "needs" | "components"> & Partial<Pick<Offer, "fact">>) => {
    if (aimed === null) return;
    const {source: from, node, hole, scope} = aimed;
    const isWords = hole?.kind === "text" && fact !== undefined && (node.kind === "text" || node.kind === "filled text");
    edit(from, withNeeds(isWords ? withValue(from.text, node, textWith(node, code, scope!)) : wrapped(from.text, node, code), needs, components));
  };
  const pointAt = aimed?.hole === undefined || aimed.source.name !== name ? undefined : world?.kinds[aimed.hole.kind];
  const point = () => {
    if (aimed?.hole !== undefined) world!.onPoint({kind: aimed.hole.kind, span: aimed.node.code, flow: entry.key});
  };
  const fix = ({at, words, aim}: Problem) => {
    setShowsProblems(false);
    setSlot(null);
    setAimed(aim === undefined ? null : {source, node: aim.node, hole: aim.hole, scope: scopeAt(source, aim.parents, aim.node.code[0], project, pack)});
    if (aim === undefined) setTold(words);
    const found = occasions.find(({node}) => node !== undefined && node.code[0] <= at && at < node.code[1]);
    setChoosing(false);
    setPicked(found?.key ?? entries.findLast(({node}) => node !== undefined && node.code[0] <= at && at < node.code[1])?.key ?? null);
  };

  const drag = (piece: Piece, event: {clientX: number; clientY: number}) => {
    const {clientX, clientY} = event;
    let target: PlacedSlot | null = null;
    let isMoving = false;
    followPointer(
      event,
      (dx, dy) => {
        if (Math.hypot(dx, dy) < 5) return;
        isMoving = true;
        target = near.current(clientX + dx, clientY + dy);
        const {left, top} = box.current!.getBoundingClientRect();
        setDragging({title: piece.title, x: clientX + dx - left, y: clientY + dy - top});
        setSlot(target);
      },
      () => {
        setDragging(null);
        if (!isMoving) return;
        setSlot(null);
        if (target !== null) addPiece(piece, target);
      },
    );
  };

  const {side, library} = width < NARROW ? NARROW_SIDES : WIDE_SIDES;
  const canvas = width - side - library;
  const corner = box.current?.getBoundingClientRect();
  const isFlow = isNamedFlow(entry.node);
  const place: Target | undefined = entry.node === undefined ? undefined : {source, node: entry.node, parents: []};
  const nameKey = place === undefined ? undefined : project.nameKeyOf(place);
  const isOwn = place !== undefined && isFlow && owned.has(place.node);
  const ownKey = nameKey ?? "";
  const change = (key: string, next: Detail) => onChange([], withDetail(details, key, next));
  const partsOf = (target: Target): Parts => {
    const {holes, moment} = owned.get(target.node)!;
    const all = Object.fromEntries(holes);
    const detail = (next: Detail) => withDetail(details, ownKey, next);
    const top = editing === undefined ? target.node : (source.body.steps.find((one) => one.name === nameIn(source.text, editing)) ?? target.node);
    const {component, problem: reason} = savedFrom(source, top, [], project, details, basePack);
    const saved = component === undefined ? undefined : host.saved.find((one) => one.name === component.name && one.plugin === plugin);
    const {holes: savedHoles = {}} = saved ?? {};
    const fits = saved !== undefined && Object.keys(savedHoles).join() === holes.map(([own]) => own).join();
    const refuse = ({changes, problem: why}: {changes: Change[]; problem: string}, next: Detail) => (why === "" ? apply(changes, detail(next)) : setTold(why));
    const state = saved === undefined ? "new" : isSameCode(component!, saved) ? "same" : "changed";
    return {
      holes,
      topic: moment.topic,
      gives: moment.answer,
      sharing: {
        state,
        problem: reason,
        onSave: () => {
          save(component!);
          setTold(`${component!.title} is saved. Find it under Components, Saved by you`);
        },
        onUse: state !== "changed" || !fits || editing !== undefined ? undefined : () => {
          const code = styled(source.text, saved!.code).replace(/^function \w+:/, () => `function ${ownerOf(source.text)}:`);
          edit(source, withNeeds(withCode(source.text, target.node.code, code), saved!.needs, saved!.uses), withSavedDetails(details, source, saved!));
        },
      },
      onAdd: (title) => {
        const own = freeSetting(target.node, source, flowNameOf(title));
        apply(withSetting(target, own, startOf("number", pack), project), detail({settings: {...all, [own]: {title: title.trim(), kind: "number", start: startOf("number", pack)}}}));
      },
      onHole: (own, hole) => apply(hole.kind === all[own]!.kind ? [] : withStart(target, own, hole.start!, project), detail({settings: {...all, [own]: hole}})),
      onDrop: (own) => refuse(withoutSetting(target, own, project), {settings: Object.fromEntries(holes.filter(([one]) => one !== own))}),
      onGives: (hole) => (hole === undefined ? refuse(withoutAnswer(target, project), {gives: undefined}) : apply(withAnswer(target, hole.start!), detail({gives: hole}))),
      onRemove: editing !== undefined || isUsed(target, project) ? undefined : () => {
        setPanel(null);
        const {[ownKey]: _, ...others} = details;
        edit(source, withoutStep(source.text, target.node), others);
      },
    };
  };
  const stepPanel = () => {
    if (panel?.type !== "step") return null;
    const from = project.sources.find((one) => one.name === panel.file);
    const step = from === undefined ? undefined : stepWith(from, panel.key);
    if (from === undefined || step === undefined) return null;
    const parents = parentsOf(from, step);
    const scope = scopeAt(from, parents, step.code[0], project, pack);
    const target = step.kind === "call" ? project.resolve(from, step) : undefined;
    const isMade = target !== undefined && owned.has(target.node);
    const inputs = guideRows(step, scope).flatMap((row) => (row.type === "value" && row.hole.about !== undefined ? [{title: row.label, about: row.hole.about}] : []));
    return (
      <StepDetails
        key={panel.key}
        type={guideTitle(step, scope)}
        does={noteOf(step, scope)}
        inputs={inputs}
        detail={details[panel.key]}
        problemOf={flowProblem}
        onChange={(next) => change(panel.key, next)}
        onExtract={(title) => extract(from, step, parents, title.trim())}
        onOpen={isMade ? () => {
          open(target);
          setPanel({type: "flow"});
        } : undefined}
        onClose={() => setPanel(null)}
      />
    );
  };
  const flowPanel = () =>
    panel?.type !== "flow" || nameKey === undefined ? null : (
      <FlowDetails key={nameKey} title={entry.title} about={details[nameKey]?.about ?? ""} usual={occasion?.about ?? entry.note} pack={pack} parts={isOwn ? partsOf(place!) : undefined} onChange={(next) => change(nameKey, next)} onClose={() => setPanel(null)} />
    );
  const usersOf = (target: Target) => {
    const users = occasions.filter((one) => one.node !== undefined && asks(one.block, target, project));
    return users.length === 0 ? [] : [{label: "Used in", items: users.map((one) => ({title: one.title, target: {source, node: one.node!, parents: []}}))}];
  };
  const groups = !simple ? linkRows(place, project) : occasion?.isAction === true ? usersOf(place!) : [];
  const isStarting = simple && (choosing || occasions.length === 0);
  const guide = simple && occasion !== undefined ? {rows: occasion.rows, step: occasion.step, parents: occasion.parents} : undefined;
  const isBroken = !isCurrent && problem !== "";
  const heardFacts = (node?: Node) => {
    const [first] = node === undefined ? [] : (project.heard.get(node) ?? []);
    return first === undefined ? [] : momentOf(pack, first)?.facts;
  };
  const trial = simple && occasion !== undefined ? trialOf(occasion, source.text, heardFacts(occasion.node)) : undefined;
  return (
    <div ref={box} className="flow" style={{width, height}}>
      {simple ? <OccasionList pack={pack} occasions={occasions} width={side} shown={entry.key} choosing={isStarting} problemOf={flowProblem} onPick={pickFlow} onStart={() => setChoosing(true)} onMake={makeComponent} onDrag={({node}, event) => {
        const piece = node === undefined ? undefined : owned.get(node)?.piece;
        if (piece !== undefined && node !== entry.node) drag(piece, event);
      }} alone={editing !== undefined} onLeave={onLeave} /> : <Names entries={entries} width={side} shown={entry.key} problemOf={flowProblem} onPick={pickFlow} onMake={addFlow} />}
      <Canvas
        key={`${name} ${entry.key}`}
        entry={entry}
        source={source}
        project={project}
        pack={pack}
        look={{...(guide === undefined ? KINDS[entry.kind] : subjectOf(pack, occasion!.topic)), title: entry.title}}
        about={details[nameKey ?? ""]?.about ?? (guide === undefined ? (entry.node?.note ?? KINDS[entry.kind].about) : occasion!.about)}
        details={details}
        run={isCurrent && run?.state === "on" ? run : undefined}
        chosen={panel?.type === "step" ? panel.key : undefined}
        onDetails={givenDetails === undefined ? undefined : (from, step) => {
          setAimed(null);
          setPanel({type: "step", file: from.name, key: stepKey(from, step)!});
        }}
        guide={guide}
        width={canvas}
        height={run === undefined ? height : height - RUN_BAR}
        room={groups.length * 18 + (guide === undefined ? 0 : READ_ROOM)}
        slot={slot}
        aimed={aimed?.node ?? null}
        dragging={dragging !== null}
        origin={{x: (corner?.left ?? 0) + side, y: corner?.top ?? 0}}
        editsOf={editsOf}
        onOpen={open}
        onNear={(find) => {
          near.current = find;
        }}
        onSlot={(next) => {
          setAimed(null);
          if (next !== null) setPanel(null);
          setSlot(next);
        }}
        onMove={(from, step, at) => (from === at.source ? edit(from, withStepAt(from.text, step, at)) : setTold("A step can only move within its own file"))}
        onSpread={(from, block) => edit(from, withSpread(from.text, block))}
      />
      <div className="flow-library" style={{width: library}}>
        {aimed?.hole !== undefined && aimed.scope !== undefined ? <Picker key={`${aimed.source.name} ${aimed.node.code[0]}`} node={aimed.node} hole={aimed.hole} scope={aimed.scope} height={height} pointAt={pointAt} onPoint={point} onPick={pick} onClose={() => setAimed(null)} /> : (stepPanel() ?? flowPanel() ?? <Library
          simple={simple}
          advanced={advanced}
          onAdvanced={() => {
            setPicked(entry.key);
            setAdvanced(!advanced);
          }}
          who={who}
          pack={pack}
          saved={saved}
          own={ownPieces}
          without={entry.node === undefined ? undefined : owned.get(entry.node)?.piece}
          others={others}
          width={library}
          height={height}
          aimed={slot !== null && dragging === null}
          changing={aimed !== null}
          onPiece={(piece) => addPiece(piece, slot)}
          onExample={addExample}
          onDrag={drag}
          onWrite={() => setMaking(true)}
          onEditSaved={onEditSaved}
          onForget={(component) => host.save(host.saved.filter((one) => one !== component))}
        />)}
      </div>
      {guide !== undefined && (
        <div className="guide-reading" style={{left: side + 12, top: 38 + groups.length * 18, width: canvas - 40}}>
          <span className="guide-note">In words</span>
          <span className="guide-sentence">{fitting(`${entry.title}: ${occasion!.words === "" ? "nothing happens yet" : occasion!.words}.`, canvas - 100)}</span>
        </div>
      )}
      <div className="guide-health" style={{left: side + canvas - (nameKey !== undefined && givenDetails !== undefined ? 330 : 176), width: 160}}>
        {problems.length === 0 ? (
          <div className="guide-good">
            <Icon name="check" size={11} color={COLORS.arrival} />
            <span>No problems found</span>
          </div>
        ) : (
          <button className="action guide-bad" onClick={() => setShowsProblems(true)}>
            <Icon name="warning" size={11} color={COLORS.chest} />
            <span>{problems.length === 1 ? "1 thing to fix" : `${problems.length} things to fix`}</span>
          </button>
        )}
      </div>
      <div className="flow-crumbs" style={{left: side + 12}}>
        {onMap !== undefined && (
          <button className="link" onClick={onMap}>
            Map
          </button>
        )}
        {onMap !== undefined && <Icon name="open" size={8} color={COLORS.faint} />}
        {(!simple || files.length > 1) && (
          <button className="link" onClick={() => pickFlow(entries[0]!.key)}>
            {name}
          </button>
        )}
        {(!simple || files.length > 1) && <Icon name="open" size={8} color={COLORS.faint} />}
        <Title key={entry.key} className="strong" title={entry.title} onRename={nameKey === undefined || givenDetails === undefined ? undefined : (title) => change(nameKey, {title})} />
      </div>
      {groups.length > 0 && <LinkStrip key={`links ${entry.key}`} groups={groups} left={side + 12} width={canvas - 190} onOpen={open} />}
      {nameKey !== undefined && givenDetails !== undefined && (
        <button className={panel?.type === "flow" ? "action flow-save on" : "action flow-save"} style={{left: side + canvas - 160}} onClick={() => {
          setAimed(null);
          setPanel(panel?.type === "flow" ? null : {type: "flow"});
        }}>
          <Icon name={isOwn ? "piece" : "info"} size={11} color={isOwn ? COLORS.area : COLORS.quiet} />
          <span>{isOwn ? "Edit component" : "Details"}</span>
        </button>
      )}
      {(isBroken || told !== "") && (
        <div className={isBroken ? "flow-told wrong" : "flow-told"} style={{left: side + 12, width: canvas - 24}}>
          <span>{isBroken ? `This cannot be read yet. ${problem}` : told}</span>
          <div className="grow" />
          <button className="action" onClick={() => (isBroken ? onChange([{name, text: source.text}]) : setTold(""))}>
            {isBroken ? "Put it back" : "Close"}
          </button>
        </div>
      )}
      {run !== undefined && !isStarting && <RunBar key={`run ${entry.key}`} run={run} trial={trial} left={side} width={canvas} />}
      {isStarting && <StartPage pack={pack} isFirst={occasions.length === 0} left={side} width={width - side} height={height} onPick={addOccasion} who={who} onRecipe={addExample} />}
      {recipe !== null && <RecipeForm key={recipe.title} recipe={recipe} pack={pack} left={side} width={width - side} height={height} onDone={(answers) => addExample(answeredWith(recipe, {...answers, me: recipeKey(name, recipe)}))} onClose={() => setRecipe(null)} />}
      {showsProblems && problems.length > 0 && <ProblemList problems={problems} left={side + canvas - PROBLEM_LIST_WIDTH - 16} onFix={fix} onClose={() => setShowsProblems(false)} />}
      {menu !== null && (
        <div className="guide-cover" onPointerDown={() => setMenu(null)}>
          <div className="guide-menu" style={{left: menu.x, top: Math.min(menu.y, height - menu.sign.options.length * 26 - 12)}} onPointerDown={(event) => event.stopPropagation()}>
            {menu.sign.options.map(({title, code}) => (
              <button key={title} className={code === menu.sign.chosen ? "guide-option on" : "guide-option"} onClick={() => edit(menu.source, withCode(menu.source.text, menu.sign.span, code))}>
                {title}
              </button>
            ))}
          </div>
        </div>
      )}
      {making && <ComponentMaker answers={host.answers} onAsk={host.ask} onClose={() => setMaking(false)} onSave={(component) => {
        save(component);
        setMaking(false);
        setTold(`${component.title} is saved under Components`);
      }} />}
      {dragging !== null && (
        <div className="flow-dragged" style={{left: dragging.x + 10, top: dragging.y + 6}}>
          {dragging.title}
        </div>
      )}
    </div>
  );
}
