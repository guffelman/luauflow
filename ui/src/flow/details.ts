import {codeOf, everyNode, isNamedFlow, type Node} from "./node";
import type {Component, Hole, Topic} from "./pack";
import type {Names, Source} from "./project";

const MOST = 80;

export interface Detail {
  title?: string;
  about?: string;
  topic?: Topic;
  settings?: Record<string, Hole>;
  gives?: Hole;
}

export const flowKey = (file: string, name = "") => `${file} ${name}`;

export type Details = Record<string, Detail>;

export function readDetails(text: string): Details {
  const found: Record<string, string | Detail> = text === "" ? {} : JSON.parse(text);
  return Object.fromEntries(Object.entries(found).map(([key, one]) => [key, typeof one === "string" ? {title: one} : one]));
}

export function writtenDetails(details: Details) {
  const rows = Object.entries(details).map(([key, one]): [string, string | Detail] => [key, one.title !== undefined && Object.keys(one).length === 1 ? one.title : one]);
  return `${JSON.stringify(Object.fromEntries(rows.sort(([one], [other]) => (one < other ? -1 : 1))), null, 2)}\n`;
}

export const namesFrom = (details: Details): Names => Object.fromEntries(Object.entries(details).flatMap(([key, {title}]) => (title === undefined ? [] : [[key, title]])));

export function withDetail(details: Details, key: string, change: Detail): Details {
  const {[key]: old, ...others} = details;
  const kept = Object.entries({...old, ...change}).filter(([, value]) => value !== undefined && value !== "");
  return kept.length === 0 ? others : {...others, [key]: Object.fromEntries(kept)};
}

export const detailOf = ({title, about, topic, holes, gives}: Component): Detail => ({title, about, topic, settings: holes, gives});

interface Keyed {
  node: Node;
  key: string;
  words: string;
}

const kept = new WeakMap<Source, Map<Node, Keyed>>();

const keyed = (source: Source) => [...keysOf(source).values()];

function keysOf(source: Source): Map<Node, Keyed> {
  const known = kept.get(source);
  if (known !== undefined) return known;
  const seen = new Map<string, number>();
  const found = new Map<Node, Keyed>();
  everyNode(source.body, (node, parents) => {
    if (node.lines === undefined || node.kind === "note" || isNamedFlow(node)) return;
    const flow = parents.findLast((one) => isNamedFlow(one))?.name ?? "";
    const words = `${source.name} ${flow} > ${codeOf(source.text, node).split("\n")[0]!.slice(0, MOST)}`;
    const count = (seen.get(words) ?? 0) + 1;
    seen.set(words, count);
    found.set(node, {node, words, key: count === 1 ? words : `${words} (${count})`});
  });
  kept.set(source, found);
  return found;
}

export const stepKey = (source: Source, step: Node) => keysOf(source).get(step)?.key;
export const stepWith = (source: Source, key: string) => keyed(source).find((one) => one.key === key)?.node;

function placeAfter(before: string, after: string) {
  const most = Math.min(before.length, after.length);
  let same = 0;
  while (same < most && before[same] === after[same]) same++;
  let last = 0;
  while (last < most - same && before.at(-1 - last) === after.at(-1 - last)) last++;
  return (at: number) => (at <= same ? at : at >= before.length - last ? at + after.length - before.length : undefined);
}

export interface Gone {
  step: Node;
  into?: string;
}

const isWithin = ({code: [from, to]}: Node, {code}: Node) => code[0] <= from && to <= code[1];

function keysWithout({step, into}: Gone, before: Source, after: Source): Map<string, string> {
  const moved = new Map<string, string>();
  const isNew = ({node}: Keyed) => into !== undefined && after.body.steps.some((one) => one.name === into && isWithin(node, one));
  const pair = (old: Keyed[], next: Keyed[]) => old.forEach(({key}, at) => next[at] !== undefined && moved.set(key, next[at].key));
  const [inside, others] = [keyed(before).filter(({node}) => isWithin(node, step)), keyed(before).filter(({node}) => !isWithin(node, step))];
  const next = Map.groupBy(keyed(after).filter((one) => !isNew(one)), ({words}) => words);
  for (const [words, own] of Map.groupBy(others, (one) => one.words)) pair(own, next.get(words) ?? []);
  pair(inside, keyed(after).filter(isNew));
  return moved;
}

export function movedKeys(before: Source, after: Source, gone?: Gone): Map<string, string> {
  if (gone !== undefined) return keysWithout(gone, before, after);
  const old = keyed(before);
  const next = keyed(after);
  const counted = (all: Keyed[]) => Map.groupBy(all, ({words}) => words);
  const oldWords = counted(old);
  const nextWords = counted(next);
  const isSame = (words: string) => oldWords.get(words)?.length === nextWords.get(words)?.length;
  const placeOf = placeAfter(before.text, after.text);
  const moved = new Map<string, string>();
  for (const {node, key, words} of old) {
    const at = placeOf(node.code[0]);
    const found = isSame(words) ? key : next.find((one) => one.node.code[0] === at && !isSame(one.words))?.key;
    if (found !== undefined) moved.set(key, found);
  }
  return moved;
}

export function followed(details: Details, before: Source, after: Source, gone?: Gone): Details {
  const moved = movedKeys(before, after, gone);
  const steps = new Set(keyed(before).map(({key}) => key));
  return Object.fromEntries(Object.entries(details).flatMap(([key, one]) => (!steps.has(key) ? [[key, one]] : moved.has(key) ? [[moved.get(key)!, one]] : [])));
}
