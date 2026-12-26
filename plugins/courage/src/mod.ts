import {AUGMENT} from "./game";
import {bounty, greet, halved, healer} from "./game/examples";
import type {About, ProjectKind, Starter} from "./plugin";

const OLDEST_GAME = "0.3.0";
const TOAST_GAME = "0.4.0";
const ENTRY = "src/main.luau";
const FLOWS = ["init()", "tick(delta)", "shutdown()"];
const HELLO: Starter = {title: "Say hello in every place", note: "Shows a message when a place loads", example: greet};

function mainText(id: string, {example}: Starter) {
  const flows = FLOWS.filter((flow) => example?.flows?.[flow] === undefined).map((flow) => `function M:${flow}\nend\n\n`);
  return `local M = mod("${id}")\n\n${flows.join("")}return M\n`;
}

export const MOD: ProjectKind = {
  title: "Courage Reborn mod",
  thing: "mod",
  fields: [
    {key: "name", title: "Name", hint: "Heart shop"},
    {key: "author", title: "Made by", hint: "Your name"},
    {key: "description", title: "What it does", hint: "Shown in the mod menu of the game"},
    {key: "version", title: "Version", hint: "0.1.0"},
  ],
  entry: ENTRY,
  starters: [
    {title: "Nothing yet", note: "An empty mod, you pick what happens"},
    HELLO,
    {title: "Heal with a button", note: "Press Z, pay 10 rupees, get a heart", example: healer},
    {title: "Rupees for every enemy", note: "Ten for each one that dies", example: bounty},
    {title: "Half the damage", note: "Link loses half as many hearts", example: halved},
  ],
  pack: AUGMENT,
  files: ({id, name, version, author, description}, starter) => {
    const hostVersion = starter === HELLO ? TOAST_GAME : OLDEST_GAME;
    const about = {id, name, type: "luau", entry: ENTRY, version, hostVersion, engineVersion: "1.0.0", author, description};
    return [
      {name: "mod.json", text: `${JSON.stringify(about, null, 2)}\n`},
      {name: ENTRY, text: mainText(id, starter)},
    ];
  },
  about: {
    note: ({id}) => `The game knows it as ${id}. That name stays, because saved games use it.`,
    read: (text): About => {
      const {desc, id = "", name = "", author = "", version = "0.1.0", description = ""} = JSON.parse(text);
      return {id, name, author, version, description: desc ?? description};
    },
    write: (text, {name, author, version, description}) => {
      const {desc, ...found} = JSON.parse(text);
      return `${JSON.stringify({...found, name, author, version, description}, null, 2)}\n`;
    },
  },
  folderOf: ({id}) => `${id}/`,
};
