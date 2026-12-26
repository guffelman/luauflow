import {codeOf, everyNode, type Node, type Span} from "./node";
import type {Kind} from "./pack";
import type {Source} from "./project";

export interface Aim {
  kind: Kind;
  span: Span;
  flow: string;
}

export interface Pointed {
  aim: Aim;
  code: string | null;
}

export interface World {
  kinds: Partial<Record<Kind, string>>;
  pointed: Pointed | null;
  onPoint: (aim: Aim) => void;
  onTaken: () => void;
}

export function nodeAt({body, text}: Source, [first, last]: Span): Node | undefined {
  let found: Node | undefined;
  everyNode(body, (node) => {
    if (node.code[0] === first && node.code[1] === last && codeOf(text, node) !== "") found ??= node;
  });
  return found;
}
