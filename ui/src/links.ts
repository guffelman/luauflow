import {codeOf, isNamedFlow, type Node} from "./node";
import type {Source, Target, Trigger} from "./project";

export interface Shared {
  name: string;
  source: Source;
}

export interface Link {
  shared: Shared;
  from: Trigger;
  to: Trigger;
  reads: number;
}

interface Touched {
  written: Map<Shared, Set<Node>>;
  read: Map<Shared, Set<Node>>;
  reads: Map<Shared, number>;
}

interface Views {
  sharedBy: (source: Source, name: string, at: number, inside: Node) => Shared | undefined;
  resolve: (source: Source, call: Node) => Target | undefined;
  isHandler: (node: Node) => boolean;
}

const CLEARED = /^(nil|false|\{\s*\})$/;

function rootOf(node: Node): Node {
  return node.kind === "field" || node.kind === "item" ? rootOf(node.parts[0]!) : node;
}

function touchedBy(start: Target, {sharedBy, resolve, isHandler}: Views): Touched {
  const out: Touched = {written: new Map(), read: new Map(), reads: new Map()};
  const seen = new Set<Node>();

  function walk({source, node: flow}: Target) {
    if (seen.has(flow)) return;
    seen.add(flow);
    const add = (kept: Map<Shared, Set<Node>>, {name, code}: Node) => {
      const shared = sharedBy(source, name!, code[0], flow);
      if (shared === undefined) return;
      kept.set(shared, (kept.get(shared) ?? new Set()).add(flow));
      if (kept === out.read) out.reads.set(shared, (out.reads.get(shared) ?? 0) + 1);
    };
    const write = (place: Node, value: Node | undefined) => {
      const root = rootOf(place);
      const clears = root === place && value !== undefined && CLEARED.test(codeOf(source.text, value));
      if (root.kind === "name" && !clears) add(out.written, root);
      if (root !== place) place.parts.slice(1).forEach(see);
    };
    const see = (node: Node) => {
      if (isNamedFlow(node) || isHandler(node)) return;
      if (node.kind === "name") add(out.read, node);
      const target = resolve(source, node);
      if (target !== undefined) walk(target);
      const values = node.parts.filter(({role}) => role === "to");
      const places = node.parts.filter(({role}) => role === "set" || role === "change");
      places.forEach((place, at) => write(place, values[at]));
      node.parts.filter((part) => !places.includes(part)).forEach(see);
      node.blocks.forEach(({steps}) => steps.forEach(see));
    };
    flow.blocks.forEach(({steps}) => steps.forEach(see));
  }
  walk(start);
  return out;
}

export function linksOf(triggers: Trigger[], views: Views): Link[] {
  const touched = triggers.map((trigger) => ({trigger, ...touchedBy(trigger.target, views)}));
  const links = touched.flatMap(({trigger: from, written}) =>
    [...written].flatMap(([shared, writers]) =>
      touched.flatMap(({trigger: to, read, reads}) => {
        const readers = read.get(shared);
        const isApart = readers !== undefined && [...readers].some((flow) => !writers.has(flow));
        return isApart && to.target.node !== from.target.node ? [{shared, from, to, reads: reads.get(shared)!}] : [];
      }),
    ),
  );
  return links.sort((one, other) => other.reads - one.reads);
}
