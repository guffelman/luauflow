import {COLORS, type IconName} from "../controls/Icon";
import {type Answer, type Block, callOf, codeOf, everyNode, FUNCTIONS, isMethod, isNamedFlow, methodOf, type Node, settingsOf, workOf} from "./node";
import type {FlowKind, Pack, Work} from "./pack";
import type {Heard} from "./project";

export interface Look {
  title: string;
  icon: IconName;
  color: string;
}

export const KINDS: Record<FlowKind, Look & {about: string}> = {
  triggered: {title: "Triggered", icon: "play", color: COLORS.chest, about: "Runs once, each time something happens"},
  looping: {title: "Looping", icon: "turn", color: COLORS.arrival, about: "Runs again and again"},
  scheduled: {title: "Scheduled", icon: "time", color: COLORS.path, about: "Runs later, or every few seconds"},
  called: {title: "Called", icon: "exit", color: COLORS.area, about: "Runs when a block calls it"},
};

const STEPS: Record<string, Look> = {
  if: {title: "If", icon: "filter", color: COLORS.area},
  while: {title: "While", icon: "turn", color: COLORS.arrival},
  repeat: {title: "Do until", icon: "turn", color: COLORS.arrival},
  count: {title: "Count", icon: "turn", color: COLORS.arrival},
  each: {title: "For each", icon: "turn", color: COLORS.arrival},
  do: {title: "Group", icon: "folder", color: COLORS.quiet},
  local: {title: "Name a value", icon: "settings", color: COLORS.actor},
  constant: {title: "Name a fixed value", icon: "settings", color: COLORS.actor},
  set: {title: "Set", icon: "settings", color: COLORS.actor},
  change: {title: "Change", icon: "settings", color: COLORS.actor},
  return: {title: "Stop here", icon: "stop", color: COLORS.remove},
  break: {title: "Leave the loop", icon: "exit", color: COLORS.remove},
  continue: {title: "Next round", icon: "redo", color: COLORS.remove},
  function: {title: "Flow", icon: "piece", color: COLORS.area},
  "local function": {title: "Flow", icon: "piece", color: COLORS.area},
  type: {title: "Type", icon: "info", color: COLORS.water},
  "type function": {title: "Type function", icon: "info", color: COLORS.water},
  note: {title: "Note", icon: "talk", color: COLORS.quiet},
};

const CHANGES: Record<string, string> = {"+": "Add to", "-": "Take from", "*": "Multiply", "/": "Divide", ".": "Join to"};

export const VALUES: Record<string, Look> = {
  number: {title: "Number", icon: "item", color: COLORS.chest},
  text: {title: "Text", icon: "talk", color: COLORS.stage},
  "filled text": {title: "Text with values", icon: "talk", color: COLORS.stage},
  "yes or no": {title: "Yes or no", icon: "check", color: COLORS.arrival},
  nothing: {title: "Nothing", icon: "close", color: COLORS.quiet},
  name: {title: "A named value", icon: "settings", color: COLORS.actor},
  field: {title: "Field", icon: "open", color: COLORS.actor},
  item: {title: "Item of a table", icon: "open", color: COLORS.actor},
  rest: {title: "All other settings", icon: "settings", color: COLORS.actor},
  call: {title: "Answer of a block", icon: "play", color: COLORS.door},
  function: {title: "A flow", icon: "piece", color: COLORS.area},
  table: {title: "Table", icon: "assets", color: COLORS.light},
  entry: {title: "Entry", icon: "assets", color: COLORS.light},
  binary: {title: "Two values", icon: "add", color: COLORS.exit},
  unary: {title: "One value", icon: "add", color: COLORS.exit},
  group: {title: "In brackets", icon: "folder", color: COLORS.quiet},
  choice: {title: "One or the other", icon: "filter", color: COLORS.area},
  cast: {title: "Treat as a type", icon: "info", color: COLORS.water},
  typed: {title: "With types", icon: "info", color: COLORS.water},
  attribute: {title: "Mark", icon: "story", color: COLORS.path},
};

export const valueLook = (kind: string): Look => VALUES[kind] ?? {title: kind.charAt(0).toUpperCase() + kind.slice(1), icon: "info", color: COLORS.water};

export function wordsOf(name: string) {
  const words = name.replaceAll("_", " ").replace(/([a-z])([A-Z])/g, (_, end: string, start: string) => `${end} ${start.toLowerCase()}`);
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function titleOf(name: string) {
  const words = wordsOf(methodOf(name));
  const [, owner] = /(\w+)[.:]\w+$/.exec(name) ?? [];
  if (owner === undefined || owner === "self" || words.includes(" ")) return words;
  return `${wordsOf(owner)}: ${words.toLowerCase()}`;
}

const known = <Value,>(table: Record<string, Value>, name: string): Value | undefined => table[name] ?? table[methodOf(name)];

export function stepLook(step: Node, pack: Pack, own?: string, heard?: Heard): Look {
  const {kind, name = "", parts} = step;
  if (heard !== undefined) return {title: heard.title, icon: "play", color: COLORS.chest};
  if (kind === "call") {
    const work = known(pack.works, name);
    if (work !== undefined && workOf(step) !== undefined) return {title: work.title, icon: "time", color: COLORS.path};
    return {title: own ?? known(pack.calls, name)?.title ?? titleOf(name), icon: own === undefined ? "play" : "piece", color: own === undefined ? COLORS.door : COLORS.area};
  }
  const look = STEPS[kind] ?? valueLook(kind);
  if (kind === "change") return {...look, title: CHANGES[name[0]!] ?? look.title};
  if (kind === "return" && parts.length > 0) return {...look, title: "Answer with"};
  if (kind === "type") return {...look, title: `Type ${name}`};
  if (FUNCTIONS.has(kind)) return {...look, title: own ?? pack.starts[methodOf(name)]?.title ?? titleOf(name)};
  return look;
}

export function argumentLabels(call: Node, pack: Pack, own?: Node) {
  const {name = "", parts} = call;
  const labels = own === undefined ? (known(pack.calls, name)?.labels ?? []) : settingsOf(own);
  const given = parts.filter(({role}) => role === "argument");
  return new Map(given.map((part, at) => [part, labels[at] ?? ""]));
}

export interface FlowEntry {
  key: string;
  kind: FlowKind;
  title: string;
  note: string;
  block: Block;
  node?: Node;
  parents: Node[];
}

function entryOf(text: string, node: Node, parents: Node[], pack: Pack): Omit<FlowEntry, "key"> | null {
  const step = parents.at(-1);
  if (isNamedFlow(node)) {
    const start = isMethod(node.name) || pack.starts[node.name] !== undefined ? pack.starts[methodOf(node.name)] : undefined;
    const isTest = isMethod(node.name) && pack.starts[methodOf(node.name)] === undefined && /^test[A-Z_]/.test(methodOf(node.name));
    return {kind: isTest ? "triggered" : (start?.kind ?? "called"), title: start?.title ?? titleOf(node.name), note: settingsOf(node).join(", "), block: node.blocks[0]!, node, parents};
  }
  if (node.kind !== "function") return null;
  if (step?.kind === "call" && step.name !== undefined) {
    const work = known(pack.works, step.name);
    const first = step.parts.find(({role, kind}) => role === "argument" && kind !== "function");
    const detail = first === undefined ? "" : ` ${codeOf(text, first)}`;
    const title = work === undefined ? `${wordsOf(methodOf(step.name))}${detail}` : work.title.replace("…", detail.trim());
    return {kind: work?.kind ?? "called", title, note: work === undefined ? "a flow given to it" : "", block: node.blocks[0]!, node, parents};
  }
  const owner = step?.kind === "entry" ? step.parts[0] : step?.parts[step.parts.filter(({role}) => role === "to").indexOf(node)];
  return {kind: "called", title: owner === undefined ? "Unnamed" : wordsOf(owner.name ?? codeOf(text, owner)), note: settingsOf(node).join(", "), block: node.blocks[0]!, node, parents};
}

const NONE: ReadonlyMap<Node, Heard[]> = new Map();

export function entriesOf({text, body}: Pick<Answer, "text" | "body">, pack: Pack, heard = NONE): FlowEntry[] {
  const found: Omit<FlowEntry, "key">[] = [{kind: "triggered", title: "When the file runs", note: "", block: body, parents: []}];
  everyNode(body, (node, parents) => {
    const entry = entryOf(text, node, parents, pack);
    const [first] = heard.get(node) ?? [];
    if (entry === null) return;
    if (first === undefined) return void found.push(entry);
    const isNamed = isNamedFlow(node) && first.isMod !== true;
    found.push({...entry, kind: first.kind, title: isNamed ? entry.title : first.title, note: isNamed ? entry.note : first.raw});
  });
  const seen = new Map<string, number>();
  return found.map((entry) => {
    const name = `${entry.node?.name ?? entry.title} ${entry.node?.kind ?? "file"}`;
    const count = seen.get(name) ?? 0;
    seen.set(name, count + 1);
    return {...entry, key: `${name} ${count}`};
  });
}

const LATER: Record<string, string> = {before: "Runs later, just before it happens", after: "Runs later, just after it happens", replace: "Runs later, in place of it"};

export function workWords(step: Node, pack: Pack, heard = NONE): Pick<Work, "words" | "again" | "now"> {
  const work = workOf(step);
  const [first] = work === undefined ? [] : (heard.get(work) ?? []);
  return first === undefined || first.words === "" ? (known(pack.works, callOf(step)?.name ?? "") ?? {words: "when it is called"}) : {words: LATER[first.words] ?? `runs later, ${first.words}`};
}
