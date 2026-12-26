import {wordsOf} from "./looks";
import type {Occasion} from "./moments";
import {codeOf, everyNode, isMethod, methodOf, type Node, settingsOf, type Span} from "./node";
import type {Fact} from "./pack";

export type Given = string | number | boolean;

export interface Seen {
  steps: ReadonlyMap<number, number>;
  values: ReadonlyMap<string, string>;
  paused: number | null;
}

export interface Run {
  state: "stopped" | "off" | "unsaved" | "waiting" | "on";
  seen: Seen;
  marked: number | null;
  onPlay: () => void;
  onWatch: () => void;
  onUnwatch: () => void;
  onTry: (method: string, given: Given[]) => void;
  onForce: (span: Span) => void;
  onMark: (at: number | null) => void;
  onContinue: () => void;
}

export interface Ask {
  name: string;
  title: string;
  start: string;
}

export type Trial = {type: "check"; span: Span} | {type: "flow"; method: string; asks: Ask[]};

const FROM_GAME = ["actor", "view", "delta"];
export const NOTHING_SEEN: Seen = {steps: new Map(), values: new Map(), paused: null};

export const seenIn = ({steps, values, paused}: {steps: [number, number][]; values: [number, number, string][]; paused: number | null}): Seen => ({
  steps: new Map(steps),
  values: new Map(values.map(([first, last, value]) => [`${first}:${last}`, value])),
  paused,
});

export const valueOf = ({values}: Seen, {code: [first, last]}: Node) => values.get(`${first}:${last}`);

function comparedWith(node: Node, name: string, text: string) {
  let found: string | undefined;
  node.blocks.forEach((block) =>
    everyNode(block, ({parts}) => {
      const other = parts.length === 2 ? parts.find((part) => part.name !== name) : undefined;
      if (other?.kind === "text" && parts.some((part) => part.name === name)) found ??= codeOf(text, other).slice(1, -1);
    }),
  );
  return found;
}

export function trialOf({node, step}: Pick<Occasion, "node" | "step">, text: string, facts: Fact[] = []): Trial | undefined {
  if (step?.kind === "if") return {type: "check", span: step.parts[0]!.code};
  if (step !== undefined || node?.name === undefined || !isMethod(node.name)) return undefined;
  const settings = settingsOf(node);
  const asked = settings.filter((name) => !FROM_GAME.includes(name));
  if (asked.length > 0 && asked.length < settings.length) return undefined;
  return {type: "flow", method: methodOf(node.name), asks: asked.map((name) => ({name, title: facts[settings.indexOf(name)]?.title ?? wordsOf(name), start: comparedWith(node, name, text) ?? ""}))};
}

export function givenFrom(words: string): Given {
  const text = words.trim();
  if (text.toLowerCase() === "yes") return true;
  if (text.toLowerCase() === "no") return false;
  return text !== "" && Number.isFinite(Number(text)) ? Number(text) : words;
}
