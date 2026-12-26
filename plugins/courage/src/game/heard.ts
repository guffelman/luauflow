import {codeOf, type Heard, type Lookup, methodOf, type Node, wordsOf, type Work} from "../plugin";
import {MOMENTS} from "./facts";
import {EVENT_WORDS, GAME} from "./words";

const STARTS: Record<string, Pick<Heard, "title" | "kind">> = {
  init: {title: "The mod loads", kind: "triggered"},
  tick: {title: "Every frame", kind: "looping"},
  shutdown: {title: "The mod closes", kind: "triggered"},
};
export const OPENS = Object.keys(STARTS);
export const WORKS: Record<string, Work> = {
  "Timer.after": {title: "After … seconds", words: "later", kind: "scheduled"},
  "Timer.every": {title: "Every … seconds", words: "each time", kind: "scheduled", again: true},
};
const WHEN: Record<string, string> = {before: "Before", after: "After", replace: "Instead of"};

function gameWords(name: string) {
  const [, owner, action] = /^d?a?([A-Z]\w*?)_c_+(\w+)$/.exec(name) ?? [];
  if (owner !== undefined) return `${wordsOf(owner)}: ${wordsOf(action!).toLowerCase()}`;
  return wordsOf(name.replace(/^(fopAcM_|mDo|dComIfG[a-z]?_|da(?=[A-Z])|d(?=[A-Z]))/, "").replace(/^_+/, ""));
}

const hooked = (name: string, when: string, handler: Node): Heard => ({
  title: MOMENTS[`${when} ${name}`]?.title ?? `${WHEN[when]} ${GAME[name] ?? gameWords(name)}`,
  raw: name,
  words: when,
  kind: "triggered",
  handler,
});

function hookNames(subject: string, call: Node, parents: Node[], {text, valueOf, spellings}: Lookup): string[] {
  const direct = /^Hook\.(\w+)/.exec(subject)?.[1];
  if (direct !== undefined) return [direct];
  const chosen = /^Hook\[(.+)\]/.exec(subject)?.[1];
  if (chosen !== undefined) return spellings(chosen, parents);
  const value = valueOf(subject, call.code[0]);
  const codes = value === undefined ? spellings(subject, parents) : [codeOf(text, value)];
  return codes.flatMap((code) => /^Hook\.(\w+)/.exec(code)?.[1] ?? []);
}

function functionsIn(node: Node): {handler: Node; label: string}[] {
  return node.parts.flatMap((part) => {
    if (part.kind === "function") return [{handler: part, label: ""}];
    if (part.kind !== "table") return [];
    return part.parts.flatMap(({kind, parts: [key, value]}) => (kind === "entry" && value?.kind === "function" ? [{handler: value, label: key!.name ?? ""}] : []));
  });
}

export function heard(node: Node, parents: Node[], lookup: Lookup): Heard[] {
  const {name = "", kind, code} = node;
  if (kind === "function") {
    const start = STARTS[methodOf(name)];
    const owner = /^(\w+):/.exec(name)?.[1];
    const isMod = owner !== undefined && lookup.valueOf(owner, code[0])?.name === "mod";
    return start === undefined || !isMod ? [] : [{...start, raw: name, words: "", handler: node, isMod}];
  }
  if (kind !== "call" || WORKS[name] !== undefined) return [];
  const given = node.parts.filter(({role}) => role === "argument");
  const ownHook = /^self:(before|after|replace)$/.exec(name)?.[1];
  if (ownHook !== undefined && given.length > 1) {
    const handler = lookup.handlerOf(given[1]!);
    return handler === undefined ? [] : lookup.spellings(codeOf(lookup.text, given[0]!), parents).map((one) => hooked(one.replace("::", "_"), ownHook, handler));
  }
  const [, subject, when] = /^([\w.]+|Hook\[[^\]]+\])(?::sig\([^)]*\))?:(before|after|replace)$/.exec(name) ?? [];
  if (subject !== undefined && given[0] !== undefined) {
    const handler = lookup.handlerOf(given[0]);
    return handler === undefined ? [] : hookNames(subject, node, parents, lookup).map((one) => hooked(one, when!, handler));
  }
  if (name === "Mixin.register" && given.length === 3) {
    const handler = lookup.handlerOf(given[2]!);
    const [place, moment] = given.map((one) => codeOf(lookup.text, one));
    return handler === undefined ? [] : lookup.spellings(place!, parents).map((one) => hooked(one, moment!.slice(1, -1), handler));
  }
  if (MOMENTS[name] !== undefined && !name.includes(".")) {
    const handler = given[1] === undefined ? undefined : lookup.handlerOf(given[1]);
    return handler === undefined ? [] : [{title: MOMENTS[name]!.title!, raw: name, words: "each time", kind: "triggered", handler}];
  }
  const [owner] = name.split(/[.:]/);
  if (!lookup.isOutside(owner!, code[0])) return [];
  return functionsIn(node).map(({handler, label}) => {
    const detail = label === "" ? (given[0]?.kind.includes("text") ? codeOf(lookup.text, given[0]) : "") : wordsOf(label).toLowerCase();
    const event = EVENT_WORDS[detail.slice(1, -1)];
    if (name === "Events.on" && event !== undefined) return {title: `When ${event}`, raw: detail.slice(1, -1), words: "each time", kind: "triggered", handler};
    const raw = label === "" ? name : `${name}.${label}`;
    const title = GAME[raw] === undefined ? `${owner} ${wordsOf(methodOf(name)).toLowerCase()}${detail === "" ? "" : `: ${detail}`}` : `When ${GAME[raw]}`;
    return {title, raw, words: owner === "Hooks" ? "each time" : "when it asks", kind: "triggered", handler};
  });
}
