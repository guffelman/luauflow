import type {Example, Pack} from "./flow/pack";
import type {Source} from "./flow/project";

export {COLORS, type IconName} from "./controls/Icon";
export {codeOf, methodOf, type Node} from "./flow/node";
export {wordsOf} from "./flow/looks";
export {amount, callsOf, component, filled, joined, part, words} from "./flow/pack";
export type {Call, Choice, Component, Example, Fact, FlowKind, Group, Hole, KindLook, Measure, Moment, Pack, Piece, Subject, Topic, Kind, Unit, Work} from "./flow/pack";
export {chance} from "./packs/language";
export type {Heard, Lookup, Source} from "./flow/project";

export const VERSION = 1;

export interface About {
  id: string;
  name: string;
  author: string;
  description: string;
  version: string;
}

export interface NewFile {
  name: string;
  text: string;
}

export interface Starter {
  title: string;
  note: string;
  example?: Example;
}

export interface Field {
  key: Exclude<keyof About, "id">;
  title: string;
  hint: string;
}

export interface AboutFile {
  note: (about: About) => string;
  read: (text: string) => About;
  write: (text: string, about: About) => string;
}

export interface ProjectKind {
  title: string;
  thing: string;
  fields: Field[];
  entry: string;
  starters: Starter[];
  pack: Pack;
  files: (about: About, starter: Starter) => NewFile[];
  about?: AboutFile;
  folderOf?: (about: About) => string;
}

export interface Plugin {
  packFor: (files: Source[], hasAbout: boolean) => Pack | undefined;
  project?: ProjectKind;
}
