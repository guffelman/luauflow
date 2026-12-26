import {COLORS, type IconName} from "../controls/Icon";
import {type Block, codeOf, ENDS, FUNCTIONS, isSetup, type Node, type Slot, workOf} from "./node";
import type {Source} from "./project";
import type {Row} from "./rows";

export const CARD = 288;
export const HEAD = 36;
export const TALL = 58;
export const LINE = 30;
export const ROW = 28;
export const NOTE = 18;
export const CODE_LINE = 17;
export const GUIDE_ROW = 32;
const EDGE = 8;
const GAP = 30;
const BESIDE = 36;
const BRANCH = 40;
const BYPASS = 110;
const PANEL_HEAD = 26;
const MOST_LINES = 8;
const BODY = 30;
const INSET = 16;
const SPINE = 24;
const LOOP = 64;
const LOOP_LINE = 40;
const MOST_LABEL = 18;
const APART = 28;
const FRAME_HEAD = 34;
const LEAST_SETUP = 3;

export type Point = [number, number];

export interface Place {
  source: Source;
  path: string;
}

export interface Inside {
  title: string;
  about: string;
  block: Block;
  node: Node;
  parents: Node[];
  place: Place;
}

export interface Frame {
  key: string;
  inside: Inside;
  step: Node;
  place: Place;
  x: number;
  y: number;
  width: number;
  height: number;
}

export type GroupKind = "setup" | "values" | "flows" | "types";

export const GROUPS: Record<GroupKind, {title: string; icon: IconName; color: string}> = {
  setup: {title: "Setup", icon: "settings", color: COLORS.quiet},
  values: {title: "Set values", icon: "settings", color: COLORS.actor},
  flows: {title: "Flows made here", icon: "piece", color: COLORS.area},
  types: {title: "Types made here", icon: "info", color: COLORS.water},
};

export interface PlacedGroup {
  key: string;
  kind: GroupKind;
  steps: Node[];
  place: Place;
  open: boolean;
  x: number;
  y: number;
  height: number;
}

export interface PlacedCard {
  key: string;
  place: Place;
  step: Node;
  group?: GroupKind;
  detail: string;
  head: number;
  parents: Node[];
  rows: Row[];
  open: boolean;
  block: Block;
  x: number;
  y: number;
  height: number;
}

export interface Wire {
  key: string;
  points: Point[];
  arrow: boolean;
}

export interface Panel {
  key: string;
  title: string;
  color: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface WireLabel {
  key: string;
  text: string;
  x: number;
  y: number;
}

export interface PlacedSlot extends Slot {
  key: string;
  source: Source;
  x: number;
  y: number;
  tight: boolean;
}

export interface Views {
  rowsOf: (step: Node, place: Place) => Row[];
  isOpen: (step: Node, place: Place) => boolean;
  wordsOf: (step: Node) => Words;
  insideOf: (step: Node, place: Place) => Inside | undefined;
  listens: (step: Node) => boolean;
  isGroupOpen: (first: Node, place: Place) => boolean;
  guided?: (step: Node, place: Place, parents: Node[]) => number | undefined;
  checkWords?: (check: Node, place: Place, parents: Node[]) => string;
}

export interface Words {
  words: string;
  again?: boolean;
  now?: boolean;
}

export interface Tidy {
  key: string;
  source: Source;
  block: Block;
  x: number;
  y: number;
}

export interface Drawing {
  panels: Panel[];
  frames: Frame[];
  groups: PlacedGroup[];
  tidies: Tidy[];
  cards: PlacedCard[];
  wires: Wire[];
  labels: WireLabel[];
  slots: PlacedSlot[];
  ends: boolean;
  width: number;
  height: number;
}

const LOOPS = new Set(["while", "repeat", "count", "each"]);
export const WIRE = "#5a6270";

export const codeLines = (text: string) => Math.min(MOST_LINES, text.split("\n").length);

const VALUES = new Set(["local", "constant", "set", "change"]);
export const isValue = ({kind}: Node) => VALUES.has(kind);

function groupKind(step: Node): GroupKind | undefined {
  if (isValue(step)) return "values";
  if (FUNCTIONS.has(step.kind)) return "flows";
  return step.kind === "type" ? "types" : undefined;
}

interface Run {
  kind?: GroupKind | "events";
  steps: Node[];
}

const isLater = (step: Node) => workOf(step) !== undefined;
const blocksOf = (step: Node): Block[] => (FUNCTIONS.has(step.kind) ? [] : (workOf(step)?.blocks ?? step.blocks));

export function inlineRow(text: string, rows: Row[]): Row | undefined {
  const [first, second, third] = rows.filter(({node}) => node !== undefined);
  const isSet = first?.label === "set" && second?.label === "to" && third === undefined;
  if (second !== undefined && !isSet) return undefined;
  const row = isSet ? {...second!, named: first.node} : first;
  return row === undefined || row.node!.kind === "function" || codeOf(text, row.node!).includes("\n") ? undefined : row;
}

export function summaryOf(step: Node, text: string) {
  const work = workOf(step);
  const parts = step.parts.filter((part) => part !== work && (step.kind !== "call" || part.role === "argument"));
  if (parts.length === 0) return "";
  return text.slice(parts[0]!.code[0], parts.at(-1)!.code[1]).split("\n")[0]!;
}

export const canBranch = ({kind, blocks, parts}: Node) => kind === "if" && blocks.length === parts.length && blocks.at(-1)!.end !== null;

export const isText = ({kind}: Node) => kind === "note" || kind.startsWith("unread");

function bodyHeight(step: Node, text: string, rows: Row[], isOpen: boolean) {
  const lines = codeLines(codeOf(text, step)) * CODE_LINE;
  if (step.kind === "note") return lines + 4 + EDGE;
  if (isText(step)) return lines + 12 + EDGE;
  const note = step.note === undefined ? 0 : NOTE;
  const inside = isOpen ? rows.length * ROW + (canBranch(step) ? ROW : 0) : 0;
  return note + inside + (inside > 0 ? EDGE : 0);
}

const sum = (values: number[]) => values.reduce((all, one) => all + one, 0);

const endsEarly = ({steps}: Block) => ENDS.has(steps.at(-1)?.kind ?? "");

function setupIn({source}: Place, block: Block) {
  if (block !== source.body) return 0;
  const end = block.steps.findIndex((step) => !isSetup(step));
  const count = end < 0 ? block.steps.length : end;
  return count >= LEAST_SETUP ? count : 0;
}

const shortened = (words: string) => (words.length > MOST_LABEL ? `${words.slice(0, MOST_LABEL)}…` : words);

function outcomeOf({parts}: Node, at: number, wordsOf: (check: Node) => string) {
  if (parts.length === 1) return at === 0 ? "Yes" : "No";
  if (at >= parts.length) return "Otherwise";
  return shortened(wordsOf(parts[at]!));
}

export function drawFlow(body: Block, start: Place, above: Node[], {rowsOf, isOpen, wordsOf, insideOf, listens, isGroupOpen, guided, checkWords}: Views): Drawing {
  const isPlain = (step: Node, place: Place) => blocksOf(step).length === 0 && insideOf(step, place) === undefined;

  const isPanel = (step: Node) => isLater(step) && wordsOf(step).now !== true;

  function columnsOf(step: Node, place: Place) {
    const widths = blocksOf(step).map((block) => blockWidth(block, place));
    return step.kind === "if" && step.blocks.length === step.parts.length ? [...widths, BYPASS] : widths;
  }

  const isGuard = ({kind, parts, blocks}: Node, place: Place) =>
    kind === "if" && parts.length === 1 && blocks.length === 1 && endsEarly(blocks[0]!) && blockWidth(blocks[0]!, place) === CARD;

  function stepWidth(step: Node, place: Place): number {
    const inside = insideOf(step, place);
    const framed = inside === undefined ? CARD : blockWidth(inside.block, inside.place) + INSET * 2;
    if (blocksOf(step).length === 0) return framed;
    if (isGuard(step, place)) return Math.max(framed, (CARD + SPINE) * 2);
    const columns = columnsOf(step, place);
    const inner = sum(columns) + BESIDE * (columns.length - 1);
    const beside = LOOPS.has(step.kind) ? LOOP : INSET;
    return Math.max(framed, inner + (LOOPS.has(step.kind) || isPanel(step) ? beside * 2 : 0));
  }

  function blockWidth(block: Block, place: Place): number {
    const widths = runsOf(block, place).map(({kind, steps}) => Math.max(...steps.map((step) => stepWidth(step, place))) + (kind === "events" && steps.length > 1 ? INSET * 2 : 0));
    return Math.max(CARD, ...widths);
  }

  function kindOf(step: Node, place: Place) {
    if (listens(step)) return "events";
    return isPlain(step, place) ? groupKind(step) : undefined;
  }

  const out: Drawing = {panels: [], cards: [], wires: [], labels: [], slots: [], tidies: [], frames: [], groups: [], ends: !endsEarly(body), width: blockWidth(body, start), height: 0};
  const wire = (points: Point[], {arrow = false} = {}) =>
    out.wires.push({key: `wire ${out.wires.length}`, points, arrow});
  const label = (text: string, x: number, y: number) => out.labels.push({key: `label ${out.labels.length}`, text, x, y});

  const drop = ({source}: Place, block: Block, at: number, x: number, y: number, tight = false) => {
    if (block.end === null) return;
    out.slots.push({key: `slot ${out.slots.length}`, source, at, indent: block.indent, x, y, tight});
  };

  function runsOf(block: Block, place: Place): Run[] {
    const setup = setupIn(place, block);
    const runs: Run[] = setup > 0 ? [{kind: "setup", steps: block.steps.slice(0, setup)}] : [];
    for (const step of block.steps.slice(setup)) {
      const kind = kindOf(step, place);
      const last = runs.at(-1);
      if (kind !== undefined && last?.kind === kind) last.steps.push(step);
      else runs.push({kind, steps: [step]});
    }
    return runs;
  }

  function placeGroup(kind: GroupKind, steps: Node[], block: Block, x: number, top: number, parents: Node[], place: Place): number {
    const open = kind === "values" || isGroupOpen(steps[0]!, place);
    const group: PlacedGroup = {key: `group ${out.groups.length}`, kind, steps, place, open, x: x - CARD / 2, y: top, height: LINE};
    out.groups.push(group);
    if (!open) return top + LINE;
    let y = top + LINE;
    steps.forEach((step, at) => {
      if (at > 0) drop(place, block, step.lines![0], x, y, true);
      y = placeStep(step, block, x, y, parents, place, kind);
    });
    group.height = y + EDGE - top;
    return y + EDGE;
  }

  function placeEvents(steps: Node[], block: Block, x: number, top: number, parents: Node[], place: Place): number {
    const width = Math.max(...steps.map((step) => stepWidth(step, place))) + INSET * 2;
    const panel: Panel = {key: `panel ${out.panels.length}`, title: `Waits for any of these ${steps.length}`, color: COLORS.chest, x: x - width / 2, y: top, width, height: 0};
    out.panels.push(panel);
    let y = top + PANEL_HEAD + 8;
    steps.forEach((step, at) => {
      if (at > 0) drop(place, block, step.lines![0], x, y + APART / 2);
      y = placeStep(step, block, x, y + (at > 0 ? APART : 0), parents, place);
    });
    panel.height = y + INSET - top;
    return y + INSET;
  }

  function placeRun({kind, steps}: Run, block: Block, x: number, top: number, parents: Node[], place: Place): number {
    if (kind !== undefined && kind !== "events" && (kind === "setup" || steps.length > 1)) return placeGroup(kind, steps, block, x, top, parents, place);
    return steps.length > 1 ? placeEvents(steps, block, x, top, parents, place) : placeStep(steps[0]!, block, x, top, parents, place);
  }

  function placeBlock(block: Block, x: number, top: number, parents: Node[], place: Place): number {
    let y = top;
    if (block.end === null) out.tidies.push({key: `tidy ${out.tidies.length}`, source: place.source, block, x: x + 16, y: y + 8});
    for (const run of runsOf(block, place)) {
      wire([[x, y], [x, y + GAP]], {arrow: true});
      if (run.kind !== "setup") drop(place, block, run.steps[0]!.lines![0], x, y + GAP / 2 - 3);
      y = placeRun(run, block, x, y + GAP, parents, place);
    }
    if (endsEarly(block)) return y;
    wire([[x, y], [x, y + GAP]]);
    if (block.end !== null) drop(place, block, block.end, x, y + GAP / 2);
    return y + GAP;
  }

  function placeStep(step: Node, block: Block, x: number, y: number, parents: Node[], place: Place, group?: GroupKind): number {
    const rows = rowsOf(step, place);
    const open = isOpen(step, place);
    const {text} = place.source;
    const guideHeight = guided === undefined || isText(step) ? undefined : guided(step, place, parents);
    const detail = guideHeight !== undefined || open || isText(step) || listens(step) || FUNCTIONS.has(step.kind) ? "" : summaryOf(step, text);
    const single = group === undefined ? HEAD : LINE;
    const head = group === undefined && detail !== "" ? TALL : single;
    const height = head + (guideHeight ?? bodyHeight(step, text, rows, open));
    out.cards.push({key: `card ${out.cards.length}`, place, step, group, detail, head, parents, rows, open, block, x: x - CARD / 2, y, height});
    const inside = insideOf(step, place);
    const bottom = inside === undefined ? y + height : placeInside(inside, step, x, y + height, place);
    return placeBlocks(step, x, bottom, [...parents, step], place);
  }

  function placeInside(inside: Inside, step: Node, x: number, top: number, place: Place): number {
    const width = blockWidth(inside.block, inside.place) + INSET * 2;
    const frame: Frame = {key: `frame ${out.frames.length}`, inside, step, place, x: x - width / 2, y: top + 8, width, height: 0};
    out.frames.push(frame);
    wire([[x, top], [x, top + 8]]);
    const end = placeBlock(inside.block, x, frame.y + FRAME_HEAD, [...inside.parents, inside.node], inside.place) + INSET;
    frame.height = end - frame.y;
    return end;
  }

  function placeBlocks(step: Node, x: number, bottom: number, inside: Node[], place: Place): number {
    const [body] = blocksOf(step);
    if (body === undefined) return bottom;
    if (LOOPS.has(step.kind)) return placeLoop(step, body, x, bottom, inside, place);
    if (step.kind === "do") return placeBlock(body, x, bottom, inside, place);
    return isLater(step) ? placeLater(step, body, x, bottom, inside, place) : placeBranches(step, x, bottom, inside, place);
  }

  function placeLoop({kind}: Node, body: Block, x: number, bottom: number, parents: Node[], place: Place): number {
    const isCounted = kind === "each" || kind === "count";
    const side = bottom - HEAD / 2;
    const far = blockWidth(body, place) / 2 + LOOP_LINE;
    wire([[x, bottom], [x, bottom + 26]]);
    const end = placeBlock(body, x, bottom + 26, parents, place);
    if (!endsEarly(body)) wire([[x, end], [x, end + 14], [x - far, end + 14], [x - far, side], [x - CARD / 2, side]], {arrow: true});
    wire([[x + CARD / 2, side], [x + far, side], [x + far, end + 30], [x, end + 30]]);
    label(isCounted ? "Each round" : "Again", x, bottom + 15);
    label(isCounted ? "After last" : "When done", x + far, bottom + 15);
    return end + 30;
  }

  function placePanel(body: Block, title: string, color: string, x: number, top: number, parents: Node[], place: Place): number {
    const width = blockWidth(body, place) + INSET * 2;
    const panel: Panel = {key: `panel ${out.panels.length}`, title, color, x: x - width / 2, y: top, width, height: 0};
    out.panels.push(panel);
    const end = placeBlock(body, x, top + PANEL_HEAD, parents, place) + INSET;
    panel.height = end - top;
    return end;
  }

  function placeLater(step: Node, body: Block, x: number, bottom: number, parents: Node[], place: Place): number {
    const {words, now} = wordsOf(step);
    const inside = [...parents, workOf(step)!];
    if (now !== true) return placePanel(body, words.charAt(0).toUpperCase() + words.slice(1), COLORS.path, x, bottom, inside, place);
    label(words, x + 60, bottom + 10);
    return placeBlock(body, x, bottom, inside, place);
  }

  function placeGuard(block: Block, x: number, bottom: number, parents: Node[], place: Place): number {
    const middle = x - SPINE - CARD / 2;
    const row = bottom + BRANCH;
    wire([[x, bottom], [x, bottom + 14], [middle, bottom + 14], [middle, row]]);
    label("Yes", middle, bottom + 28);
    const end = placeBlock(block, middle, row, parents, place) + 6;
    wire([[x, bottom], [x, end]]);
    label("No", x, bottom + 28);
    return end;
  }

  function placeBranches(step: Node, x: number, bottom: number, parents: Node[], place: Place): number {
    if (isGuard(step, place)) return placeGuard(step.blocks[0]!, x, bottom, parents, place);
    const columns = columnsOf(step, place);
    const total = sum(columns) + BESIDE * (columns.length - 1);
    const row = bottom + BRANCH;
    let left = x - total / 2;
    const placed = columns.map((width, at) => {
      const middle = left + width / 2;
      left += width + BESIDE;
      const block = step.blocks[at];
      wire([[x, bottom], [x, bottom + 14], [middle, bottom + 14], [middle, row]]);
      label(outcomeOf(step, at, (check) => checkWords?.(check, place, parents) ?? codeOf(place.source.text, check)), middle, bottom + 28);
      return {middle, block, end: block === undefined ? row : placeBlock(block, middle, row, parents, place)};
    });
    const exit = Math.max(...placed.map(({end}) => end)) + 20;
    for (const {middle, block, end} of placed) {
      if (block === undefined || !endsEarly(block)) wire([[middle, end], [middle, exit], [x, exit]]);
    }
    return exit;
  }

  out.height = placeBlock(body, out.width / 2, BODY, above, start) + BODY;
  return out;
}

export function wirePath(points: Point[], left: number, top: number) {
  const round = 8;
  const at = ([x, y]: Point) => `${(x - left).toFixed(1)} ${(y - top).toFixed(1)}`;
  const toward = ([x, y]: Point, [tx, ty]: Point): Point => {
    const length = Math.hypot(tx - x, ty - y);
    const share = length === 0 ? 0 : Math.min(round, length / 2) / length;
    return [x + (tx - x) * share, y + (ty - y) * share];
  };
  const turns = points.slice(1, -1).map((corner, index) => `L${at(toward(corner, points[index]!))}Q${at(corner)} ${at(toward(corner, points[index + 2]!))}`);
  return `M${at(points[0]!)}${turns.join("")}L${at(points.at(-1)!)}`;
}
