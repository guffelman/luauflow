import {amount, type Call, type Hole, type Pack, words} from "../plugin";
import {BLOCK_GROUPS} from "./blocks";
import {COMPONENT_GROUPS} from "./components";
import {EXAMPLES} from "./examples";
import {RECIPES} from "./recipes";
import {CREATURE, MISSION, OWN_ITEM, SOUND} from "../game/holes";
import {WORDS} from "../game/words";

const any = (title: string): Hole => ({kind: "any", title});
const triggered = (title: string) => ({title, kind: "triggered" as const});
const looping = (title: string) => ({title, kind: "looping" as const});
const own: Record<string, Call> = Object.fromEntries(COMPONENT_GROUPS.flatMap(({items}) => items).map(({name, title, settings}) => [name.replace("Script:", "self:"), {title, labels: settings.split(", ")}]));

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
    talked: triggered("When Link talks to it"),
    spokenTo: triggered("When Link speaks with it"),
    talkEnded: triggered("When the conversation ends"),
    linkNear: triggered("When Link comes near"),
    linkGone: triggered("When Link walks away"),
    used: triggered("When Link presses A next to it"),
    hit: triggered("When it is hit"),
    beaten: triggered("When it is beaten"),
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
    "self:wait": {title: "Wait", labels: ["Seconds"], names: ["seconds"], holes: [amount("Seconds", "2")], topic: "time", says: "wait $seconds seconds"},
    "self:emit": {title: "Tell other objects", labels: ["event"]},
    "self:stop": {title: "Stop a timer", labels: ["timer"]},
    "self:speak": {title: "Say something", labels: ["Words", "Who says it"], names: ["words", "who"], holes: [words("Words", "Hello!"), words("Who says it", "Name")], topic: "people", says: "say “$words”"},
    "self:ask": {title: "Link says yes", labels: ["Question", "Who asks"], names: ["question", "who"], holes: [words("Question", "Will you help me?"), words("Who asks", "Name")], topic: "people", says: "Link says yes to “$question”"},
    "self:vanish": {title: "Go away", labels: [], topic: "own", says: "it goes away"},
    "self:playSound": {title: "Play a sound", labels: ["Sound"], names: ["sound"], holes: [SOUND], topic: "screen", says: "play this sound: $sound"},
    "self:playScene": {title: "Play a cutscene", labels: ["number"]},
    "self:openMenu": {title: "Open the menu", labels: []},
    "self:setFires": {title: "Dim the lights", labels: ["share", "seconds"]},
    "self:hasItem": {title: "Link has the mod's item", labels: ["Item of the mod"], names: ["one"], holes: [OWN_ITEM], topic: "items", says: "Link has $one"},
    "self:giveItem": {title: "Give the mod's item", labels: ["Item of the mod"], names: ["one"], holes: [OWN_ITEM], topic: "items", says: "give Link $one"},
    "self:takeItem": {title: "Take the mod's item", labels: ["Item of the mod"], names: ["one"], holes: [OWN_ITEM], topic: "items", says: "take $one from Link"},
    "self:startMission": {title: "Start a mission", labels: ["Mission"], names: ["one"], holes: [MISSION], topic: "story", says: "start the mission $one"},
    "self:finishStep": {title: "Finish a step", labels: ["Mission"], names: ["one"], holes: [MISSION], topic: "story", says: "finish a step of $one"},
    "self:setting": {title: "Setting of the menu", labels: ["setting"]},
    "self:showBall": {title: "Show a ball", labels: ["center", "radius", "color"]},
    "self:showLine": {title: "Show a line", labels: ["from", "to", "color"]},
    "self:setSwitch": {title: "Turn a switch", labels: ["Object", "Number", "On"], names: ["view", "number", "on"], holes: [any("Object"), amount("Number", "1"), {kind: "yes or no", title: "On", start: "true"}], topic: "places", says: "turn switch $number of this room to $on"},
    "self:waitUntilBeaten": {title: "Wait until they are beaten", labels: ["Creature"], names: ["name"], holes: [CREATURE], topic: "enemies", says: "wait until every $name is beaten"},
    set_hearts: {title: "Set his hearts", labels: ["quarters"]},
    set_rupees: {title: "Set his rupees", labels: ["rupees"]},
    spawn: {title: "Make an actor", labels: ["name", "x", "y", "z"]},
    setSwitch: {title: "Turn a switch", labels: ["number", "room", "on"]},
  },
  blocks: BLOCK_GROUPS,
  components: COMPONENT_GROUPS,
  examples: [...RECIPES, ...EXAMPLES],
  facts: [],
  moments: {},
  choices: {},
};
