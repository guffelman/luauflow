import type {Call, Pack} from "../plugin";
import {BLOCK_GROUPS} from "./blocks";
import {COMPONENT_GROUPS} from "./components";
import {EXAMPLES} from "./examples";
import {WORDS} from "../game/words";

const triggered = (title: string) => ({title, kind: "triggered" as const});
const looping = (title: string) => ({title, kind: "looping" as const});
const own: Record<string, Call> = Object.fromEntries(COMPONENT_GROUPS.flatMap(({items}) => items).map(({name, title, settings}) => [name.split(":")[1]!, {title, labels: settings.split(", ")}]));

export const KIT: Pack = {
  ...WORDS,
  title: "stagekit",
  starts: {
    create: triggered("When it appears"),
    execute: looping("Every frame"),
    draw: looping("Every time it is drawn"),
    enter: triggered("When Link arrives"),
    tick: looping("Every frame"),
    leave: triggered("When Link leaves"),
    itemFound: triggered("When Link finds an item"),
    missionMoved: triggered("When a mission moves on"),
    given: triggered("When Link gives it something"),
    pressed: triggered("When a menu button is pressed"),
    settingChanged: triggered("When a setting changes"),
    use: triggered("When the item is used"),
    begin: triggered("When the mod starts"),
    finish: triggered("When the mod ends"),
  },
  opens: [],
  works: {
    "self:after": {title: "After … seconds", words: "later", kind: "scheduled"},
    "self:every": {title: "Every … seconds", words: "each time", kind: "scheduled", again: true},
    "self:start": {title: "One after the other", words: "in order", kind: "scheduled"},
  },
  calls: {
    ...own,
    wait: {title: "Wait", labels: ["seconds"]},
    emit: {title: "Tell other objects", labels: ["event"]},
    stop: {title: "Stop a timer", labels: ["timer"]},
    playSound: {title: "Play a sound", labels: ["sound", "place"]},
    playScene: {title: "Play a cutscene", labels: ["number"]},
    openMenu: {title: "Open the menu", labels: []},
    setFires: {title: "Dim the lights", labels: ["share", "seconds"]},
    hasItem: {title: "Link has an item", labels: ["item"]},
    giveItem: {title: "Give an item", labels: ["item"]},
    takeItem: {title: "Take an item", labels: ["item"]},
    startMission: {title: "Start a mission", labels: ["mission"]},
    finishStep: {title: "Finish a step", labels: ["mission"]},
    setting: {title: "Setting of the menu", labels: ["setting"]},
    showBall: {title: "Show a ball", labels: ["center", "radius", "color"]},
    showLine: {title: "Show a line", labels: ["from", "to", "color"]},
    set_hearts: {title: "Set his hearts", labels: ["quarters"]},
    set_rupees: {title: "Set his rupees", labels: ["rupees"]},
    spawn: {title: "Make an actor", labels: ["name", "x", "y", "z"]},
    setSwitch: {title: "Turn a switch", labels: ["number", "room", "on"]},
  },
  blocks: BLOCK_GROUPS,
  components: COMPONENT_GROUPS,
  examples: EXAMPLES,
  facts: [],
  moments: {},
  choices: {},
};
