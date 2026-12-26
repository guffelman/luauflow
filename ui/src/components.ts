import {type Details, flowKey} from "./details";
import {needFor, ownerOf, pathOf, withNeeds} from "./edit";
import {wordsOf} from "./looks";
import {withTabs} from "./luau";
import {isBuiltIn} from "./moments";
import {type Answer, codeOf, everyNode, isMethod, isNamedFlow, methodOf, type Node, settingsOf} from "./node";
import {holesOf, needsWords} from "./own";
import type {Component, Pack} from "./pack";
import type {Project, Source} from "./project";

const REQUIRED = /^local (\w+) = require\("([^"]+)"\)/gm;
const EMPTY = "local Script = {}\n\nreturn Script\n";
const SCRIPT = "Script";
export const COMPONENT_FILE = "component";

export function componentOf(text: string, node: Node): Component {
  const name = node.name!;
  const code = withTabs(codeOf(text, node)).replace(/^function \w+:/, `function ${SCRIPT}:`);
  const settings = settingsOf(node).join(", ");
  const short = methodOf(name);
  const needs = [...text.matchAll(REQUIRED)].filter(([, local]) => new RegExp(`\\b${local}\\b`).test(code)).map(([, local, path]) => needFor(path!, local!));
  return {
    name: isMethod(name) ? `${SCRIPT}:${short}` : short,
    title: wordsOf(short),
    note: node.note ?? (settings === "" ? "No settings" : `Settings: ${settings}`),
    settings,
    call: `${isMethod(name) ? "self:" : ""}${short}(${settingsOf(node).map(() => "nil").join(", ")})`,
    code,
    needs,
  };
}

export function componentIn({text, problem, body}: Answer): {component?: Component; problem: string} {
  if (problem !== "") return {problem};
  const found = body.steps.findLast(({kind}) => kind === "function" || kind === "local function");
  return found === undefined ? {problem: "Write one function. Its name and settings become the block"} : {component: componentOf(text, found), problem: ""};
}

function detailed(source: Source, node: Node, details: Details): Component {
  const plain = componentOf(source.text, node);
  const detail = details[flowKey(source.name, node.name)];
  const holes = holesOf(node, detail?.settings);
  return {
    ...plain,
    title: detail?.title ?? plain.title,
    note: detail?.about ?? needsWords(holes.map(([, hole]) => hole)),
    about: detail?.about,
    topic: detail?.topic,
    holes: Object.fromEntries(holes),
    gives: detail?.gives,
    call: plain.call.replace(/\(.*\)$/, () => `(${holes.map(([, {start}]) => start ?? "nil").join(", ")})`),
  };
}

function namesUsed(node: Node) {
  const used = new Set<string>();
  const bound = new Set(settingsOf(node));
  everyNode(node.blocks[0]!, ({kind, name = "", role, parts}) => {
    if (kind === "binding") bound.add(name);
    if (kind === "call") used.add(/^\w+/.exec(name)?.[0] ?? "").add(name);
    if (kind === "name" && role !== "key") used.add(name);
    if (kind === "field" && parts[0]?.name === "self") used.add(`self:${name}`);
  });
  return new Set([...used].filter((name) => !bound.has(name)));
}

const callName = (name: string) => (isMethod(name) ? `self:${methodOf(name)}` : name);

export function savedFrom(source: Source, node: Node, parents: Node[], project: Project, details: Details, pack?: Pack): {component?: Component; problem: string} {
  const top = source.body.steps;
  const functions = top.filter(isNamedFlow);
  const outside = top.filter(({kind, parts}) => (kind === "local" || kind === "constant") && parts.find(({role}) => role === "to")?.name !== "require");
  const values = new Set([...outside, ...parents.flatMap(({blocks}) => blocks.flatMap(({steps}) => steps))].flatMap(({parts}) => parts.filter(({kind}) => kind === "binding").map(({name}) => name!)));
  const files = project.sources.map(({name}) => name.replace(/(\/init)?\.luau?$/, ""));
  const found: Node[] = [];
  const seen = new Set<Node>();
  let problem = "";

  const visit = (one: Node) => {
    if (seen.has(one)) return;
    seen.add(one);
    const used = namesUsed(one);
    const value = [...used].find((name) => values.has(name));
    if (value !== undefined) problem = `It uses "${wordsOf(value)}", which lives outside it. Add it as something the component needs`;
    const file = componentOf(source.text, one).needs!.map(pathOf).find((path) => files.some((name) => `/${name}`.endsWith(`/${path.replaceAll(".", "/")}`)));
    if (file !== undefined) problem = `It uses another file of this ${pack?.thing ?? "project"} (${file}), so it only works here`;
    functions.filter((other) => used.has(callName(other.name))).forEach(visit);
    found.push(one);
  };
  visit(node);
  if (problem !== "") return {problem};
  const [own, ...uses] = found.reverse();
  const isPack = (one: Node) => pack !== undefined && isBuiltIn(one, pack);
  return {component: {...detailed(source, own!, details), uses: uses.map((one) => (isPack(one) ? componentOf(source.text, one) : detailed(source, one, details)))}, problem: ""};
}

export const componentText = (component: Component) => withNeeds(EMPTY, [], [component]);

const compared = ({code, holes, title, note, topic, gives, uses = []}: Component) => JSON.stringify([withTabs(code).trim(), holes, title, note, topic, gives, uses.map((one) => withTabs(one.code).trim())]);

export const isSameCode = (one: Component, other: Component) => compared(one) === compared(other);

export const nameIn = (text: string, {name}: Component) => (isMethod(name) ? `${ownerOf(text) ?? SCRIPT}:${methodOf(name)}` : name);
