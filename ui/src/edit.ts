import {INDENT, usesTabs} from "./luau";
import {type Answer, type Block, codeOf, ENDS, FUNCTIONS, everyNode, isMethod, isNamedFlow, methodOf, type Node, type Room, type Slot, type Span} from "./node";
import {beginsFlow, type Component, type Example, type Pack, type Piece} from "./pack";

const RETURN = /\nreturn [^\n]*\s*$/;
const LOOSE = new Set(["binary", "unary", "cast", "choice", "function"]);

export const replaced = (text: string, [begin, end]: Span, next: string) => text.slice(0, begin) + next + text.slice(end);

export function styled(text: string, code: string) {
  return usesTabs(text) || !text.includes(`\n${INDENT}`) ? code : code.replaceAll("\t", INDENT);
}

export function indented(code: string, indent: string) {
  return code
    .split("\n")
    .map((line) => (line === "" ? "" : indent + line))
    .join("\n");
}

function withoutIndent(code: string) {
  const own = /^[\t ]*/.exec(code)?.[0] ?? "";
  return code
    .split("\n")
    .map((line) => (line.startsWith(own) ? line.slice(own.length) : line))
    .join("\n");
}

export const withCode = (text: string, span: Span, next: string) => replaced(text, span, next);

const isWord = (letter = "") => /\w/.test(letter);

function lacksBrackets(text: string, {role, code}: Node) {
  const before = text.slice(0, code[0]).trimEnd().at(-1);
  return role === "argument" && before !== "(" && before !== ",";
}

export function withValue(text: string, value: Node, next: string) {
  const before = text[value.code[0] - 1] ?? "";
  const after = text[value.code[1]] ?? "";
  const meetsPoint = (/[\d.]$/.test(next) && after === ".") || (next.startsWith(".") && before === ".");
  const makesNote = next.startsWith("-") && before === "-";
  if (meetsPoint || makesNote || lacksBrackets(text, value)) return replaced(text, value.code, `(${next})`);
  const joins = isWord(before) && isWord(next[0]);
  return replaced(text, value.code, joins ? ` ${next}` : next);
}

export const withRoom = (text: string, {at, before, after}: Room, added: string) => replaced(text, [at, at], before + added + after);

export const withoutStep = (text: string, step: Node) => replaced(text, step.lines ?? step.code, "");

export function partSpan(text: string, siblings: Node[], part: Node): Span {
  const at = siblings.indexOf(part);
  const next = siblings[at + 1];
  const before = siblings[at - 1];
  if (next !== undefined) return [part.code[0], next.code[0]];
  if (before !== undefined) return [before.code[1], part.code[1]];
  const comma = /^\s*[,;]/.exec(text.slice(part.code[1]))?.[0].length ?? 0;
  return [part.code[0], part.code[1] + comma];
}

export const withoutPart = (text: string, siblings: Node[], part: Node) => replaced(text, partSpan(text, siblings, part), siblings.length === 1 && lacksBrackets(text, part) ? "()" : "");

export function withSpans(text: string, edits: [Span, string][]) {
  const outer = edits.filter(([[begin, end]]) => !edits.some(([[from, to]]) => from <= begin && end <= to && to - from > end - begin));
  return outer.toSorted(([one], [other]) => other[0] - one[0]).reduce((out, [span, next]) => replaced(out, span, next), text);
}

const HAS_PARTS = new Set(["name", "field", "item", "call", "group"]);

function needsBrackets({kind}: Node, template: string) {
  if (/^\$[.:[]/.test(template)) return !HAS_PARTS.has(kind);
  return LOOSE.has(kind) && template !== "$" && !/\($|\($\)/.test(template);
}

export function wrapped(text: string, value: Node, template: string) {
  const code = codeOf(text, value);
  const own = needsBrackets(value, template) ? `(${code})` : code;
  return withValue(text, value, styled(text, template).replaceAll("$", () => own));
}

export function withStepAt(text: string, step: Node, {at, indent}: Slot) {
  const [begin, end] = step.lines ?? step.code;
  if (at >= begin && at <= end) return text;
  const code = `${indented(withoutIndent(text.slice(begin, end).trimEnd()), indent)}\n`;
  const place = at > end ? at - (end - begin) : at;
  return replaced(replaced(text, [begin, end], ""), [place, place], code);
}

const outerOf = (indent: string) => (indent.endsWith("\t") ? indent.slice(0, -1) : indent.slice(0, -INDENT.length));

export const canSpread = (text: string, {end, inside}: Block) => end === null && !text.slice(...inside).includes("--");

export function withSpread(text: string, {steps, inside, indent}: Block) {
  const lines = steps.map((step) => `${indent}${codeOf(text, step)}\n`).join("");
  return replaced(text, inside, styled(text, `\n${lines}${outerOf(indent)}`));
}

export function withBranch(text: string, step: Node, isElse: boolean) {
  const last = step.blocks[step.parts.length - 1]!;
  if (last.end === null) return text;
  const indent = outerOf(last.indent);
  return replaced(text, [last.end, last.end], isElse ? `${indent}else\n` : `${indent}elseif true then\n`);
}

export function endSlot({steps, end, indent}: Block): Slot | null {
  if (end === null) return null;
  const last = steps.findLast(({kind}) => kind !== "note");
  return {at: last !== undefined && ENDS.has(last.kind) ? last.lines![0] : end, indent};
}

export const ownerOf = (text: string) => /\nreturn (\w+)\s*$/.exec(text)?.[1];

function beforeReturn(text: string, code: string) {
  const at = text.search(RETURN);
  const start = text.trim() === "" ? "" : `${(at < 0 ? text : text.slice(0, at)).trimEnd()}\n\n`;
  return `${start}${code}\n${at < 0 ? "" : text.slice(at)}`;
}

const AS = " as ";

export const pathOf = (need: string) => need.split(AS)[0]!;
const moduleName = (need: string) => need.split(AS)[1] ?? need.slice(need.lastIndexOf(".") + 1);
export const needFor = (path: string, name: string) => (moduleName(path) === name ? path : `${path}${AS}${name}`);

function withModules(text: string, needs: string[]) {
  const missing = [...new Set(needs)].filter((need) => !text.includes(`require("${pathOf(need)}")`));
  const lines = missing.map((need) => `local ${moduleName(need)} = require("${pathOf(need)}")\n`).join("");
  const gap = lines === "" || /^local \w+ = require\(/.test(text) ? "" : "\n";
  return lines + gap + text;
}

export const hasFunction = (text: string, name: string) => new RegExp(`function (\\w+[:.])*${methodOf(name)}\\(|local function ${methodOf(name)}\\(`).test(text);

export const withNeeds = (text: string, needs: string[] = [], components: Component[] = []) => withModules(withComponents(text, components), [...needs, ...allOf(components).flatMap((one) => one.needs ?? [])]);

export const allOf = (components: Component[]) => components.flatMap((one) => [one, ...(one.uses ?? [])]);

function withComponents(text: string, given: Component[]) {
  const owner = ownerOf(text);
  return allOf(given)
    .filter(({name}) => !hasFunction(text, name))
    .reduce((out, {code, name}) => {
      if (isMethod(name)) return beforeReturn(out, styled(text, code.replace(/function \w+:/, `function ${owner ?? "Script"}:`)));
      const at = /^(local \w+ = require\([^\n]*\n)*/.exec(out)?.[0].length ?? 0;
      return replaced(out, [at, at], `${at > 0 ? "\n" : ""}${styled(text, code)}\n\n`);
    }, text);
}

export function withPiece(text: string, {at, indent}: Slot, {code, needs = [], components = []}: Piece) {
  const added = replaced(text, [at, at], `${indented(styled(text, code), indent)}\n`);
  const whole = withComponents(added, components);
  return withModules(whole, [...needs, ...allOf(components).flatMap((one) => one.needs ?? [])]);
}

const isModule = ({kind, parts}: Node) => kind === "local" && parts.some(({name}) => name === "require");

function afterFunctions({steps}: Block) {
  const first = steps.findIndex((step) => step.kind !== "note" && !isNamedFlow(step) && !isModule(step));
  return steps.slice(0, first < 0 ? steps.length : first).findLast(({kind}) => kind !== "note")?.lines?.[1] ?? 0;
}

export function withFlow({text, body}: Pick<Answer, "text" | "body">, name: string) {
  const owner = ownerOf(text);
  if (owner !== undefined) return beforeReturn(text, `function ${owner}:${name}()\nend`);
  const at = afterFunctions(body);
  return replaced(text, [at, at], `${at > 0 ? "\n" : ""}local function ${name}()\nend\n${at > 0 ? "" : "\n"}`);
}

export function withFlowAbove(text: string, body: Block, node: Node, at: number): {text: string; at: number} {
  const user = body.steps.find(({code}) => code[0] <= at && at <= code[1]);
  if (node.kind !== "local function" || user === undefined || !isNamedFlow(user) || user.code[0] >= node.code[0]) return {text, at};
  const [begin, end] = node.lines!;
  const moved = `${text.slice(begin, end).trimEnd()}\n\n`;
  const [to] = user.lines!;
  return {text: withSpans(text, [[[to, to], moved], [[begin, end], ""]]), at: at + moved.length};
}

const signature = (name: string) => /^(\w+)\((.*)\)$/.exec(name) ?? ["", name, ""];

function withSettings(text: string, step: Node, wanted: string) {
  if (wanted === "") return text;
  const at = step.nameSpan![1];
  return replaced(text, [at, text.indexOf(")", at) + 1], `(${wanted})`);
}

function withTable(text: string, table: string, content: string) {
  const owner = ownerOf(text) ?? "Script";
  const found = new RegExp(`${owner}\\.${table} = \\{`).exec(text);
  if (found === null) {
    const start = new RegExp(`local ${owner} = \\{\\}\\n`).exec(text);
    const at = start === null ? 0 : start.index + start[0].length;
    const lines = table === "properties" ? `{\n${indented(content, "\t")}\n}` : `{ ${content} }`;
    return replaced(text, [at, at], `\n${styled(text, `${owner}.${table} = ${lines}`)}\n`);
  }
  const at = found.index + found[0].length;
  const inside = text.slice(at, text.indexOf("}", at));
  const fresh = content.split("\n").filter((line) => !new RegExp(`\\b${line.split(" ")[0]!.replace(/[",]/g, "")}\\b`).test(inside));
  if (fresh.length === 0) return text;
  return replaced(text, [at, at], table === "properties" ? `\n${styled(text, indented(fresh.join("\n"), "\t"))}` : ` ${fresh.join(" ")},`);
}

export function withExample({text, body}: Answer, {flows = {}, code, events, properties, needs = [], components = []}: Example, pack: Pack) {
  const functions = body.steps.filter(({kind}) => kind === "function");
  const wanted = Object.entries(flows).map(([name, inside]) => {
    const [, method = "", settings = ""] = signature(name);
    return {method, settings, inside, step: functions.find((step) => methodOf(step.name!) === method && step.blocks[0]!.end !== null)};
  });
  let out = text;
  const known = wanted.filter(({step, method}) => step !== undefined && beginsFlow(pack, method));
  for (const {step, settings, inside} of known.sort((one, other) => other.step!.code[0] - one.step!.code[0])) {
    const {at, indent} = endSlot(step!.blocks[0]!)!;
    out = replaced(out, [at, at], `${indented(styled(text, inside), indent)}\n`);
    out = withSettings(out, step!, settings);
  }
  for (const {method, settings, inside} of wanted.filter(({step}) => step === undefined)) {
    out = beforeReturn(out, styled(text, `function ${ownerOf(text) ?? "Script"}:${method}(${settings})\n${indented(inside, "\t")}\nend`));
  }
  if (code !== undefined) out = beforeReturn(out, styled(text, code));
  out = withComponents(out, components);
  if (events !== undefined) out = withTable(out, "events", events);
  if (properties !== undefined) out = withTable(out, "properties", properties);
  return withModules(out, [...needs, ...allOf(components).flatMap((one) => one.needs ?? [])]);
}

const freeName = (text: string, wanted: string) => {
  let name = wanted;
  for (let number = 2; hasFunction(text, name); number++) name = `${wanted}${number}`;
  return name;
};

export interface Lift {
  code: string;
  name: string;
}

export interface Extracted {
  text: string;
  name: string;
  owner: string;
  settings: string[];
  problem: string;
}

export function extracted({text, body}: Answer, step: Node, parents: Node[], wanted: string, lifts: Lift[] = []): Extracted {
  const lifted = new Map<Node, Lift>();
  const names = new Set<string>();
  const changed = new Set<string>();
  const inside = new Set<string>();
  let leaves = false;
  let takesRest = false;
  everyNode({...body, steps: [step]}, (node, above) => {
    if (above.some((one) => lifted.has(one))) return;
    const lift = lifts.find(({code}) => code === codeOf(text, node));
    if (lift !== undefined) return void lifted.set(node, lift);
    if (node.kind === "name" && node.role !== "key") names.add(node.name!);
    if (node.kind === "binding") inside.add(node.name!);
    if ((node.role === "set" || node.role === "change") && node.kind === "name") changed.add(node.name!);
    const isWithin = above.some(({kind}) => FUNCTIONS.has(kind));
    if (node.kind === "rest" && !isWithin) takesRest = true;
    if (ENDS.has(node.kind) && !isWithin && !above.some(({kind}) => node.kind !== "return" && ["while", "repeat", "count", "each"].includes(kind))) leaves = true;
  });
  const own = parents.flatMap((parent) => [
    ...parent.parts.filter(({kind}) => kind === "binding"),
    ...parent.blocks.flatMap(({steps}) => steps.filter((one) => one.code[0] < step.code[0]).flatMap(({parts}) => parts.filter(({kind}) => kind === "binding"))),
  ]);
  const settings = [...new Set(own.map(({name}) => name!))].filter((name) => names.has(name) && !inside.has(name));
  const top = parents.find(({kind}) => kind === "function" || kind === "local function");
  const refused = (problem: string) => ({text, name: "", owner: "", settings: [], problem});
  if (["local", "constant", "local function", "type", "note"].includes(step.kind)) return refused("This only names something for the steps after it");
  if (leaves) return refused("It leaves the flow around it, so it cannot stand alone");
  if (takesRest) return refused("It uses ... of the flow around it");
  if (settings.some((name) => changed.has(name))) return refused("It changes a value of the flow around it");
  const isOwn = names.has("self") && top !== undefined && isMethod(top.name ?? "");
  const name = freeName(text, wanted);
  const [begin, end] = step.lines!;
  const inner = withSpans(text.slice(begin, end), [...lifted].map(([{code: [from, to]}, lift]) => [[from - begin, to - begin], lift.name]));
  const code = withoutIndent(inner.trimEnd());
  const given = [...new Set(lifted.values())];
  const lead = /^[\t ]*/.exec(text.slice(...step.lines!))![0];
  const call = `${lead}${isOwn ? "self:" : ""}${name}(${[...settings, ...given.map((lift) => lift.code)].join(", ")})\n`;
  const made = `${isOwn ? `function ${top.name!.split(":")[0]}:` : "local function "}${name}(${[...settings, ...given.map((lift) => lift.name)].join(", ")})\n${indented(code, "\t")}\nend\n\n`;
  const at = top?.lines?.[0] ?? step.lines![0];
  return {text: replaced(replaced(text, step.lines!, call), [at, at], styled(text, made)), name, owner: isOwn ? `${top.name!.split(":")[0]}:` : "", settings: [...settings, ...given.map((lift) => lift.name)], problem: ""};
}
