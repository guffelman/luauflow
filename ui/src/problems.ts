import {callFor} from "./guide";
import {argumentLabels, wordsOf} from "./looks";
import {everyNode, isNamedFlow, type Node} from "./node";
import type {Pack} from "./pack";
import type {Project, Source} from "./project";

export interface Problem {
  at: number;
  words: string;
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

export function problemsOf(source: Source, project: Project, pack: Pack): Problem[] {
  const made = namesMade(source);
  const found: Problem[] = [];
  const add = ({code}: Node, words: string) => found.push({at: code[0], words});
  everyNode(source.body, (node) => {
    const {kind, name = "", role} = node;
    if (kind === "name" && role !== "key" && !made.has(name) && !KNOWN.has(name)) add(node, `Nothing here is called "${name}". Pick a value from the list, or give one that name first.`);
    if (kind === "if" && node.parts.some((part) => part.kind === "yes or no")) add(node, "Only if: choose what to check.");
    if (kind !== "call") return;
    const call = callFor(node, {source, project, pack});
    if (call?.holes === undefined) return;
    const labels = argumentLabels(node, pack, project.resolve(source, node)?.node);
    node.parts.filter((part) => part.role === "argument" && part.kind === "nothing").forEach((part) => add(part, `${call.title}: choose a value for "${wordsOf(labels.get(part) ?? "value")}".`));
  });
  return found;
}
