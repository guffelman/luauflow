import type {IconName} from "../controls/Icon";
import type {Node} from "./node";
import type {Owned} from "./own";
import type {Heard, Lookup} from "./project";

export type FlowKind = "triggered" | "looping" | "scheduled" | "called";

export type Topic = string;
export type Kind = string;
export type Unit = string;

export interface Subject {
  title: string;
  group?: string;
  icon: IconName;
  color: string;
}

export interface KindLook {
  title: string;
  start?: string;
  kept?: string;
  says?: string;
  listed?: "all" | "text";
  mustPick?: boolean;
}

export interface Measure {
  title: string;
  one: string;
  many: string;
  per: number;
  step: number;
  isType?: boolean;
}

export interface Origin {
  moment: string;
  at: number;
}

export interface Hole {
  title: string;
  kind: Kind;
  unit?: Unit;
  start?: string;
  about?: string;
  from?: Origin;
}

export interface Choice {
  code: string;
  title: string;
  group: string;
  note?: string;
}

export interface Fact {
  title: string;
  note: string;
  code: string;
  kind: Kind;
  topic: Topic;
  unit?: Unit;
  group?: string;
  holes?: Record<string, Hole>;
  says?: string;
  set?: string;
  asStart?: string;
  needs?: string[];
  components?: Component[];
}

export interface Moment {
  title?: string;
  about: string;
  topic: Topic;
  facts: Fact[];
  answer?: Hole;
  isOwn?: boolean;
}

export interface Component {
  name: string;
  title: string;
  note: string;
  settings: string;
  call: string;
  code: string;
  needs?: string[];
  topic?: Topic;
  expert?: boolean;
  holes?: Record<string, Hole>;
  says?: string;
  about?: string;
  gives?: Hole;
  uses?: Component[];
  plugin?: string;
}

export interface Piece {
  title: string;
  note: string;
  code: string;
  topic?: Topic;
  begins?: string;
  saved?: Component;
  holes?: Hole[];
  expert?: boolean;
  icon?: IconName;
  color?: string;
  needs?: string[];
  components?: Component[];
}

export interface Example {
  subject?: Topic;
  expert?: boolean;
  kind: FlowKind;
  topic: string;
  title: string;
  note: string;
  who: string;
  flows?: Record<string, string>;
  code?: string;
  properties?: string;
  events?: string;
  needs?: string[];
  components?: Component[];
  asks?: Record<string, Hole>;
}

export interface Start {
  title: string;
  kind: FlowKind;
}

export interface Work {
  title: string;
  words: string;
  now?: boolean;
  kind?: FlowKind;
  again?: boolean;
  lists?: boolean;
}

export interface Call {
  title: string;
  labels: string[];
  names?: string[];
  holes?: Hole[];
  topic?: Topic;
  says?: string;
}

export interface Group<Item> {
  title: string;
  items: Item[];
}

export interface Pack {
  title: string;
  thing: string;
  hint: string;
  proper: string[];
  topics: Record<Topic, Subject>;
  kinds: Record<Kind, KindLook>;
  units: Record<Unit, Measure>;
  whole?: Moment;
  keepsEmpty?: boolean;
  starts: Record<string, Start>;
  opens: string[];
  works: Record<string, Work>;
  calls: Record<string, Call>;
  blocks: Group<Piece>[];
  components: Group<Component>[];
  examples: Example[];
  facts: Fact[];
  moments: Record<string, Moment>;
  choices: Partial<Record<Kind, Choice[]>>;
  own?: Owned;
  heard?: (node: Node, parents: Node[], lookup: Lookup) => Heard[];
}

export const filled = (pattern: string, holes: Record<string, Hole>) => pattern.replace(/\$(\w+)/g, (_, name: string) => holes[name]!.start!);

const answered = (pattern: string, answers: Record<string, string>) => pattern.replace(/\$(\w+)/g, (found, name: string) => answers[name] ?? found);

export const answeredWith = (example: Example, answers: Record<string, string>): Example => ({...example, asks: undefined, flows: Object.fromEntries(Object.entries(example.flows ?? {}).map(([flow, code]) => [flow, answered(code, answers)]))});

export const component = (name: string, title: string, note: string, settings: string, example: string, body: string, needs: string[] = []): Component => ({
  name,
  title,
  note,
  settings,
  call: `${name}(${example})`,
  code: `local function ${name}(${settings})\n${body
    .split("\n")
    .map((line) => (line === "" ? "" : `\t${line}`))
    .join("\n")}\nend`,
  needs,
});

export const part = (topic: Topic, name: string, title: string, note: string, says: string, holes: Record<string, Hole>, body: string, needs: string[] = [], given = Object.keys(holes).join(", ")): Component => {
  const example = filled(Object.keys(holes).map((one) => `$${one}`).join(", "), holes);
  return {...component(name, title, note, given, example, body, needs), topic, holes, says};
};

export const callsOf = (components: Component[]): Record<string, Call> =>
  Object.fromEntries(components.map(({name, title, holes = {}, topic, says}) => [name, {title, labels: Object.values(holes).map((hole) => hole.title), names: Object.keys(holes), holes: Object.values(holes), topic, says}]));

export const amount = (title: string, start: string): Hole => ({kind: "number", title, start});
export const words = (title: string, start: string): Hole => ({kind: "text", title, start: `"${start}"`});

export const subjectOf = ({topics}: Pack, topic: Topic) => topics[topic] ?? topics.own!;

export const startOf = (kind: Kind, {kinds, choices}: Pack) => kinds[kind]?.start ?? choices[kind]?.[0]?.code ?? "nil";

export const beginsFlow = ({starts, opens}: Pack, method: string) => starts[method] !== undefined || opens.includes(method);

export const joined = (one: Pack, other: Pack): Pack => ({
  title: other.title,
  thing: other.thing,
  hint: other.hint,
  proper: [...one.proper, ...other.proper],
  topics: {...other.topics, ...one.topics},
  kinds: {...one.kinds, ...other.kinds},
  units: {...one.units, ...other.units},
  whole: other.whole,
  keepsEmpty: other.keepsEmpty,
  starts: {...one.starts, ...other.starts},
  opens: [...one.opens, ...other.opens],
  works: {...one.works, ...other.works},
  calls: {...one.calls, ...other.calls},
  blocks: [...other.blocks, ...one.blocks],
  components: [...other.components, ...one.components],
  examples: [...other.examples, ...one.examples],
  facts: [...other.facts, ...one.facts],
  moments: {...one.moments, ...other.moments},
  choices: {...one.choices, ...other.choices},
  heard: other.heard ?? one.heard,
});
