import {blockWords, guideRows, matchedStart, momentOf, type GuideRow, scopeAt} from "./guide";
import type {FlowEntry} from "./looks";
import {type Block, isMethod, isNamedFlow, methodOf, type Node, workOf} from "./node";
import type {Pack, Topic} from "./pack";
import type {Project, Source} from "./project";

export interface Occasion extends FlowEntry {
  about: string;
  topic: Topic;
  words: string;
  step?: Node;
  rows: GuideRow[];
  isAction: boolean;
}

export const isBuiltIn = ({name = ""}: Node, pack: Pack) => pack.components.some(({items}) => items.some((one) => one.topic !== undefined && one.name === name));

const statementIn = (parents: Node[]) => parents.findLast(({lines}) => lines !== undefined);

function buttonChecks(node: Node, source: Source, project: Project, pack: Pack) {
  return node.blocks[0]!.steps.flatMap((step) => {
    if (step.kind !== "if" || step.parts.length !== 1 || step.blocks.length !== 1) return [];
    const scope = scopeAt(source, [node], step.code[0], project, pack);
    const start = matchedStart(step.parts[0]!, scope);
    return start === undefined ? [] : [{step, start, scope}];
  });
}

export function occasionsOf(source: Source, entries: FlowEntry[], project: Project, pack: Pack, all = false): Occasion[] {
  const handlers = new Set(entries.flatMap(({node}) => (node !== undefined && !isNamedFlow(node) ? [node] : [])));
  const wordsOf = (block: Block, parents: Node[]) => blockWords(block, parents, scopeAt(source, parents, block.begin, project, pack));

  return entries.flatMap((entry): Occasion[] => {
    const {node, parents, block} = entry;
    if (node === undefined) {
      const {whole} = pack;
      if (whole === undefined) return all ? [{...entry, about: entry.note, topic: "logic", words: wordsOf(block, parents), rows: [], isAction: false}] : [];
      const rest = {...block, steps: block.steps.filter((step) => !isNamedFlow(step))};
      return [{...entry, title: whole.title!, block: rest, about: whole.about, topic: whole.topic, words: wordsOf(rest, parents), rows: [], isAction: false}];
    }
    const [first] = project.heard.get(node) ?? [];
    const above = [...parents, node];
    if (first?.isMod === true) {
      const moment = momentOf(pack, first);
      const checks = methodOf(node.name!) === "tick" ? buttonChecks(node, source, project, pack) : [];
      const own = new Set<Node>(checks.map(({step}) => step));
      const steps = block.steps.filter((step) => !own.has(step) && !project.listens(step) && !(handlers.has(workOf(step)!) && step.kind === "call"));
      const rest = {...block, steps};
      const whole = steps.length === 0 && !all && pack.keepsEmpty !== true ? [] : [{...entry, title: moment?.title ?? entry.title, block: rest, about: moment?.about ?? entry.note, topic: moment?.topic ?? "own", words: wordsOf(rest, above), rows: [], isAction: false}];
      const pressed = checks.map(({step, start, scope}, at): Occasion => {
        const inside = [...above, step];
        return {
          ...entry,
          key: `${entry.key} check ${at}`,
          title: start.title,
          block: step.blocks[0]!,
          parents: above,
          node: step,
          step,
          about: start.fact.note,
          topic: start.fact.topic,
          words: wordsOf(step.blocks[0]!, inside),
          rows: guideRows(step, scope).filter(({type}) => type !== "checks" && type !== "joint").slice(1),
          isAction: false,
        };
      });
      return [...pressed, ...whole];
    }
    if (isNamedFlow(node) && first === undefined) {
      if (isBuiltIn(node, pack)) return [];
      if (entry.kind !== "called" && !isMethod(node.name)) return [];
      const own = pack.own?.get(node)?.moment;
      return [{...entry, about: entry.kind === "called" ? (own?.about ?? "Runs when one of your steps asks for it") : entry.note, topic: own?.topic ?? "own", words: wordsOf(block, above), rows: [], isAction: entry.kind === "called"}];
    }
    const isInside = parents.some((parent) => handlers.has(parent) || (isNamedFlow(parent) && project.heard.get(parent) === undefined && first === undefined));
    const step = statementIn(parents);
    if (isInside || step === undefined || (first === undefined && entry.kind !== "scheduled")) return [];
    const call = parents.findLast(({kind}) => kind === "call");
    const moment = first === undefined ? undefined : (momentOf(pack, first) ?? momentOf(pack, {words: "", raw: call?.name ?? ""}));
    const rows = call === undefined || entry.kind !== "scheduled" ? [] : guideRows({...call, kind: "call"}, scopeAt(source, parents, step.code[0], project, pack));
    return [{...entry, about: moment?.about ?? "Runs each time this happens", topic: moment?.topic ?? "logic", words: wordsOf(block, above), step, rows, isAction: false}];
  });
}
