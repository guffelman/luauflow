import type {Place} from "./layout";
import type {Node} from "./node";
import type {Source} from "./project";

export interface Turned {
  details: ReadonlyMap<string, ReadonlySet<string>>;
  inside: ReadonlySet<string>;
  setups: ReadonlySet<string>;
  coded: ReadonlySet<string>;
  texts: ReadonlyMap<string, string>;
}

export const NOTHING_TURNED: Turned = {details: new Map(), inside: new Set(), setups: new Set(), coded: new Set(), texts: new Map()};

export const keyOf = ({code, kind}: Node, {source, path}: Place) => `${path}|${source.name}:${code[0]}:${kind}`;

function changeIn(before: string, after: string) {
  const most = Math.min(before.length, after.length);
  let start = 0;
  while (start < most && before[start] === after[start]) start++;
  let same = 0;
  while (same < most - start && before.at(-1 - same) === after.at(-1 - same)) same++;
  return {start, end: before.length - same, by: after.length - before.length};
}

export function followed(turned: Turned, sources: Source[]): Turned {
  const texts = new Map(sources.map(({name, text}) => [name, text]));
  const changes = new Map(sources.flatMap(({name, text}) => {
    const before = turned.texts.get(name);
    return before === undefined || before === text ? [] : [[name, changeIn(before, text)] as const];
  }));
  if (changes.size === 0) return {...turned, texts};

  const moved = (key: string) => {
    const parts = key.split("|").map((part) => {
      const [name = "", at, kind] = part.split(":");
      const change = changes.get(name);
      if (change === undefined || Number(at) < change.start) return part;
      return Number(at) < change.end ? undefined : `${name}:${Number(at) + change.by}:${kind}`;
    });
    return parts.includes(undefined) ? [] : [parts.join("|")];
  };
  return {
    details: new Map([...turned.details].flatMap(([key, open]) => moved(key).map((next) => [next, open] as const))),
    inside: new Set([...turned.inside].flatMap(moved)),
    setups: new Set([...turned.setups].flatMap(moved)),
    coded: new Set([...turned.coded].flatMap(moved)),
    texts,
  };
}
