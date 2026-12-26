import {KEYWORDS} from "./luau";
import type {Block} from "./node";

export const EMPTY_BLOCK: Block = {role: "body", steps: [], inside: [0, 0], begin: 0, end: null, indent: ""};

const wordsIn = (title: string) => title.normalize("NFKD").match(/[A-Za-z0-9]+/g) ?? [];
const safeStart = (name: string, prefix: string) => (/^\d/.test(name) ? `${prefix}${name}` : name);

export const idOf = (title: string) => safeStart(wordsIn(title).join("_").toLowerCase(), "project_").slice(0, 60);
export const fileNameOf = (title: string) => safeStart(wordsIn(title).join("_").toLowerCase(), "file_");

export function flowNameOf(title: string) {
  const [first = "", ...others] = wordsIn(title);
  return safeStart(first.charAt(0).toLowerCase() + first.slice(1) + others.map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(""), "flow");
}

export const emptyFile = (name: string) => `local ${name} = {}\n\nreturn ${name}\n`;

export function nameProblem(name: string, isTaken: boolean) {
  if (name === "") return "Use letters or digits";
  if (KEYWORDS.has(name)) return `Luau uses "${name}" itself, add a word`;
  return isTaken ? "There is one already" : "";
}
