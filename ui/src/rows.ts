import {argumentLabels} from "./looks";
import {FUNCTIONS, type Node, type Room, workOf} from "./node";
import type {Pack} from "./pack";

export interface Row {
  key: string;
  label: string;
  depth: number;
  node?: Node;
  siblings?: Node[];
  named?: Node;
  sign?: Node;
  room?: Room;
  added?: string;
  open?: boolean;
  opens: boolean;
}

const LISTED = new Set(["argument", "item", "entry", "setting", "with", "field"]);
const SIGNED: Record<string, string> = {binary: "sign", unary: "sign", field: "field"};
const ADDED: Record<string, [string, string]> = {
  call: ["Add a setting", "nil"],
  table: ["Add an item", "nil"],
  "type table": ["Add a field", "name: string"],
  function: ["Add a setting", "value"],
  "local function": ["Add a setting", "value"],
  "type function": ["Add a setting", "value"],
  return: ["Add an answer", "nil"],
};

export function rowsOf(step: Node, turned: ReadonlySet<string>, pack: Pack, resolve: (call: Node) => Node | undefined): Row[] {
  const rows: Row[] = [];
  const work = workOf(step);

  const add = (node: Node, label: string, depth: number, path: string, siblings: Node[], named?: Node) => {
    const canOpen = node.parts.length > 0 && node.kind !== "function";
    const open = canOpen && turned.has(path);
    rows.push({key: path, label, depth, node, named, open, opens: canOpen, siblings: LISTED.has(node.role) ? siblings : undefined});
    named?.parts.forEach((part, at) => add(part, "type", depth + 1, `${path}t${at}`, named.parts));
    if (node.kind === "binding" || node.role === "generic") node.parts.forEach((part, at) => add(part, part.role, depth + 1, `${path}.${at}`, node.parts));
    else if (open) addInside(node, depth + 1, path);
  };

  const addInside = (node: Node, depth: number, path: string) => {
    const labels = node.kind === "call" ? argumentLabels(node, pack, resolve(node)) : new Map<Node, string>();
    if (node.kind === "entry" || node.kind === "type field") {
      const [key, value] = node.parts;
      add(value!, "", depth, `${path}.1`, node.parts, key);
      return;
    }
    node.parts.forEach((part, at) => {
      if (at === 1 && SIGNED[node.kind] === "sign") addSign(node, depth, path);
      add(part, labels.get(part) || part.role, depth, `${path}.${at}`, node.parts);
    });
    if (SIGNED[node.kind] !== undefined && node.parts.length === 1) addSign(node, depth, path);
    addRoom(node, depth, path);
  };

  const addSign = (node: Node, depth: number, path: string) => rows.push({key: `${path}s`, label: SIGNED[node.kind]!, depth, sign: node, opens: false});
  const addRoom = (node: Node, depth: number, path: string) => {
    const words = ADDED[node.kind];
    if (node.room !== undefined && words !== undefined) rows.push({key: `${path}+`, label: words[0], added: words[1], depth, room: node.room, opens: false});
  };

  const names = step.parts.filter(({role}) => role === "name" || role === "set");
  const values = step.parts.filter(({role}) => role === "to");
  if (step.kind === "local" || step.kind === "constant" || step.kind === "set") {
    names.forEach((name, at) => {
      const value = values[at];
      if (value === undefined) add(name, "", 0, `n${at}`, names);
      else if (step.kind === "set") {
        add(name, "set", 0, `n${at}`, names);
        add(value, "to", 0, `v${at}`, values);
      } else add(value, "", 0, `v${at}`, values, name);
    });
    values.slice(names.length).forEach((value, at) => add(value, "to", 0, `x${at}`, values));
    return rows;
  }
  const isOpen = turned.has("");
  const labels = step.kind === "call" ? argumentLabels(step, pack, resolve(step)) : new Map<Node, string>();
  if (step.kind === "change" && isOpen) addSign(step, 0, "");
  step.parts.forEach((part, at) => {
    if (part === work || (part.role === "function" && !isOpen)) return;
    add(part, labels.get(part) || part.role, 0, `${at}`, step.parts);
  });
  if (FUNCTIONS.has(step.kind) || step.kind === "return" || isOpen) addRoom(step, 0, "");
  return rows;
}
