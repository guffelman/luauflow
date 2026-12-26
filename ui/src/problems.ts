import {callFor, CHECK, isUnset} from "./guide";
import {codeOf, everyNode, isNamedFlow, type Node} from "./node";
import type {Hole, Pack} from "./pack";
import type {Project, Source} from "./project";

export interface Problem {
  at: number;
  words: string;
  fix?: string;
  aim?: {node: Node; parents: Node[]; hole: Hole};
}

export const KNOWN: ReadonlySet<string> = new Set(
  "... mod self _G _VERSION assert buffer bit32 collectgarbage coroutine debug error gcinfo getfenv getmetatable ipairs loadstring math newproxy next os pairs pcall print rawequal rawget rawlen rawset require script select setfenv setmetatable string table task tonumber tostring type typeof unpack utf8 vector warn xpcall wait delay spawn tick".split(" "),
);

function namesMade(source: Source) {
  const made = new Set<string>();
  everyNode(source.body, (node) => {
    node.parts.filter(({kind}) => kind === "binding").forEach(({name}) => made.add(name!));
    node.parts.filter(({role, kind}) => role === "set" && kind === "name").forEach(({name}) => made.add(name!));
    if (isNamedFlow(node)) made.add(node.name.split(/[.:]/)[0]!);
  });
  return made;
}

const isLiteral = ({kind}: Node) => kind === "text" || kind === "number" || kind === "table";

function wrongValue(node: Node, {kind, title}: Hole, text: string, {kinds, choices}: Pack): Pick<Problem, "words" | "fix"> | undefined {
  const look = kinds[kind];
  if (isUnset(node)) return {words: `nothing is chosen for "${title}" yet.`, fix: "Choose"};
  if (look === undefined || !isLiteral(node)) return undefined;
  const code = codeOf(text, node);
  if (look.mustPick === true && code === look.start) return {words: `"${title}" is not picked yet.`, fix: "Pick"};
  const isChecked = look.listed === "all" || (look.listed === "text" && node.kind === "text");
  if (!isChecked || choices[kind]?.some((one) => one.code === code) !== false) return undefined;
  return {words: `there is no ${look.title.toLowerCase()} called ${code.replaceAll('"', "")}.`, fix: "Pick another"};
}

export function problemsOf(source: Source, project: Project, pack: Pack): Problem[] {
  const made = namesMade(source);
  const found: Problem[] = [];
  const add = ({code}: Node, words: string, more: Partial<Problem> = {}) => found.push({at: code[0], words, ...more});
  everyNode(source.body, (node, parents) => {
    const {kind, name = "", role} = node;
    if (kind === "name" && role !== "key" && !made.has(name) && !KNOWN.has(name)) add(node, `Nothing here is called "${name}". Pick a value from the list, or give one that name first.`);
    if (kind === "if") {
      const [empty] = node.parts.filter((part) => part.kind === "yes or no");
      if (empty !== undefined) add(empty, "Only if: choose what to check.", {fix: "Choose", aim: {node: empty, parents: [...parents, node], hole: CHECK}});
    }
    if (kind !== "call") return;
    const call = callFor(node, {source, project, pack});
    if (call?.holes === undefined) return;
    const {title, holes} = call;
    node.parts.filter((part) => part.role === "argument" && codeOf(source.text, part) !== "self").forEach((part, at) => {
      const hole = holes[at];
      if (hole === undefined || hole.from !== undefined) return;
      const wrong = wrongValue(part, hole, source.text, pack);
      if (wrong !== undefined) add(part, `${title}: ${wrong.words}`, {fix: wrong.fix, aim: {node: part, parents: [...parents, node], hole}});
    });
  });
  return found;
}
