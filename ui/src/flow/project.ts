import {type Link, linksOf, type Shared} from "./links";
import {entriesOf, type FlowEntry, titleOf} from "./looks";
import {type Block, callOf, codeOf, everyNode, FUNCTIONS, isMethod, isNamedFlow, methodOf, type Node, workOf} from "./node";
import type {FlowKind, Pack} from "./pack";

export interface Source {
  name: string;
  text: string;
  body: Block;
}

export interface Heard {
  title: string;
  raw: string;
  words: string;
  kind: FlowKind;
  handler: Node;
  isMod?: boolean;
  nameKey?: string;
}

export interface Target {
  source: Source;
  node: Node;
  parents: Node[];
}

export interface Trigger {
  key: string;
  heard: Heard;
  target: Target;
  owner?: Target;
}

interface Bound {
  name: string;
  value: Node;
  scope: Node | undefined;
}

interface Named extends Shared {
  at: number;
  scope: Node | undefined;
}

export type Names = Record<string, string>;

export interface Lookup {
  text: string;
  valueOf: (name: string, at: number) => Node | undefined;
  handlerOf: (value: Node) => Node | undefined;
  spellings: (code: string, parents: Node[]) => string[];
  isOutside: (name: string, at: number) => boolean;
}

interface Index {
  flows: Target[];
  bounds: Bound[];
  named: Named[];
  answer?: Node;
}

const indexes = new WeakMap<Source, Index>();
const isWithin = (scope: Node | undefined, at: number) => scope === undefined || (scope.code[0] <= at && at < scope.code[1]);
const scopeOf = (parents: Node[]) => parents.findLast(({blocks}) => blocks.length > 0);

function indexOf(source: Source): Index {
  const kept = indexes.get(source);
  if (kept !== undefined) return kept;
  const index: Index = {flows: [], bounds: [], named: [], answer: source.body.steps.findLast(({kind}) => kind === "return")?.parts[0]};
  everyNode(source.body, (node, parents) => {
    if (node.kind === "function" || FUNCTIONS.has(node.kind)) index.flows.push({source, node, parents});
    for (const {kind, name, code} of node.parts) {
      if (kind === "binding") index.named.push({name: name!, source, at: code[0], scope: node.blocks.length > 0 ? node : scopeOf(parents)});
    }
    if (node.kind !== "local" && node.kind !== "constant") return;
    const values = node.parts.filter(({role}) => role === "to");
    node.parts.filter(({kind}) => kind === "binding").forEach(({name}, at) => {
      if (values[at] !== undefined) index.bounds.push({name: name!, value: values[at], scope: scopeOf(parents)});
    });
  });
  indexes.set(source, index);
  return index;
}

const innermost = <Item extends {scope: Node | undefined}>(items: Item[], at: number) =>
  items.filter(({scope}) => isWithin(scope, at)).sort((one, other) => (other.scope?.code[0] ?? -1) - (one.scope?.code[0] ?? -1))[0];

function sharedBy(source: Source, name: string, at: number, {code: [start]}: Node): Shared | undefined {
  const [found] = indexOf(source)
    .named.filter((one) => one.name === name && one.at <= at && isWithin(one.scope, at))
    .sort((one, other) => other.at - one.at);
  return found !== undefined && found.at < start ? found : undefined;
}

const plain = (name: string) => name.replace(":", ".");
const unquoted = (code: string) => code.replace(/^["'`]|["'`]$/g, "");

function boundTo(source: Source, name: string, at: number) {
  return innermost(indexOf(source).bounds.filter((one) => one.name === name && one.value.code[0] <= at), at)?.value;
}

function flowNamed(source: Source, name: string, at: number): Target | undefined {
  const own = indexOf(source).flows.filter(({node}) => isNamedFlow(node) && plain(node.name) === plain(name));
  const found = innermost(own.map((target) => ({target, scope: scopeOf(target.parents)})), at)?.target;
  if (found !== undefined) return found;
  const value = boundTo(source, name, at);
  return value?.kind === "function" ? indexOf(source).flows.find(({node}) => node === value) : undefined;
}

export interface Project {
  sources: Source[];
  heard: ReadonlyMap<Node, Heard[]>;
  triggers: Trigger[];
  resolve: (source: Source, call: Node) => Target | undefined;
  heardBy: (step: Node) => Heard | undefined;
  listens: (step: Node) => boolean;
  insideOf: (source: Source, step: Node) => Target | undefined;
  entriesOf: (source: Source) => FlowEntry[];
  answerOf: (source: Source) => string | undefined;
  nameOf: (target: Target) => string;
  nameKeyOf: (target: Target) => string | undefined;
  ownTitle: (source: Source, step: Node) => string | undefined;
  usedBy: (target: Target) => Target[];
  startedBy: (target: Target) => Trigger[];
  links: () => Link[];
}

function once<Value>(make: () => Value): () => Value {
  let kept: {value: Value} | undefined;
  return () => (kept ??= {value: make()}).value;
}

function valuesOf(source: Source, loop: Node, name: string): string[] {
  const names = loop.parts.filter(({kind}) => kind === "binding");
  const place = names.findIndex((one) => one.name === name);
  const given = loop.parts.find(({role}) => role === "in");
  const table = given?.kind === "name" ? boundTo(source, given.name!, loop.code[0]) : given;
  if (place < 0 || table?.kind !== "table") return [];
  return table.parts.flatMap((part) => {
    const value = part.kind === "entry" ? part.parts[place] : place === 1 ? part : undefined;
    return value === undefined ? [] : [unquoted(codeOf(source.text, value))];
  });
}

function lookupOf(source: Source, isInside: (path: string) => boolean): Lookup {
  const loopsWith = (parents: Node[], name: string) => parents.filter(({kind}) => kind === "each").flatMap((loop) => valuesOf(source, loop, name));
  return {
    text: source.text,
    valueOf: (name, at) => boundTo(source, name, at),
    handlerOf: (value) => (value.kind === "function" ? value : value.kind === "name" ? flowNamed(source, value.name!, value.code[0])?.node : undefined),
    spellings: (code, parents) => {
      const [, name] = /^(\w+)$|\{(\w+)\}/.exec(code)?.filter((one) => one !== undefined) ?? [];
      const values = name === undefined ? [] : loopsWith(parents, name);
      return values.length === 0 ? [unquoted(code)] : values.map((value) => unquoted(code).replace(name === code ? name : `{${name}}`, value));
    },
    isOutside: (name, at) => {
      const value = boundTo(source, name, at);
      return value?.kind === "call" && value.name === "require" && value.parts[1] !== undefined && !isInside(unquoted(codeOf(source.text, value.parts[1])));
    },
  };
}

export function readProject(sources: Source[], pack: Pack, names: Names = {}): Project {
  const byPath = new Map(sources.map((source) => [source.name.replace(/(\/init)?\.luau?$/, ""), source]));
  const moduleAt = (from: Source, path: string) => {
    const own = path.replace(/^[@.]*\//, "").replaceAll(".", "/");
    const folders = from.name.split("/").slice(0, -1);
    for (let depth = folders.length; depth >= 0; depth--) {
      const found = byPath.get([...folders.slice(0, depth), own].join("/"));
      if (found !== undefined) return found;
    }
    return undefined;
  };
  const heard = new Map<Node, Heard[]>();
  const triggers: Trigger[] = [];

  const moduleOf = (source: Source, name: string, at: number) => {
    const value = boundTo(source, name, at);
    const path = value?.kind === "call" && value.name === "require" ? value.parts.find(({role}) => role === "argument") : undefined;
    return path === undefined ? undefined : moduleAt(source, unquoted(codeOf(source.text, path)));
  };

  const flowKey = ({source, node}: Target) => (isNamedFlow(node) ? `${source.name} ${node.name}` : undefined);

  const resolve = (source: Source, {kind, name = "", code}: Node): Target | undefined => {
    if (kind !== "call") return undefined;
    const [at] = code;
    const [, owner, method] = /^(\w+)(?:[.:](\w+))?$/.exec(name) ?? [];
    if (owner === undefined) return undefined;
    if (owner === "self" && method !== undefined) return indexOf(source).flows.find(({node}) => isNamedFlow(node) && node.name.endsWith(`:${method}`));
    const module = moduleOf(source, owner, at);
    if (module === undefined) return flowNamed(source, name, at);
    const {answer} = indexOf(module);
    if (answer?.name === undefined) return undefined;
    return flowNamed(module, method === undefined ? answer.name : `${answer.name}.${method}`, answer.code[0]);
  };

  for (const source of sources) {
    const lookup = lookupOf(source, (path) => moduleAt(source, path) !== undefined);
    const {flows} = indexOf(source);
    const listen = (found: Heard, from: Node, parents: Node[]) => {
      const target = flows.find(({node}) => node === found.handler);
      if (target === undefined) return;
      const isHook = found.words !== "" || found.isMod === true;
      const nameKey = isHook ? `${found.words} ${found.raw}`.trim() : flowKey(target);
      const one = {...found, nameKey, title: names[nameKey ?? ""] ?? found.title};
      for (const node of new Set([one.handler, from])) heard.set(node, [...(heard.get(node) ?? []), one]);
      const above = parents.findLast((parent) => isNamedFlow(parent));
      triggers.push({key: `${source.name} ${from.code[0]} ${one.raw}`, heard: one, target, owner: flows.find(({node}) => node === above)});
    };
    everyNode(source.body, (node, parents) => pack.heard?.(node, parents, lookup).forEach((one) => listen(one, node, parents)));
    for (const {node, title, kind, parents} of entriesOf(source, pack)) {
      if (node === undefined || kind === "called" || heard.has(node)) continue;
      listen({title, raw: node.name === undefined ? "" : methodOf(node.name), words: "", kind, handler: node}, node, parents);
    }
  }
  const heardBy = (step: Node) => heard.get(workOf(step) ?? callOf(step) ?? step)?.[0];
  const listens = (step: Node) => !FUNCTIONS.has(step.kind) && heardBy(step) !== undefined;

  const calledIn = (source: Source, node: Node): Target | undefined => {
    if (node.kind === "function") return undefined;
    const target = resolve(source, node);
    if (target !== undefined) return target;
    for (const part of node.parts) {
      const found = calledIn(source, part);
      if (found !== undefined) return found;
    }
    return undefined;
  };

  const insideOf = (source: Source, step: Node): Target | undefined => {
    if (isNamedFlow(step)) return {source, node: step, parents: []};
    if (step.kind === "local" || step.kind === "constant") {
      const work = step.parts.find(({role, kind}) => role === "to" && kind === "function");
      if (work !== undefined) return {source, node: work, parents: [step]};
    }
    const handler = workOf(step) === undefined ? heardBy(step)?.handler : undefined;
    return handler === undefined ? calledIn(source, step) : indexOf(source).flows.find(({node}) => node === handler);
  };
  const nameKeyOf = (target: Target) => {
    const [first] = heard.get(target.node) ?? [];
    return first?.isMod === true ? first.nameKey : (flowKey(target) ?? first?.nameKey);
  };

  const nameOf = (target: Target) => {
    const {node} = target;
    const own = names[nameKeyOf(target) ?? ""];
    if (own !== undefined) return own;
    const [first] = heard.get(node) ?? [];
    if (first !== undefined && (first.isMod === true || !isNamedFlow(node))) return first.title;
    const start = isNamedFlow(node) && isMethod(node.name) ? pack.starts[methodOf(node.name)] : undefined;
    return start?.title ?? titleOf(node.name ?? "Its own steps");
  };

  const ownTitle = (source: Source, step: Node) => {
    if (isNamedFlow(step)) return nameOf({source, node: step, parents: []});
    const call = callOf(step);
    const target = call === undefined ? undefined : resolve(source, call);
    return target === undefined ? undefined : nameOf(target);
  };

  const flowAround = (source: Source, parents: Node[]) => {
    const around = parents.findLast((node) => isNamedFlow(node) || (node.kind === "function" && heard.has(node)));
    return indexOf(source).flows.find(({node}) => node === around);
  };

  const users = once(() => {
    const found = new Map<Node, Set<Target>>();
    for (const source of sources) {
      everyNode(source.body, (node, parents) => {
        const isGiven = node.kind === "name" && (node.role === "argument" || node.role === "to" || node.role === "value");
        const target = isGiven ? flowNamed(source, node.name!, node.code[0]) : resolve(source, node);
        const user = target === undefined ? undefined : flowAround(source, parents);
        if (target !== undefined && user !== undefined && user.node !== target.node) found.set(target.node, (found.get(target.node) ?? new Set()).add(user));
      });
    }
    return found;
  });

  const usedBy = ({node}: Target) => {
    const owners = isNamedFlow(node) ? [] : triggers.flatMap(({target, owner}) => (target.node === node && owner !== undefined ? [owner] : []));
    return [...new Set([...owners, ...(users().get(node) ?? [])])];
  };

  const startedBy = (target: Target) => {
    const seen = new Set<Node>();
    const found: Trigger[] = [];
    const climb = (one: Target) => {
      if (seen.has(one.node)) return;
      seen.add(one.node);
      const own = triggers.filter((trigger) => trigger.target.node === one.node);
      found.push(...own);
      if (own.length === 0) usedBy(one).forEach(climb);
    };
    climb(target);
    return found;
  };

  const links = once(() => linksOf(triggers, {sharedBy, resolve, isHandler: (node) => heard.has(node) && node.kind === "function"}));

  const readEntries = (source: Source) =>
    entriesOf(source, pack, heard).map((entry) => (entry.node === undefined ? entry : {...entry, title: names[nameKeyOf({source, node: entry.node, parents: []}) ?? ""] ?? entry.title}));
  const entriesIn = new Map(sources.map((source) => [source, once(() => readEntries(source))]));
  const entries = (source: Source) => entriesIn.get(source)!();

  return {sources, heard, heardBy, listens, insideOf, triggers, resolve, entriesOf: entries, answerOf: (source) => indexOf(source).answer?.name, nameOf, nameKeyOf, ownTitle, usedBy, startedBy, links};
}
