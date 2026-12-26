import type {Hole, Kind, Unit} from "../plugin";

const hole = (kind: Kind, title: string, start: string, unit?: Unit): Hole => ({kind, title, start, unit});

export const hearts = (title: string, start: string) => hole("number", title, start, "hearts");
export const wholeHearts = (title: string, start: string) => hole("number", title, start, "whole hearts");
export const BUTTON = hole("button", "Button", '"Z"');
export const ARRIVAL = hole("arrival", "Place", '{ stage = "F_SP104", room = 1, point = 3 }');
export const PLACE = hole("place", "Place", '"F_SP103"');
export const SPOT = hole("spot", "Where", "{ x = 0, y = 0, z = 0 }");
export const ITEM = hole("item", "Item", "4");
export const OWN_ITEM = hole("ownItem", "Item of the mod", '"item"');
export const MISSION = hole("mission", "Mission", '"mission"');
export const CREATURE = hole("creature", "Creature", '"Ni"');
export const SOUND = hole("sound", "Sound", "13");
export const STORY = hole("story", "Story event", "1282");
