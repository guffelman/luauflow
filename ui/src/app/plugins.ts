import {withExample} from "../flow/edit";
import {EMPTY_BLOCK} from "../flow/names";
import {joined, type Pack} from "../flow/pack";
import type {Source} from "../flow/project";
import {LUAU} from "../packs/language";
import {NEW_PROGRAM, PROGRAM} from "../packs/program";
import {type About, type NewFile, type Plugin, type ProjectKind, type Starter, VERSION} from "../plugin";

export interface PluginFile {
  id: string;
  title: string;
  about: string;
  version: number;
  folder: string;
  script: string;
}

export interface Loaded extends Omit<PluginFile, "script"> {
  plugin?: Plugin;
  problem: string;
}

export interface Chosen {
  pack: Pack;
  id: string;
  kind: ProjectKind;
}

const OFF = "luauflow.plugins.off";
const PLAIN: Chosen = {pack: PROGRAM, id: "", kind: NEW_PROGRAM};
const whole = new WeakMap<Pack, Pack>();
const ready = new WeakMap<PluginFile, Loaded>();

export function packOf(words: Pack): Pack {
  if (words === PROGRAM) return PROGRAM;
  const known = whole.get(words) ?? joined(LUAU, words);
  whole.set(words, known);
  return known;
}

function started(script: string): Plugin {
  const found: Plugin[] = [];
  new Function("luauflow", script)({add: (plugin: Plugin) => found.push(plugin)});
  const [plugin] = found;
  if (plugin === undefined) throw new Error("It adds nothing");
  return plugin;
}

function load({script, ...file}: PluginFile): Loaded {
  if (file.version !== VERSION) return {...file, problem: `It was made for version ${file.version} of the plugin format. This is version ${VERSION}`};
  try {
    return {...file, plugin: started(script), problem: ""};
  } catch (error) {
    return {...file, problem: `It could not start. ${String(error)}`};
  }
}

export function loaded(file: PluginFile): Loaded {
  const known = ready.get(file) ?? load(file);
  ready.set(file, known);
  return known;
}

export const included = (id: string, title: string, plugin: Plugin): Loaded => ({id, title, about: "", version: VERSION, folder: "", problem: "", plugin});

export function chosenFor(plugins: Loaded[], files: Source[], hasAbout: boolean): Chosen {
  for (const {id, plugin} of plugins) {
    const words = plugin?.packFor(files, hasAbout);
    if (words !== undefined) return {pack: packOf(words), id, kind: plugin!.project ?? PLAIN.kind};
  }
  return PLAIN;
}

export function newFiles(kind: ProjectKind, about: About, starter: Starter): NewFile[] {
  const {example} = starter;
  const pack = packOf(kind.pack);
  return kind.files(about, starter).map(({name, text}) => ({name, text: example === undefined || name !== kind.entry ? text : withExample({text, body: EMPTY_BLOCK, problem: ""}, example, pack)}));
}

export const readOff = (): string[] => JSON.parse(localStorage.getItem(OFF) ?? "[]");
export const keepOff = (off: string[]) => localStorage.setItem(OFF, JSON.stringify(off));
