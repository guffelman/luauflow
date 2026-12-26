import {COLORS, type IconName} from "../controls/Icon";
import {summaryOf} from "./layout";
import {stepLook, wordsOf} from "./looks";
import {type Block, callOf, codeOf, isNamedFlow, type Node, workOf} from "./node";
import type {Pack} from "./pack";
import type {Project, Source, Target, Trigger} from "./project";

export interface Line {
  key: string;
  depth: number;
  icon: IconName;
  color: string;
  title: string;
  text: string;
  target?: Target;
  open?: boolean;
  jump?: Trigger;
}

const firstLine = (text: string) => text.split("\n")[0]!;

export function linesOf({source, node}: Target, path: string, depth: number, project: Project, pack: Pack, turned: ReadonlySet<string>): Line[] {
  const inBlock = (block: Block, level: number): Line[] => block.steps.filter(({kind}) => kind !== "note").flatMap((step) => ofStep(step, level));

  const branches = (step: Node, level: number) =>
    step.blocks.flatMap((block, at) => {
      if (at === 0) return inBlock(block, level + 1);
      const check = step.parts[at];
      const look = {icon: "filter" as const, color: COLORS.area};
      const head = {...look, key: `${path} ${step.code[0]} ${at}`, depth: level, title: check === undefined ? "Otherwise" : "Or if", text: check === undefined ? "" : codeOf(source.text, check)};
      return [head, ...inBlock(block, level + 1)];
    });

  function ofStep(step: Node, level: number): Line[] {
    const key = `${path} ${step.code[0]}`;
    const work = workOf(step);
    const target = project.insideOf(source, step);
    const open = target === undefined ? undefined : turned.has(key);
    const {title, icon, color} = stepLook(step, pack, project.ownTitle(source, step), project.heardBy(step));
    const line: Line = {key, depth: level, icon, color, title, text: firstLine(summaryOf(step, source.text)), target, open};
    const inside = open === true ? linesOf(target!, key, level + 1, project, pack, turned) : [];
    const below = isNamedFlow(step) ? [] : step.kind === "if" ? branches(step, level) : (work ?? step).blocks.flatMap((block) => inBlock(block, level + 1));
    return [line, ...inside, ...below];
  }
  return inBlock(node.blocks[0]!, depth);
}

const FEW = 4;

export function sharedLines(trigger: Trigger, side: "from" | "to", project: Project, turned: ReadonlySet<string>): Line[] {
  const other = side === "from" ? "to" : "from";
  const own = project.links().filter((link) => link[side] === trigger);
  return [...Map.groupBy(own, ({shared}) => shared)].flatMap(([{name, source}, links]) => {
    const key = `${trigger.key} ${side} ${source.name} ${name}`;
    const open = turned.has(key) !== links.length <= FEW;
    const title = side === "from" ? `Passes ${name} to` : `Gets ${name} from`;
    const head: Line = {key, depth: 0, icon: "path", color: COLORS.path, title, text: "", open};
    const ends = links.map((link): Line => ({key: `${key} ${link[other].key}`, depth: 1, icon: "play", color: COLORS.chest, title: link[other].heard.title, text: link[other].target.source.name, jump: link[other]}));
    return open ? [head, ...ends] : [head];
  });
}

export function doesOf({target, owner}: {target: Target; owner?: Target}, project: Project, pack: Pack): string {
  const named = owner?.node ?? target.node;
  if (owner !== undefined || !named.name?.includes(":")) return project.nameOf(owner ?? target);
  const calls = target.node.blocks[0]!.steps.flatMap((step) => {
    const call = callOf(step);
    return call === undefined ? [] : [stepLook(call, pack, project.ownTitle(target.source, call)).title];
  });
  return calls.length === 0 ? project.nameOf(target) : calls.join(", ");
}

export const fileTitle = ({name}: Source) => wordsOf(name.replace(/(\/init)?\.luau?$/, "").split("/").at(-1)!);

export const isTestFile = ({name}: Source) => /(^|\/)test/.test(name);
