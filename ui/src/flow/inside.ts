import {componentOf, nameIn} from "./components";
import {detailOf, type Details, flowKey, withDetail} from "./details";
import {allOf, hasFunction} from "./edit";
import {nameFor} from "./guide";
import {KEYWORDS, withTabs} from "./luau";
import {type Block, codeOf, everyNode, isMethod, isNamedFlow, type Node, settingsOf} from "./node";
import type {Component, Pack, Piece} from "./pack";
import {KNOWN} from "./problems";
import type {Project, Source, Target} from "./project";

export function clashOf({text, body}: Source, components: Component[]): Component | undefined {
  return allOf(components).find((one) => {
    const node = body.steps.find(({name}) => name === nameIn(text, one));
    if (node === undefined) return false;
    return one.holes === undefined || one.says !== undefined ? settingsOf(node).join(", ") !== one.settings : componentOf(text, node).code !== withTabs(one.code).trim();
  });
}

const alone = (step: Node): Block => ({role: "", steps: [step], inside: step.code, begin: 0, end: null, indent: ""});

export const parentsOf = (source: Source, step: Node) => {
  let found: Node[] = [];
  everyNode(source.body, (node, parents) => {
    if (node === step) found = parents;
  });
  return found;
};

export function around(source: Source, at: number): Node[] {
  const found: Node[] = [];
  everyNode(source.body, (node) => {
    if (node.code[0] < at && at < node.code[1]) found.push(node);
  });
  return found;
}

export const canAsk = (parents: Node[]) => parents.some((node) => isNamedFlow(node) && isMethod(node.name));

export function fitted({code, holes = []}: Piece, parents: Node[], project: Project, pack: Pack): {code: string; problem: string} {
  const missing = holes.find(({from}) => from !== undefined && nameFor(from, parents, project, pack) === undefined);
  if (missing !== undefined) {
    const moment = pack.moments[missing.from!.moment]?.title;
    return {code, problem: moment === undefined ? "This component belongs to another kind of project" : `This component only works in "${moment}"`};
  }
  if (holes.every(({from}) => from === undefined)) return {code, problem: ""};
  const given = holes.map(({from, start = "nil"}) => (from === undefined ? start : nameFor(from, parents, project, pack)));
  return {code: `${code.slice(0, code.indexOf("("))}(${given.join(", ")})`, problem: ""};
}

export function isWritten(step: Node, lifts: {code: string}[], text: string) {
  let isSet = false;
  everyNode(alone(step), (node) => {
    isSet ||= (node.role === "set" || node.role === "change") && lifts.some(({code}) => code === codeOf(text, node));
  });
  return isSet;
}

export function freeSetting(node: Node, source: Source, wanted: string, taken: string[] = []) {
  const used = new Set([...KNOWN, ...KEYWORDS, ...taken, ...settingsOf(node)]);
  everyNode(alone(node), ({name = ""}) => used.add(/^\w*/.exec(name)![0]));
  let name = wanted;
  while (used.has(name) || hasFunction(source.text, name)) name = `${name}Value`;
  return name;
}

export const withSavedDetails = (details: Details, {name, text}: Source, saved: Component) => [saved, ...(saved.uses ?? []).filter(({holes}) => holes !== undefined)].reduce((all, one) => withDetail(all, flowKey(name, nameIn(text, one)), detailOf(one)), details);

export function asks(block: Block, {node}: Target, project: Project) {
  let does = false;
  const source = project.sources.find(({body}) => body.steps.includes(node));
  if (source === undefined) return false;
  everyNode(block, (call) => {
    does ||= call.kind === "call" && project.resolve(source, call)?.node === node;
  });
  return does;
}
