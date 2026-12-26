export type Span = [number, number];

export interface Room {
  at: number;
  before: string;
  after: string;
}

export interface Node {
  role: string;
  kind: string;
  name?: string;
  nameSpan?: Span;
  note?: string;
  code: Span;
  lines?: Span;
  fixed?: boolean;
  room?: Room;
  parts: Node[];
  blocks: Block[];
}

export interface Block {
  role: string;
  steps: Node[];
  inside: Span;
  begin: number;
  end: number | null;
  indent: string;
}

export interface Answer {
  text: string;
  problem: string;
  body: Block;
}

export interface Slot {
  at: number;
  indent: string;
}

export const FUNCTIONS = new Set(["function", "local function", "type function"]);
export const isNamedFlow = (node?: Node): node is Node & {name: string} => node !== undefined && FUNCTIONS.has(node.kind) && node.name !== undefined;
export const ENDS = new Set(["return", "break", "continue"]);

export const methodOf = (name: string) => name.slice(Math.max(name.lastIndexOf("."), name.lastIndexOf(":")) + 1);
export const isMethod = (name: string) => name.includes(":");
export const codeOf = (text: string, {code}: Node) => text.slice(...code);
export const settingsOf = ({parts}: Node) => parts.filter(({role}) => role === "setting").map(({name = ""}) => name);

export function everyNode(block: Block, visit: (node: Node, parents: Node[]) => void, parents: Node[] = []) {
  const see = (node: Node, above: Node[]) => {
    visit(node, above);
    node.parts.forEach((part) => see(part, [...above, node]));
    node.blocks.forEach((inner) => everyNode(inner, visit, [...above, node]));
  };
  block.steps.forEach((step) => see(step, parents));
}

export function workOf(step: Node): Node | undefined {
  const call = step.kind === "call" ? step : step.parts.find(({role, kind}) => role === "to" && kind === "call");
  return call?.parts.find(({role, kind}) => role === "argument" && kind === "function");
}

const isPlainValue = (value: Node): boolean => {
  if (value.kind === "function") return false;
  if (value.kind === "call") return value.parts.filter(({role}) => role === "argument").every(({kind}) => kind === "text" || kind === "table");
  return value.parts.every(isPlainValue);
};

export const isSetup = ({kind, parts}: Node) => kind === "note" || kind === "type" || ((kind === "local" || kind === "constant") && parts.filter(({role}) => role === "to").every(isPlainValue));

export const callOf = (step: Node) => (step.kind === "call" ? step : step.parts.find(({role, kind}) => role === "to" && kind === "call"));
