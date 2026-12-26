import {endSlot, partSpan, styled, withSpans} from "./edit";
import {everyNode, type Node, settingsOf, type Span} from "./node";
import type {Project, Source, Target} from "./project";

export interface Change {
  name: string;
  text: string;
}

interface Use {
  source: Source;
  call: Node;
  given: Node[];
  isStep: boolean;
}

function usesOf(node: Node, project: Project): Use[] {
  return project.sources.flatMap((source) => {
    const found: Use[] = [];
    everyNode(source.body, (call) => {
      if (call.kind === "call" && project.resolve(source, call)?.node === node) found.push({source, call, given: call.parts.filter(({role}) => role === "argument"), isStep: call.lines !== undefined});
    });
    return found;
  });
}

type Edit = [Span, string];
type Edits = Map<Source, Edit[]>;

const addEdit = (edits: Edits, source: Source, edit: Edit) => edits.set(source, [...(edits.get(source) ?? []), edit]);

function changed(edits: Edits): Change[] {
  return [...edits].filter(([, own]) => own.length > 0).map(([{name, text}, own]) => ({name, text: withSpans(text, own)}));
}

const settingNodes = ({parts}: Node) => parts.filter(({role}) => role === "setting");

export function withSetting({source, node}: Target, name: string, start: string, project: Project): Change[] {
  const own = settingNodes(node);
  const open = source.text.indexOf("(", node.nameSpan![1]) + 1;
  const at = own.at(-1)?.code[1] ?? open;
  const edits: Edits = new Map([[source, [[[at, at], own.length === 0 ? name : `, ${name}`]]]]);
  for (const {source: from, call, given} of usesOf(node, project)) {
    const missing = Array.from({length: Math.max(0, own.length - given.length)}, () => "nil");
    const end = given.at(-1)?.code[1] ?? call.code[1] - 1;
    const added = [...missing, start].join(", ");
    addEdit(edits, from, [[end, end], given.length === 0 ? added : `, ${added}`]);
  }
  return changed(edits);
}

export function withoutSetting({source, node}: Target, name: string, project: Project): {changes: Change[]; problem: string} {
  let isKept = false;
  everyNode(node.blocks[0]!, ({kind, name: own}) => {
    isKept ||= kind === "name" && own === name;
  });
  if (isKept) return {changes: [], problem: "A step still uses it. Choose something else there first"};
  const at = settingsOf(node).indexOf(name);
  const own = settingNodes(node);
  const edits: Edits = new Map([[source, [[partSpan(source.text, own, own[at]!), ""]]]]);
  for (const {source: from, given} of usesOf(node, project)) {
    if (given[at] !== undefined) addEdit(edits, from, [partSpan(from.text, given, given[at]), ""]);
  }
  return {changes: changed(edits), problem: ""};
}

const PLAIN = new Set(["number", "text", "yes or no", "nothing"]);
const WRITTEN: [RegExp, string][] = [
  [/^-?\d/, "number"],
  [/^"/, "text"],
  [/^(true|false)$/, "yes or no"],
];

function isReplaced({kind}: Node, start: string) {
  const wanted = WRITTEN.find(([pattern]) => pattern.test(start))?.[1];
  return start !== "nil" && PLAIN.has(kind) && kind !== wanted;
}

export function withStart(target: Target, name: string, start: string, project: Project): Change[] {
  const at = settingsOf(target.node).indexOf(name);
  const edits: Edits = new Map();
  for (const {source, given} of usesOf(target.node, project)) {
    const value = given[at];
    if (value !== undefined && isReplaced(value, start)) addEdit(edits, source, [value.code, start]);
  }
  return changed(edits);
}

export const isUsed = ({source, node}: Target, project: Project) => usesOf(node, project).length > 0 || project.usedBy({source, node, parents: []}).length > 0;

const asksSomething = (node: Node): boolean => node.kind === "call" || node.parts.some(asksSomething);
const lastStep = ({blocks: [block]}: Node) => block!.steps.findLast(({kind}) => kind !== "note");

export function withAnswer({source, node}: Target, start: string): Change[] {
  const last = lastStep(node);
  const slot = endSlot(node.blocks[0]!);
  const [answer] = last?.kind === "return" ? last.parts : [];
  if (answer !== undefined && isReplaced(answer, start)) return [{name: source.name, text: withSpans(source.text, [[answer.code, start]])}];
  if (last?.kind === "return" || slot === null) return [];
  return [{name: source.name, text: withSpans(source.text, [[[slot.at, slot.at], `${slot.indent}${styled(source.text, `return ${start}`)}\n`]])}];
}

export function withoutAnswer({source, node}: Target, project: Project): {changes: Change[]; problem: string} {
  if (usesOf(node, project).some(({isStep}) => !isStep)) return {changes: [], problem: "Another flow still uses the answer. Change it there first"};
  const last = lastStep(node);
  if (last?.kind !== "return") return {changes: [], problem: ""};
  const [answer] = last.parts;
  const isCall = last.parts.length === 1 && answer!.kind === "call";
  if (!isCall && last.parts.some(asksSomething)) return {changes: [], problem: "The answer is worked out by other components. Take them out of it first"};
  const gone: Span = isCall ? [last.code[0], answer!.code[0]] : last.lines!;
  return {changes: [{name: source.name, text: withSpans(source.text, [[gone, ""]])}], problem: ""};
}
