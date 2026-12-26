import {COLORS, type IconName} from "../controls/Icon";
import {builtInOf, guideTitle, scopeAt, stepWords, wordsFor} from "../flow/guide";
import {CARD, type Drawing, drawFlow, GROUPS, isValue, LINE, type PlacedCard, WIRE, type Point, type WireLabel} from "../flow/layout";
import {type FlowEntry, KINDS, stepLook, wordsOf, workWords} from "../flow/looks";
import {occasionsOf} from "../flow/moments";
import {codeOf, isNamedFlow, type Node} from "../flow/node";
import {fileTitle} from "../flow/outline";
import {type Pack, subjectOf, type Topic} from "../flow/pack";
import type {Project, Source, Target} from "../flow/project";

export const PILL = 46;
const FLOW_GAP = 60;
const FILE_GAP = 90;
const BAND_GAP = 160;
const EDGE = 50;
const TITLE = 24;
const TILE = 24;
const FILLED = 0.6;
const LETTER = 0.36;
const LEAST_FULL = 0.55;
const TIMES = Array.from({length: 24}, (_, at) => 0.6 + at * 0.1);
const REACTS = "Reacts to something";
const HELPERS = "Helpers";
const TESTS = "Tests";

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SheetCard extends Box {
  title: string;
  text: string;
  icon: IconName;
  color: string;
  isLine: boolean;
  head: number;
}

export interface SheetFlow extends Box {
  key: string;
  title: string;
  icon: IconName;
  color: string;
  words: string;
  target?: Target;
  cards: SheetCard[];
  frames: (Box & {color: string; title: string})[];
  fills: [string, string][];
  bars: [string, string][];
  lines: string;
  labels: WireLabel[];
}

export interface SheetFile extends Box {
  source: Source;
  title: string;
  color: string;
  flows: SheetFlow[];
}

export interface SheetGroup extends Box {
  title: string;
}

export interface Sheet {
  groups: SheetGroup[];
  files: SheetFile[];
  uses: Map<Source, Set<Source>>;
  title: number;
  width: number;
  height: number;
}

const most = (values: number[]) => values.reduce((all, one) => Math.max(all, one), 0);
const areaOf = (boxes: Box[]) => boxes.reduce((all, {width, height}) => all + width * height, 0);

function columned<Item extends Box>(boxes: Item[], gap: number, tall: number) {
  let x = 0;
  let y = 0;
  let wide = 0;
  const placed = boxes.map((box) => {
    if (y > 0 && y + box.height > tall) {
      x += wide + gap;
      y = 0;
      wide = 0;
    }
    const next = {...box, x, y};
    y += box.height + gap;
    wide = Math.max(wide, box.width);
    return next;
  });
  return {placed, width: x + wide, height: most(placed.map((box) => box.y + box.height))};
}

function packed<Item extends Box>(boxes: Item[], gap: number, ratio: number) {
  const side = Math.sqrt(areaOf(boxes.map((box) => ({...box, width: box.width + gap, height: box.height + gap}))) / ratio);
  const longest = ({width, height}: {width: number; height: number}) => Math.max(width / ratio, height);
  const [best] = TIMES.map((times) => columned(boxes, gap, side * times)).sort((one, other) => longest(one) - longest(other));
  return best!;
}

const rect = ({x, y, width, height}: Box) => `M${x} ${y}h${width}v${height}h${-width}z`;
function tipOf(points: Point[]) {
  const [[fromX], [x, y]] = [points.at(-2)!, points.at(-1)!];
  return fromX < x ? `M${x - 7} ${y - 5}L${x} ${y}L${x - 7} ${y + 5}` : `M${x - 5} ${y - 7}L${x} ${y}L${x + 5} ${y - 7}`;
}

const line = (points: Point[]) => points.map(([x, y], at) => `${at === 0 ? "M" : "L"}${x} ${y}`).join("");

function byColor<Item>(items: Item[], colorOf: (item: Item) => string, pathOf: (item: Item) => string): [string, string][] {
  return [...Map.groupBy(items, colorOf)].map(([color, own]) => [color, own.map(pathOf).join("")]);
}

function topicLook(step: Node, pack: Pack) {
  const topic = builtInOf(step, pack)?.topic;
  if (topic === undefined) return {};
  const {icon, color} = subjectOf(pack, topic);
  return {icon, color};
}

function guidedWords(card: PlacedCard, project: Project, pack: Pack) {
  const {step, place, parents} = card;
  const scope = scopeAt(place.source, parents, step.code[0], project, pack);
  const title = guideTitle(step, scope);
  if (step.kind === "if") return {title, text: wordsFor(step.parts[0]!, scope)};
  const words = stepWords(step, scope);
  return {title, text: words.toLowerCase().startsWith(`${title.toLowerCase()}: `) ? words.slice(title.length + 2) : words.toLowerCase() === title.toLowerCase() ? "" : words};
}

function cardsOf({cards, groups}: Drawing, project: Project, pack: Pack, simple: boolean): SheetCard[] {
  const steps = cards.map((card) => {
    const {step, group, place: {source}, detail, head, x, y, height} = card;
    const look = stepLook(step, pack, project.ownTitle(source, step), project.heardBy(step));
    const isLine = group !== undefined;
    if (simple && !isLine) return {...look, ...topicLook(step, pack), ...guidedWords(card, project, pack), head, isLine, x, y: y + PILL, width: CARD, height};
    return {...look, title: isLine && isValue(step) ? "" : look.title, text: detail, head, isLine, x, y: y + PILL, width: CARD, height};
  });
  const grouped = groups.map(({kind, steps: {length}, open, x, y, height}) => ({...GROUPS[kind], text: open ? "" : `${length} things`, head: LINE, isLine: false, x, y: y + PILL, width: CARD, height}));
  return [...grouped, ...steps];
}

function flowsOf(source: Source, project: Project, pack: Pack, simple: boolean): SheetFlow[] {
  const all = project.entriesOf(source);
  const entries: (FlowEntry & {topic?: Topic})[] = simple ? occasionsOf(source, all, project, pack) : all.filter(({node, parents}) => node === undefined || (isNamedFlow(node) && parents.length === 0));
  return entries.map(({key, title, kind, block, node, parents, topic}) => {
    const {icon, color} = topic === undefined ? KINDS[kind] : subjectOf(pack, topic);
    const drawing = drawFlow(block, {source, path: ""}, simple && node !== undefined ? [...parents, node] : parents, {
      rowsOf: () => [],
      isOpen: () => false,
      wordsOf: (step) => workWords(step, pack, project.heard),
      insideOf: (step, place) =>
        node !== undefined && isNamedFlow(step) ? {title: "", about: "", block: step.blocks[0]!, node: step, parents: [], place} : undefined,
      listens: project.listens,
      isGroupOpen: () => false,
    });
    const cards = cardsOf(drawing, project, pack, simple);
    const blocks = cards.filter(({isLine}) => !isLine);
    return {
      key: `${source.name} ${key}`,
      title,
      icon,
      color,
      words: node === undefined ? `${title} ${source.name}` : `${title} ${source.name} ${codeOf(source.text, node)}`,
      target: node === undefined ? undefined : {source, node, parents},
      cards,
      frames: [...drawing.frames.map((frame) => ({...frame, color: COLORS.area, title: frame.inside.title})), ...drawing.panels].map(({x, y, width, height, color, title}) => ({x, y: y + PILL, width, height, color, title})),
      labels: drawing.labels.map((label) => ({...label, y: label.y + PILL})),
      fills: byColor(blocks, ({color}) => color, rect),
      bars: byColor(blocks, ({color}) => color, ({x, y, head}) => rect({x: x + 9, y: y + (head - TILE) / 2, width: TILE, height: TILE})),
      lines: drawing.wires.map(({points, arrow}) => {
        const lower = points.map(([x, y]): Point => [x, y + PILL]);
        return line(lower) + (arrow ? tipOf(lower) : "");
      }).join(""),
      x: 0,
      y: 0,
      width: drawing.width,
      height: drawing.height + PILL,
    };
  });
}

function usesOf(project: Project) {
  const uses = new Map<Source, Set<Source>>(project.sources.map((source) => [source, new Set()]));
  for (const source of project.sources) {
    for (const {node} of project.entriesOf(source)) {
      if (node === undefined) continue;
      project.usedBy({source, node, parents: []}).forEach((user) => user.source !== source && uses.get(user.source)!.add(source));
    }
  }
  return uses;
}

function groupNamer(project: Project, isTest: (source: Source) => boolean) {
  const reacting = new Set(project.triggers.map(({target}) => target.source));
  const foldersOf = ({name}: Source) => name.split("/").slice(0, -1);
  const [first = [], ...others] = project.sources.filter((source) => !isTest(source)).map(foldersOf);
  const apart = first.findIndex((folder, at) => others.some((folders) => folders[at] !== folder));
  const shared = apart < 0 ? first.length : apart;
  return (source: Source) => {
    if (isTest(source)) return TESTS;
    if (reacting.has(source)) return REACTS;
    const folder = foldersOf(source)[shared];
    return folder === undefined ? HELPERS : wordsOf(folder);
  };
}

const PLACES: Record<string, number> = {[REACTS]: -2, [HELPERS]: -1, [TESTS]: 1};
const inOrder = (title: string) => PLACES[title] ?? 0;

interface Group {
  title: string;
  files: SheetFile[];
}

const rowWidth = (files: SheetFile[]) => files.reduce((all, {width}) => all + width + FILE_GAP, -FILE_GAP);

function rowsWithin(files: SheetFile[], wide: number): SheetFile[][] {
  return files.reduce<SheetFile[][]>((rows, file) => {
    const last = rows.at(-1);
    if (last === undefined || rowWidth([...last, file]) > wide) return [...rows, [file]];
    last.push(file);
    return rows;
  }, []);
}

function bandsWithin(groups: Group[], wide: number): Group[][] {
  return groups.reduce<Group[][]>((bands, group) => {
    const last = bands.at(-1);
    const taken = last === undefined ? wide : last.reduce((all, {files}) => all + rowWidth(files) + BAND_GAP, 0);
    if (last === undefined || taken + rowWidth(group.files) > wide) return [...bands, [group]];
    last.push(group);
    return bands;
  }, []);
}

function laidOut(groups: Group[], wide: number, head: number) {
  const placed: SheetFile[] = [];
  const heads: SheetGroup[] = [];
  let y = 0;
  for (const band of bandsWithin(groups, wide)) {
    const top = y + head;
    const rows = band.length === 1 ? rowsWithin(band[0]!.files, wide) : [band.flatMap(({files}) => files)];
    const starts = new Map(band.map(({title, files}) => [files[0]!, title]));
    y = top;
    for (const row of rows) {
      const gaps = row.slice(1).map((file) => (starts.has(file) ? BAND_GAP : FILE_GAP));
      const taken = row.reduce((all, {width}) => all + width, 0);
      const free = wide - gaps.reduce((all, gap) => all + gap, 0);
      const stretch = taken / free > LEAST_FULL ? free / taken : 1;
      const height = most(row.map((file) => file.height));
      let x = 0;
      row.forEach((file, at) => {
        x += gaps[at - 1] ?? 0;
        const title = starts.get(file);
        if (title !== undefined) heads.push({title, x, y: top - head, width: file.width * stretch, height: head});
        placed.push({...file, x, y, width: file.width * stretch, height});
        x += file.width * stretch;
      });
      y += height + FILE_GAP;
    }
    y += BAND_GAP - FILE_GAP;
  }
  return {files: placed, groups: heads, width: wide, height: y - BAND_GAP};
}

export function sheetOf(project: Project, pack: Pack, isTest: (source: Source) => boolean, view: {width: number; height: number}, simple = false): Sheet {
  const starts = new Set(project.triggers.filter(({heard}) => heard.isMod === true).map(({target}) => target.source));
  const drawn = project.sources.map((source) => ({source, ...packed(flowsOf(source, project, pack, simple), FLOW_GAP, 1.2)}));
  const area = areaOf(drawn.map((one) => ({...one, x: 0, y: 0, width: one.width + EDGE * 2 + FILE_GAP, height: one.height + EDGE * 2 + FILE_GAP})));
  const title = TITLE / Math.sqrt((view.width * view.height * FILLED) / area);
  const files = drawn.map(({source, placed, width, height}) => ({
    source,
    title: fileTitle(source),
    color: starts.has(source) ? COLORS.chest : isTest(source) ? WIRE : COLORS.area,
    flows: placed.map((flow) => ({...flow, x: flow.x + EDGE, y: flow.y + title + EDGE / 2})),
    x: 0,
    y: 0,
    width: Math.max(width + EDGE * 2, (fileTitle(source).length + 1) * title * LETTER),
    height: height + title + EDGE * 1.5,
  }));
  const groupOf = groupNamer(project, isTest);
  const rank = (file: SheetFile) => (starts.has(file.source) ? Infinity : file.height);
  const groups = [...Map.groupBy(files, ({source}) => groupOf(source))]
    .map(([name, own]) => ({title: name, files: own.toSorted((one, other) => (rank(one) === rank(other) ? 0 : rank(other) - rank(one)))}))
    .sort((one, other) => inOrder(one.title) - inOrder(other.title));
  const ratio = view.width / view.height;
  const least = most(files.map(({width}) => width));
  const longest = ({width, height}: {width: number; height: number}) => Math.max(width / ratio, height);
  const [best] = TIMES.map((times) => laidOut(groups, Math.max(least, Math.sqrt(area * ratio) * times), title * 1.3)).sort((one, other) => longest(one) - longest(other));
  return {...best!, uses: usesOf(project), title};
}

export const isOver = ({x, y, width, height}: Box, atX: number, atY: number) => atX >= x && atX <= x + width && atY >= y && atY <= y + height;
