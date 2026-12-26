import {wordsOf, stepLook, titleOf} from "./looks";
import {type Block, codeOf, everyNode, FUNCTIONS, isMethod, isNamedFlow, methodOf, type Node, settingsOf, type Span, workOf} from "./node";
import {type Call, type Component, type Fact, type Hole, type Kind, type Moment, type Origin, type Pack, startOf, subjectOf, type Topic, type Unit} from "./pack";
import type {Heard, Project, Source} from "./project";

export interface Scope {
  source: Source;
  project: Project;
  pack: Pack;
  facts: Fact[];
  moment?: Moment;
  hasSelf: boolean;
}

export interface Option {
  title: string;
  code: string;
}

export interface SignBox {
  span: Span;
  options: Option[];
  chosen: string;
}

export type GuideRow =
  | {type: "value"; key: string; label: string; node: Node; hole: Hole; sign?: SignBox; isInside?: boolean}
  | {type: "what"; key: string; node: Node; target: Node; title: string; topic: Topic}
  | {type: "name"; key: string; node: Node}
  | {type: "joint"; key: string; sign: SignBox; node: Node}
  | {type: "checks"; key: string; node: Node};

interface Meaning {
  title: string;
  note: string;
  kind: Kind;
  unit?: Unit;
  holes: {hole: Hole; node: Node}[];
}

const ANY: Hole = {title: "Value", kind: "any"};
export const CHECK: Hole = {title: "Check", kind: "yes or no"};
const COMPARE: Option[] = [
  {title: "is", code: "=="},
  {title: "is not", code: "~="},
  {title: "is less than", code: "<"},
  {title: "is at most", code: "<="},
  {title: "is more than", code: ">"},
  {title: "is at least", code: ">="},
];
const JOINTS: Option[] = [
  {title: "and also", code: "and"},
  {title: "or", code: "or"},
];
const MATH: Record<string, string> = {"+": "plus", "-": "minus", "*": "times", "/": "divided by", "//": "divided by", "%": "left over after", "..": "then"};
const CHANGES: Record<string, string> = {"+": "add", "-": "take away", "*": "multiply by", "//": "divide by"};
const MATH_SIGNS: Option[] = [
  {title: "plus", code: "+"},
  {title: "minus", code: "-"},
  {title: "times", code: "*"},
  {title: "divided by", code: "/"},
  {title: "divided by, whole", code: "//"},
];
const CHANGE_WORDS: Record<string, string> = {"set to": "set $what to $by", add: "add $by to $what", "take away": "take $by away from $what", "multiply by": "multiply $what by $by", "divide by": "divide $what by $by"};
const SAME_KIND = new Set(["+", "-"]);

function lower(text: string, {proper}: Pack) {
  const [first = ""] = text.split(/\b/);
  return proper.includes(first) || /^[A-Z]\b/.test(text) ? text : text.charAt(0).toLowerCase() + text.slice(1);
}
const partsIn = (node: Node): Node[] => [node, ...node.parts.flatMap(partsIn)];
const inner = (node: Node): Node => (node.kind === "group" ? inner(node.parts[0]!) : node);
export const isUnset = ({kind}: Node) => kind === "nothing";

export function matched(text: string, node: Node, pattern: string): Map<string, Node> | undefined {
  const pieces = pattern.split(/\$(\w+)/);
  if (!text.startsWith(pieces[0]!, node.code[0])) return undefined;
  const inside = partsIn(node);
  const follow = (from: number, index: number): [string, Node][] | undefined => {
    const fixed = pieces[index]!;
    if (!text.startsWith(fixed, from)) return undefined;
    const at = from + fixed.length;
    if (index === pieces.length - 1) return at === node.code[1] ? [] : undefined;
    for (const one of inside.filter(({code}) => code[0] === at)) {
      const rest = follow(one.code[1], index + 2);
      if (rest !== undefined) return [[pieces[index + 1]!, one], ...rest];
    }
    return undefined;
  };
  const found = follow(node.code[0], 0);
  return found === undefined ? undefined : new Map(found);
}

export function originIn(parents: Node[], name: string, project: Project, pack: Pack): Origin | undefined {
  for (const node of parents.toReversed()) {
    const at = FUNCTIONS.has(node.kind) ? settingsOf(node).indexOf(name) : -1;
    const [first] = at < 0 ? [] : (project.heard.get(node) ?? []);
    const moment = first === undefined ? undefined : momentOf(pack, first);
    const key = Object.keys(pack.moments).find((one) => pack.moments[one] === moment);
    if (key !== undefined && moment!.facts.some(({code}) => code.includes(`{${at}}`))) return {moment: key, at};
    if (at >= 0) return undefined;
  }
  return undefined;
}

export function nameFor({moment, at}: Origin, parents: Node[], project: Project, pack: Pack): string | undefined {
  const node = parents.findLast((one) => {
    const [first] = project.heard.get(one) ?? [];
    return first !== undefined && momentOf(pack, first) === pack.moments[moment];
  });
  return node === undefined ? undefined : settingsOf(node)[at];
}

export const momentOf = (pack: Pack, {words, raw}: Pick<Heard, "words" | "raw">): Moment | undefined => pack.moments[`${words} ${raw}`] ?? pack.moments[raw] ?? pack.moments[methodOf(raw)];

const isOwnValue = ({kind, name, parts}: Node) => kind === "field" && name !== undefined && parts[0]?.name === "self";

function ownFact(title: string, code: string, value: Node | undefined, group: string, scope: Scope): Fact {
  const {kind, unit} = value === undefined ? {kind: "any" as Kind, unit: undefined} : meaningOf(value, scope);
  return {title: wordsOf(title), note: group, code, kind, unit, topic: "memory", group, set: `${code} = $value`};
}

function namedFacts(parents: Node[], before: number, scope: Scope): Fact[] {
  const steps = parents.flatMap(({blocks}) => blocks.filter(({inside}) => inside[0] <= before && before <= inside[1]).flatMap((block) => block.steps));
  const locals = steps.filter(({kind, code}) => (kind === "local" || kind === "constant") && code[1] <= before);
  return locals.flatMap(({parts}) => {
    const values = parts.filter(({role}) => role === "to");
    return parts.filter(({kind}) => kind === "binding").map(({name = ""}, at) => ownFact(name, name, values[at], "Made in this flow", scope));
  });
}

function rememberedFacts({source, ...rest}: Scope): Fact[] {
  const found = new Map<string, Fact>();
  everyNode(source.body, ({kind, parts}) => {
    if (kind !== "set") return;
    const [target, value] = parts;
    if (target !== undefined && isOwnValue(target) && !found.has(target.name!)) found.set(target.name!, ownFact(target.name!, `self.${target.name}`, value, "Remembered while it runs", {source, ...rest}));
  });
  return [...found.values()];
}

function givenFacts(moment: Moment, names: string[]): Fact[] {
  return moment.facts.map((fact) => ({...fact, group: fact.group ?? "From this moment", code: fact.code.replace(/\{(\d)\}/g, (_, at: string) => names[Number(at)] ?? "nil")}));
}

const momentsIn = (parents: Node[], project: Project, pack: Pack) =>
  parents.filter(({kind}) => FUNCTIONS.has(kind)).flatMap((node) => {
    const [first] = project.heard.get(node) ?? [];
    const moment = first === undefined ? pack.own?.get(node)?.moment : momentOf(pack, first);
    return moment === undefined ? [] : [{node, moment}];
  });

function ownFacts(source: Source, parents: Node[], hasSelf: boolean, project: Project, {own}: Pack): Fact[] {
  if (own === undefined) return [];
  return project.entriesOf(source).flatMap(({node}) => {
    const fact = node === undefined || parents.includes(node) ? undefined : own.get(node)?.fact;
    return fact === undefined || (!hasSelf && fact.code.startsWith("self:")) ? [] : [fact];
  });
}

const OWNER = "self:";
const listedCall = ({calls}: Pack, name = ""): Call | undefined => calls[name] ?? (name.startsWith(OWNER) ? calls[name.slice(OWNER.length)] : undefined);

export function callFor(call: Node, {source, project, pack}: Pick<Scope, "source" | "project" | "pack">): Call | undefined {
  const own = pack.own === undefined ? undefined : project.resolve(source, call)?.node;
  return (own === undefined ? undefined : pack.own?.get(own)?.call) ?? listedCall(pack, call.name);
}

export function scopeAt(source: Source, parents: Node[], before: number, project: Project, pack: Pack): Scope {
  const base: Scope = {source, project, pack, facts: pack.facts, hasSelf: parents.some((node) => isNamedFlow(node) && isMethod(node.name))};
  const moments = momentsIn(parents, project, pack).reverse();
  const given = moments.flatMap(({node, moment}) => givenFacts(moment, settingsOf(node)));
  const scope = {...base, moment: moments[0]?.moment, facts: [...given, ...pack.facts]};
  const {hasSelf} = base;
  const made = ownFacts(source, parents, hasSelf, project, pack);
  return {...scope, facts: [...given, ...namedFacts(parents, before, scope), ...(hasSelf ? rememberedFacts(scope) : []), ...made, ...pack.facts]};
}

function factOf(node: Node, {source, facts}: Scope) {
  for (const fact of facts) {
    const found = matched(source.text, node, fact.code);
    if (found !== undefined) return {fact, holes: [...found].map(([name, one]) => ({hole: fact.holes![name]!, node: one}))};
  }
  return undefined;
}

function plainKind({kind, name = ""}: Node): Kind {
  if (kind === "number") return "number";
  if (kind === "text" || kind === "filled text" || name === "..") return "text";
  if (kind === "yes or no" || name === "not" || COMPARE.some(({code}) => code === name)) return "yes or no";
  return kind === "unary" || MATH[name] !== undefined ? "number" : "any";
}

export function meaningOf(node: Node, scope: Scope): Meaning {
  const found = factOf(inner(node), scope);
  if (found !== undefined) return {...found.fact, holes: found.holes};
  const {name = "", parts} = inner(node);
  const unit = SAME_KIND.has(name) && parts.length === 2 ? meaningOf(parts[0]!, scope).unit : undefined;
  return {title: "", note: "", kind: plainKind(inner(node)), unit, holes: []};
}

const choiceOf = (code: string, kind: Kind, {pack}: Scope) => pack.choices[kind]?.find((one) => one.code === code);
const unquoted = (code: string) => code.slice(1, -1);

function numberWords(code: string, unit: Unit | undefined, {units}: Pack) {
  const measure = unit === undefined ? undefined : units[unit];
  if (measure === undefined) return code;
  const count = Number(code) / measure.per;
  return `${count} ${count === 1 ? measure.one : measure.many}`;
}

export function wordsFor(node: Node, scope: Scope, hole: Hole = ANY): string {
  const {source: {text}, project, source, pack} = scope;
  const code = codeOf(text, node);
  const {kind, name = "", parts} = node;
  const say = (part: Node | undefined, as?: Hole) => (part === undefined ? "" : wordsFor(part, scope, as));
  if (isUnset(node)) return "nothing";
  const choice = choiceOf(code, hole.kind, scope);
  if (choice !== undefined) return choice.title;
  if (kind === "number") return numberWords(code, hole.unit, pack);
  if (kind === "yes or no") return code === "true" ? "yes" : "no";
  if (kind === "text") return unquoted(code);
  if (kind === "group") return say(parts[0], hole);
  const {holes} = meaningOf(node, scope);
  const found = factOf(inner(node), scope);
  if (found !== undefined) return spoken(found.fact.says ?? found.fact.title, pack, holes.map(({hole: own, node: one}) => say(one, measured(own, found.fact, hole))), Object.keys(found.fact.holes ?? {}));
  if (kind === "filled text") return parts.reduceRight((out, part) => out.slice(0, part.code[0] - node.code[0]) + say(part) + out.slice(part.code[1] - node.code[0]), code).slice(1, -1).replace(/[{}]/g, "");
  if (kind === "binary") {
    const [left, right] = parts;
    const {kind: sameKind, unit} = meaningOf(left!, scope);
    const isCheck = COMPARE.some((one) => one.code === name) || SAME_KIND.has(name);
    const word = [...COMPARE, ...JOINTS].find((one) => one.code === name)?.title ?? MATH[name] ?? name;
    return `${say(left)} ${word} ${say(right, isCheck ? {title: "", kind: sameKind, unit} : ANY)}`;
  }
  if (kind === "unary") return name === "not" ? `not ${say(parts[0])}` : name === "#" ? `how many in ${say(parts[0])}` : `minus ${say(parts[0])}`;
  if (kind === "call") {
    const known = callFor(node, scope);
    const title = project.ownTitle(source, node) ?? known?.title ?? titleOf(name);
    const given = parts.filter(({role, kind: own}) => role === "argument" && own !== "function");
    const says = known?.says;
    if (known?.labels !== undefined && known !== listedCall(pack, name)) {
      const words = given.flatMap((part, at) => (known.holes![at]?.from === undefined ? [`${lower(known.labels[at] ?? "", pack)}: ${say(part, known.holes![at])}`] : []));
      return words.length === 0 ? lower(title, pack) : `${lower(title, pack)} (${words.join(", ")})`;
    }
    if (says !== undefined) return spoken(says, pack, given.map((part, at) => say(part, known?.holes?.[at])), known?.names);
    return given.length === 0 ? lower(title, pack) : `${lower(title, pack)}: ${given.map((part, at) => say(part, known?.holes?.[at])).join(", ")}`;
  }
  if (kind === "field") return parts[0]?.name === "self" ? lower(wordsOf(name), pack) : `${say(parts[0])}'s ${lower(wordsOf(name), pack)}`;
  if (kind === "name") return lower(wordsOf(name), pack);
  const look = pack.kinds[hole.kind];
  if (look?.mustPick === true && code === look.start) return "not picked yet";
  if (kind === "table" && look?.says !== undefined) return look.says;
  if (kind === "table") return parts.length === 0 ? "an empty list" : `a list of ${parts.length}`;
  if (kind === "choice") return "one or the other";
  return kind === "function" ? "steps" : "something written in Luau";
}

const measured = (own: Hole, fact: Fact | undefined, {unit}: Hole): Hole => (fact?.topic === "logic" && own.kind === "number" ? {...own, unit} : own);

function spoken(says: string, pack: Pack, given: string[], names: string[] = []) {
  const words = lower(says, pack).replace(/\$(\w+)/g, (_, name: string) => given[names.indexOf(name)] ?? "");
  return words.replace(/\b([a-z]+) \1\b/gi, "$1");
}

export function compareOptions(kind: Kind) {
  return kind === "number" || kind === "any" ? COMPARE : COMPARE.slice(0, 2);
}

const holeLike = (title: string, {kind, unit}: Meaning): Hole => ({title, kind, unit});

function checkRows(given: Node, path: string, scope: Scope): GuideRow[] {
  const {text} = scope.source;
  const node = inner(given);
  const {name = "", parts, nameSpan} = node;
  const [left, right] = parts;
  if (node.kind === "binary" && (name === "and" || name === "or")) {
    return [
      ...checkRows(left!, `${path}l`, scope),
      {type: "joint", key: `${path}j`, node: given, sign: {span: nameSpan!, options: JOINTS, chosen: name}},
      ...checkRows(right!, `${path}r`, scope),
    ];
  }
  if (node.kind === "binary" && COMPARE.some(({code}) => code === name)) {
    const meaning = meaningOf(left!, scope);
    return [
      {type: "value", key: `${path}a`, label: "", node: left!, hole: {...ANY, title: "What to look at"}},
      ...insideRows(left!, `${path}a`, CHECK, scope),
      {type: "value", key: `${path}b`, label: "", node: right!, hole: holeLike("Compare it with", meaning), sign: {span: nameSpan!, options: compareOptions(meaning.kind), chosen: name}},
    ];
  }
  const isNot = node.kind === "unary" && name === "not";
  const asked = isNot ? inner(left!) : node;
  const code = codeOf(text, asked);
  const denied = `not ${asked.kind === "binary" ? `(${code})` : code}`;
  const sign = {span: given.code, options: [{title: "if", code}, {title: "if not", code: denied}], chosen: isNot ? denied : code};
  return [{type: "value", key: `${path}y`, label: "", node: asked, hole: CHECK, sign}, ...insideRows(asked, path, CHECK, scope)];
}

interface Assignment {
  title: string;
  target: Node;
  fact?: Fact;
  value: Node;
  meaning: Pick<Meaning, "kind" | "unit">;
  start: string;
  write: (value: string) => string;
  op?: string;
}

function assignmentOf(step: Node, scope: Scope): Assignment | undefined {
  const {text} = scope.source;
  if (step.kind === "call") {
    for (const fact of scope.facts) {
      const value = fact.set?.includes("=") === false ? matched(text, step, fact.set)?.get("value") : undefined;
      if (value !== undefined) return {title: lower(fact.title, scope.pack), target: step, fact, value, meaning: fact, start: fact.code, write: (next) => fact.set!.replace("$value", () => next)};
    }
    return undefined;
  }
  const [target, value, more] = step.parts;
  if ((step.kind !== "set" && step.kind !== "change") || target === undefined || value === undefined || more !== undefined) return undefined;
  const own = codeOf(text, target);
  const meaning = meaningOf(target, scope);
  const fact = scope.facts.find(({code}) => code === own);
  return {
    title: wordsFor(target, scope),
    target,
    fact,
    value,
    meaning: meaning.kind === "any" ? meaningOf(value, scope) : meaning,
    start: isOwnValue(target) ? `(${own} or 0)` : own,
    write: (next) => `${own} = ${next}`,
    op: step.kind === "change" ? step.name!.slice(0, -1) : undefined,
  };
}

const opOf = (name = "") => (name === "/" ? "//" : name);

function setRows(step: Node, {fact, title, target, value, meaning, start, write, op}: Assignment, scope: Scope): GuideRow[] {
  const {text} = scope.source;
  const [left, right] = value.parts;
  const own = fact?.code ?? start;
  const isSame = value.kind === "binary" && CHANGES[opOf(value.name)] !== undefined && [own, start].includes(codeOf(text, left!));
  const sign = op ?? (isSame ? opOf(value.name) : "=");
  const amount = isSame ? right! : value;
  const isNumber = meaning.kind === "number" || sign !== "=";
  const kind: Kind = isNumber ? "number" : meaning.kind;
  const hole: Hole = {title: "What it becomes", kind, unit: sign === "=" || SAME_KIND.has(sign) ? meaning.unit : undefined};
  const given = codeOf(text, amount);
  const from = own.startsWith("(") || !own.startsWith("self.") ? own : `(${own} or 0)`;
  const options = [{title: "set to", code: write(given)}, ...Object.entries(CHANGES).map(([name, words]) => ({title: words, code: write(`${from} ${name} ${given}`)}))];
  const chosen = sign === "=" ? options[0] : options[1 + Object.keys(CHANGES).indexOf(sign)];
  const box = isNumber && chosen !== undefined ? {span: step.code, options, chosen: chosen.code} : undefined;
  return [{type: "what", key: "what", node: step, target, title, topic: fact?.topic ?? "memory"}, ...valueRows(amount, "to", box === undefined ? "Becomes" : "", hole, scope, box)];
}

function valueRows(node: Node, key: string, label: string, hole: Hole, scope: Scope, sign?: SignBox): GuideRow[] {
  const math = inner(node);
  const [left, right] = math.parts;
  if (math.kind === "binary" && MATH_SIGNS.some(({code}) => code === math.name) && left !== undefined && right !== undefined) {
    const isSame = SAME_KIND.has(math.name!);
    const own = {span: math.nameSpan!, options: MATH_SIGNS, chosen: math.name!};
    const unit = isSame ? (hole.unit ?? meaningOf(left, scope).unit) : undefined;
    return [...valueRows(left, `${key}l`, label, {...hole, unit}, scope, sign), {type: "value", key: `${key}r`, label: "", node: right, hole: {title: "By how much", kind: "number", unit}, sign: own}];
  }
  return [{type: "value", key, label, node, hole, sign}, ...insideRows(node, key, hole, scope)];
}

function insideRows(node: Node, key: string, hole: Hole, scope: Scope): GuideRow[] {
  const call = inner(node);
  const found = factOf(call, scope);
  if (found !== undefined) return found.holes.map(({hole: own, node: one}, at) => ({type: "value", key: `${key}h${at}`, label: own.title, node: one, hole: measured(own, found.fact, hole), isInside: true}));
  if (call.kind !== "call" || callFor(call, scope) === undefined) return [];
  return argumentRows(call, call, scope).map((row) => ({...row, key: `${key}${row.key}`, isInside: true}));
}

function argumentRows(step: Node, call: Node, scope: Scope): GuideRow[] {
  const {pack, project, source} = scope;
  const work = workOf(step);
  const own = project.resolve(source, call)?.node;
  const names = own === undefined ? [] : settingsOf(own).map(wordsOf);
  const known = callFor(call, scope);
  if (project.heardBy(step) !== undefined && known?.holes === undefined && pack.moments[call.name ?? ""]?.title !== "") return [];
  const given = call.parts.filter((part) => part.role === "argument" && part !== work && codeOf(source.text, part) !== "self");
  return given.flatMap((node, at) => {
    const hole = known?.holes?.[at] ?? {title: known?.labels[at] ?? names[at] ?? "", kind: "any" as const};
    if (hole.from !== undefined) return [];
    return valueRows(node, `a${at}`, wordsOf(hole.title), hole, scope);
  });
}

export function guideRows(step: Node, scope: Scope): GuideRow[] {
  const {kind, parts} = step;
  const assignment = assignmentOf(step, scope);
  if (assignment !== undefined) return setRows(step, assignment, scope);
  if (kind === "call") return argumentRows(step, step, scope);
  if (kind === "if") return parts.length > 1 || parts[0] === undefined ? parts.flatMap((part, at) => checkRows(part, `c${at}`, scope)) : [...checkRows(parts[0], "c", scope), {type: "checks", key: "more", node: parts[0]}];
  if (kind === "count") {
    const [, from, to] = parts;
    if (from !== undefined && to !== undefined && codeOf(scope.source.text, from) === "1") return [{type: "value", key: "times", label: "Times", node: to, hole: {title: "How many times", kind: "number"}}];
  }
  return parts.flatMap((node, at): GuideRow[] => {
    if (node.kind === "function" || node.role === "function") return [];
    if (node.kind === "binding") return [{type: "name", key: `n${at}`, node}];
    const answer = kind === "return" ? scope.moment?.answer : undefined;
    const label = answer?.title ?? (node.role === "with" ? "" : node.role === "to" ? "Becomes" : wordsOf(node.role));
    return valueRows(node, `p${at}`, label, answer ?? {title: "Value", kind: "any"}, scope);
  });
}

export const builtInOf = ({kind, name}: Node, pack: Pack) => (kind === "call" ? pack.components.flatMap(({items}) => items).find((one) => one.topic !== undefined && one.name === name) : undefined);

export function noteOf(step: Node, scope: Scope): string {
  const own = step.kind === "call" ? scope.project.resolve(scope.source, step)?.node : undefined;
  const made = own === undefined ? undefined : scope.pack.own?.get(own)?.piece.note;
  const title = guideTitle(step, scope);
  return builtInOf(step, scope.pack)?.note ?? made ?? scope.pack.blocks.flatMap(({items}) => items).find((one) => one.title === title)?.note ?? "";
}

export function guideTitle(step: Node, scope: Scope): string {
  const {pack, project, source} = scope;
  const {kind, parts} = step;
  if (assignmentOf(step, scope) !== undefined || kind === "set") return "Set a value";
  if (kind === "local" || kind === "constant") return "Remember for these steps";
  if (kind === "if") return "Only if";
  if (kind === "count") return "Do it several times";
  if (kind === "return" && parts.length > 0) return scope.moment?.answer === undefined ? "Answer with" : scope.moment.isOwn === true ? "Give back" : "Change what happens";
  return builtInOf(step, pack)?.title ?? stepLook(step, pack, project.ownTitle(source, step), project.heardBy(step)).title;
}

const valueWords = (row: GuideRow, scope: Scope) => {
  if (row.type !== "value" || row.isInside === true) return "";
  const sign = row.sign?.options.find(({code}) => code === row.sign!.chosen)?.title ?? "";
  return `${sign} ${wordsFor(row.node, scope, row.hole)}`.trim();
};

export function stepWords(step: Node, scope: Scope): string {
  const title = lower(guideTitle(step, scope), scope.pack);
  const assignment = assignmentOf(step, scope);
  if (assignment !== undefined) {
    const row = guideRows(step, scope).find(({type}) => type === "value");
    const sign = row?.type === "value" ? row.sign?.options.find(({code}) => code === row.sign!.chosen)?.title : undefined;
    const words = CHANGE_WORDS[sign ?? "set to"]!;
    const by = sign === undefined || sign === "set to" ? assignment.value : (row as {node: Node}).node;
    if (row?.type === "value") return words.replace("$what", assignment.title).replace("$by", wordsFor(by, scope, row.hole));
  }
  const says = step.kind === "call" ? callFor(step, scope)?.says : undefined;
  if (says !== undefined || (step.kind === "call" && callFor(step, scope) !== listedCall(scope.pack, step.name))) return wordsFor(step, scope);
  const answer = scope.moment?.answer;
  if (step.kind === "return" && answer !== undefined && step.parts[0] !== undefined) return scope.moment?.isOwn === true ? `give back ${wordsFor(step.parts[0], scope, answer)}` : `the ${lower(answer.title, scope.pack)} is ${wordsFor(step.parts[0], scope, answer)}`;
  if (step.kind === "if") {
    const [check] = step.parts;
    return check!.name === "not" ? `unless ${wordsFor(check!.parts[0]!, scope)}` : `if ${wordsFor(check!, scope)}`;
  }
  const given = guideRows(step, scope).map((row) => valueWords(row, scope)).filter((words) => words !== "");
  return given.length === 0 ? title : `${title}: ${given.join(", ")}`;
}

const MOST_WORDS = 230;

export function blockWords(block: Block, parents: Node[], scope: Scope): string {
  const {source, project, pack} = scope;
  const wordsIn = (steps: Node[], above: Node[]): string[] =>
    steps
      .filter(({kind}) => kind !== "note")
      .map((step) => {
        const at = scopeAt(source, above, step.code[0], project, pack);
        const inside = isNamedFlow(step) ? [] : (workOf(step)?.blocks ?? step.blocks).slice(0, 1).flatMap((one) => wordsIn(one.steps, [...above, step, ...(workOf(step) === undefined ? [] : [workOf(step)!])]));
        const own = stepWords(step, at);
        return inside.length === 0 ? own : `${own}, ${inside.join(", then ")}`;
      });
  const words = wordsIn(block.steps, parents).join(", then ");
  return words.length > MOST_WORDS ? `${words.slice(0, MOST_WORDS)}…` : words;
}

export function matchedStart(check: Node, scope: Scope) {
  const found = factOf(inner(check), scope);
  if (found?.fact.asStart === undefined) return undefined;
  const words = new Map(Object.keys(found.fact.holes ?? {}).map((name, at) => [name, wordsFor(found.holes[at]!.node, scope, found.holes[at]!.hole)]));
  return {fact: found.fact, title: found.fact.asStart.replace(/\$(\w+)/g, (_, name: string) => words.get(name) ?? "")};
}

const fits = (wanted: Kind, given: Kind) => wanted === "any" || given === "any" || wanted === given || (wanted === "text" && given !== "yes or no");

export const NEAR_GROUPS: ReadonlySet<string> = new Set(["Type it", "From this moment", "Given to this component", "Made in this flow", "Remembered while it runs", "Your components"]);

export interface Offer {
  title: string;
  note: string;
  code: string;
  group: string;
  fact?: Fact;
  needs?: string[];
  components?: Component[];
}

const groupOf = ({group, topic}: Fact, pack: Pack) => {
  const subject = subjectOf(pack, topic);
  return group ?? subject.group ?? subject.title;
};

function factCode({code, holes = {}}: Fact) {
  return code.replace(/\$(\w+)/g, (_, name: string) => holes[name]!.start!);
}

function firstOf({kind, unit}: Fact, pack: Pack) {
  if (unit !== undefined) return String(pack.units[unit]!.per);
  return kind === "any" ? "1" : startOf(kind, pack);
}

function checked(code: string, kind: Kind, pack: Pack) {
  if (kind === "number") return `${code} >= 1`;
  const start = pack.kinds[kind]?.start ?? "nil";
  return start === "nil" || start === "{}" ? `${code} ~= nil` : `${code} == ${start}`;
}

const variablesIn = (scope: Scope): Offer[] =>
  scope.facts.filter(({set}) => set !== undefined).map((fact) => ({title: fact.title, note: fact.note, group: groupOf(fact, scope.pack), code: fact.set!.replace("$value", () => firstOf(fact, scope.pack)), fact, needs: fact.needs}));

export function offersFor(hole: Hole, scope: Scope): Offer[] {
  if (hole.kind === "variable") return variablesIn(scope);
  const choices = (scope.pack.choices[hole.kind] ?? []).map(({title, code, group, note = ""}) => ({title, code, group, note}));
  const facts = scope.facts.flatMap((fact): Offer[] => {
    const {title, note, kind, needs, components} = fact;
    const group = groupOf(fact, scope.pack);
    const code = factCode(fact);
    const own = {title, note, group, fact, needs, components};
    if (hole.kind !== "yes or no" || kind === "yes or no") return fits(hole.kind, kind) ? [{...own, code}] : [];
    return [{...own, code: checked(code, kind, scope.pack), note: `Compare it: ${note.charAt(0).toLowerCase()}${note.slice(1)}`}];
  });
  const given = facts.filter(({group}) => NEAR_GROUPS.has(group));
  return [...given, ...choices, ...facts.filter((one) => !given.includes(one))];
}

export const kindWords = ({kind, unit}: Pick<Fact, "kind" | "unit">, {kinds, units}: Pack) => (kind === "any" ? "" : (units[unit ?? ""] ?? kinds[kind])?.title ?? "");

const FILLED = /\{([^{}]*)\}/g;

export function filledWords(node: Node, scope: Scope) {
  const {text} = scope.source;
  const [begin] = node.code;
  return node.parts.reduceRight((out, part) => out.slice(0, part.code[0] - begin) + wordsFor(part, scope) + out.slice(part.code[1] - begin), codeOf(text, node)).slice(1, -1);
}

const plainText = (code: string) => code.slice(1, -1).replaceAll('\\"', '"').replaceAll("\\\\", "\\");
const escaped = (words: string, mark: string) => words.replaceAll("\\", "\\\\").replaceAll(mark, `\\${mark}`);

export const shownText = (node: Node, scope: Scope) => (node.kind === "text" ? plainText(codeOf(scope.source.text, node)) : filledWords(node, scope));

export function writtenText(words: string, node: Node, scope: Scope) {
  const own = new Map(node.kind === "filled text" ? node.parts.map((part) => [wordsFor(part, scope), codeOf(scope.source.text, part)]) : []);
  const codeFor = (name: string) => own.get(name.trim()) ?? scope.facts.find(({title, holes}) => holes === undefined && title.toLowerCase() === name.trim().toLowerCase())?.code;
  const isFilled = [...words.matchAll(FILLED)].some(([, name = ""]) => codeFor(name) !== undefined);
  if (!isFilled) return `"${escaped(words, '"')}"`;
  return `\`${escaped(words, "`").replace(FILLED, (whole, name: string) => (codeFor(name) === undefined ? `\\${whole}` : `{${codeFor(name)}}`))}\``;
}

export function textWith(node: Node, code: string, scope: Scope) {
  const given = codeOf(scope.source.text, node);
  const inside = node.kind === "text" ? escaped(plainText(given), "`").replaceAll("{", "\\{") : given.slice(1, -1);
  return `\`${inside} {${code}}\``;
}
