import {type Details, flowKey} from "./details";
import {wordsOf} from "./looks";
import {isBuiltIn} from "./moments";
import {isMethod, isNamedFlow, methodOf, type Node, settingsOf} from "./node";
import type {Call, Fact, Hole, Kind, Moment, Pack, Piece, Unit} from "./pack";
import type {Project, Source} from "./project";

export interface Own {
  key: string;
  holes: [string, Hole][];
  call?: Call;
  moment: Moment;
  fact?: Fact;
  piece: Piece;
}

export type Owned = ReadonlyMap<Node, Own>;

export interface Type {
  title: string;
  kind: Kind;
  unit?: Unit;
}

const ANY: Type = {title: "Anything", kind: "any"};

export function typesIn({kinds, units, choices}: Pack): Type[] {
  const measured = Object.entries(units).filter(([, {isType}]) => isType === true).map(([unit, {title}]) => ({title, kind: "number", unit}));
  const known = Object.entries(kinds).filter(([kind, {start}]) => kind !== ANY.kind && (start !== undefined || choices[kind] !== undefined));
  return [...known.flatMap(([kind, {title}]) => [{title, kind}, ...(kind === "number" ? measured : [])]), ANY];
}

export const typeOf = ({kind, unit}: Hole, pack: Pack) => typesIn(pack).find((one) => one.kind === kind && one.unit === unit) ?? ANY;

export function holesOf(node: Node, settings: Record<string, Hole> = {}): [string, Hole][] {
  return settingsOf(node).map((name) => [name, settings[name] ?? {title: wordsOf(name), kind: "any"}]);
}

const startsOf = (holes: [string, Hole][]) => holes.map(([, {start}]) => start ?? "nil").join(", ");
const originFacts = (name: string, {from}: Hole, {moments}: Pack): Fact[] =>
  from === undefined ? [] : (moments[from.moment]?.facts ?? []).filter(({code}) => code.includes(`{${from.at}}`)).map((fact) => ({...fact, code: fact.code.replaceAll(`{${from.at}}`, name), set: fact.set?.replaceAll(`{${from.at}}`, name)}));

export function needsWords(holes: Hole[]) {
  const asked = holes.filter(({from}) => from === undefined);
  return asked.length === 0 ? "" : `Needs: ${asked.map(({title}) => title.toLowerCase()).join(", ")}`;
}

export function ownedIn(project: Project, pack: Pack, details: Details): Owned {
  const entries = (source: Source) => project.entriesOf(source).flatMap(({node}) => (isNamedFlow(node) && !project.heard.has(node) && !isBuiltIn(node, pack) ? [node] : []));
  return new Map(
    project.sources.flatMap((source) =>
      entries(source).map((node): [Node, Own] => {
        const key = flowKey(source.name, node.name);
        const detail = details[key];
        const holes = holesOf(node, detail?.settings);
        const title = detail?.title ?? wordsOf(methodOf(node.name));
        const about = detail?.about ?? (needsWords(holes.map(([, hole]) => hole)) || "One of your components");
        const topic = detail?.topic ?? "own";
        const name = isMethod(node.name) ? `self:${methodOf(node.name)}` : node.name;
        const given = holes.flatMap(([own, {title: words, kind, unit, about: use, from}]): Fact[] => (from !== undefined ? originFacts(own, {title: words, kind, from}, pack) : [{title: words, note: use ?? "Set by whoever uses this component", code: own, kind, unit, topic: "own", group: "Given to this component"}]));
        const code = `${name}(${holes.map(([own]) => `$${own}`).join(", ")})`;
        const gives = detail?.gives;
        return [
          node,
          {
            key,
            holes,
            call: detail === undefined ? undefined : {title, labels: holes.map(([, hole]) => hole.title), holes: holes.map(([, hole]) => hole), topic},
            moment: {about, topic, facts: given, answer: gives, isOwn: true},
            fact: gives === undefined ? undefined : {title, note: about, code, kind: gives.kind, unit: gives.unit, topic: "own", group: "Your components", holes: Object.fromEntries(holes.map(([own, hole]) => [own, {...hole, start: hole.start ?? "nil"}]))},
            piece: {title, note: about, code: `${name}(${startsOf(holes)})`, icon: "piece", topic, holes: holes.map(([, hole]) => hole)},
          },
        ];
      }),
    ),
  );
}

export const calledFrom = ({name = ""}: Node, holes: [string, Hole][]) => `${name}(${startsOf(holes)})`;
