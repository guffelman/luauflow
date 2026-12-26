import type {Component, Fact, Hole, Kind, Moment, Topic, Unit} from "../plugin";
import {enemyNear, hasItem, held, hourNow, isNight, isWolf, kept, pay, pressed} from "./components";
import {PLAYER, SAVE, WORLD} from "./modules";
import {STORY} from "./holes";

const fact = (topic: Topic, kind: Kind, title: string, note: string, code: string, needs: string[] = [], unit?: Unit): Fact => ({topic, kind, title, note, code, needs, unit});
const changed = (one: Fact, set = `${one.code} = $value`): Fact => ({...one, set});
const asked = (component: Component, kind: Kind, asStart?: string): Fact => ({
  topic: component.topic!,
  kind,
  title: component.title,
  note: component.note,
  code: `${component.name}(${Object.keys(component.holes!).map((name) => `$${name}`).join(", ")})`,
  holes: component.holes,
  says: component.says,
  components: [component],
  asStart,
});

export const FACTS: Fact[] = [
  changed(fact("link", "number", "Link's hearts", "How many he has right now", "Player.get_hearts()", [PLAYER], "hearts"), "Player.set_hearts($value)"),
  fact("link", "number", "Link's full hearts", "How many he can have at most", "Player.get_max_hearts()", [PLAYER], "hearts"),
  changed(fact("link", "number", "Link's magic", "How much is left", "Player.get_magic()", [PLAYER]), "Player.set_magic($value)"),
  fact("link", "number", "Link's full magic", "The most he can have", "Player.get_max_magic()", [PLAYER]),
  fact("link", "yes or no", "Link can move", "Not in a menu, a talk or a scene", "World.has_control()", [WORLD]),
  changed(fact("items", "number", "Link's rupees", "How many he has right now", "Player.get_rupees()", [PLAYER]), "Player.set_rupees($value)"),
  fact("items", "number", "Room in the wallet", "The most rupees he can carry", "Player.get_max_rupees()", [PLAYER]),
  asked(pay, "yes or no"),
  asked(hasItem, "yes or no"),
  asked(isWolf, "yes or no"),
  asked(enemyNear, "yes or no"),
  asked(hourNow, "number"),
  asked(isNight, "yes or no"),
  fact("places", "place", "The place Link is in", "Such as Ordon Village", "World.current_stage()", [WORLD]),
  fact("places", "number", "The room Link is in", "Its number", "World.current_room()", [WORLD]),
  asked(pressed, "yes or no", "When you press $button"),
  asked(held, "yes or no", "While you hold $button"),
  {...fact("story", "yes or no", "This already happened", "An event of the game's story", "Save.is_event_bit($event)", [SAVE]), holes: {event: STORY}, says: "this already happened: $event"},
  asked(kept, "number"),
];

const moment = (topic: Topic, title: string, about: string, facts: Fact[] = []): Moment => ({topic, title, about, facts});
const DAMAGE = "How much Link is about to lose";
const placed = [fact("places", "place", "The place", "The one that just loaded", "{0}.stage"), fact("places", "number", "The room", "Its number", "{0}.room")];

const DOES: [string, Topic, string, string][] = [
  ["daAlink_c_procFrontRollInit", "link", "When Link rolls", "Each time he starts a roll"],
  ["daAlink_c_procCutNormalInit", "link", "When Link swings his sword", "Each normal swing, not the spin"],
  ["daAlink_c_procCutTurnInit", "link", "When Link does a spin attack", "As the spin starts"],
  ["daAlink_c_procCutJumpInit", "link", "When Link does a jump attack", "As he jumps"],
  ["daAlink_c_procGuardSlipInit", "link", "When Link's shield stops a hit", "Only hits that push him back"],
  ["daAlink_c_procAutoJumpInit", "link", "When Link jumps off a ledge", "As he leaves the ground"],
  ["daAlink_c_procGrabUpInit", "link", "When Link lifts something", "Such as a pot or a Cucco"],
  ["daAlink_c_procGrabThrowInit", "link", "When Link throws something", "As it leaves his hands"],
  ["daAlink_c_procHorseRideInit", "link", "When Link gets on a horse", "Also on a boar"],
  ["daAlink_c_procCoDeadInit", "link", "When Link dies", "Before the game over screen"],
  ["daAlink_c_procCoTalkInit", "story", "When Link talks to someone", "As the talk starts"],
  ["daAlink_c_procCoOpenTreasureInit", "items", "When Link opens a chest", "As he starts to open it"],
  ["daAlink_c_procBottleDrinkInit", "items", "When Link drinks from a bottle", "As he starts to drink"],
  ["daArrow_c_arrowShooting", "items", "When Link shoots an arrow", "As the arrow flies off"],
];
export const DEEDS = DOES.map(([symbol, topic, title, note]) => ({symbol, topic, title, note}));

export const MOMENTS: Record<string, Moment> = {
  ...Object.fromEntries(DEEDS.map(({symbol, topic, title, note}) => [`after ${symbol}`, moment(topic, title, note)])),
  whenHurt: moment("link", "When Link is about to be hurt", "Runs just before he loses the hearts, so you can still change the damage", [changed(fact("link", "number", "The damage", DAMAGE, "{0}.i_dmgAmount", [], "hearts"))]),
  whenItem: moment("items", "When Link gets an item", "Runs for every item, also rupees and hearts he picks up", [fact("items", "item", "The item", "The one he just got", "{0}")]),
  "before daAlink_c_setDamagePoint": moment("link", "When the game works out the damage", "Also runs with 0, when nothing hurts him", [changed(fact("link", "number", "The damage", DAMAGE, "{0}.i_dmgAmount", [], "hearts"))]),
  "Hooks.onPlayerDamaged": {...moment("link", "When Link is hurt", "Runs just before he loses the hearts. Your answer becomes the damage", [fact("link", "number", "The damage", DAMAGE, "{0}", [], "hearts")]), answer: {title: "New damage", kind: "number", unit: "hearts"}},
  "Hooks.onEnemyKilled": moment("enemies", "When an enemy dies", "Runs once for every enemy that dies", [fact("enemies", "number", "How hard the last hit was", "1 is a normal sword hit", "{0}.damage")]),
  "Hooks.onEnemyDamaged": moment("enemies", "When an enemy is hit", "Runs for every hit, also the last one", [
    fact("enemies", "number", "How hard the hit was", "A higher number hurts more", "{0}.damage"),
    fact("enemies", "yes or no", "The enemy died from it", "Yes for the last hit", "{0}.killed"),
    changed(fact("enemies", "number", "The enemy's health", "What is left of it", "{0}.enemy.health")),
  ]),
  scene_load: moment("places", "When a place loads", "Runs each time Link arrives somewhere", placed),
  scene_change: moment("places", "When Link leaves for another place", "Runs as the screen goes dark", [fact("places", "place", "Where he is going", "The next place", "{0}.stage")]),
  scene_unload: moment("places", "When a place is left", "Runs once the old place is gone", [fact("places", "place", "The place he left", "", "{0}.stage")]),
  room_change: moment("places", "When Link enters another room", "Runs each time the room changes", [fact("places", "number", "The new room", "Its number", "{0}.room"), fact("places", "number", "The room before", "Its number", "{0}.previous")]),
  "after dSv_player_status_a_c_getRupeeMax": {...moment("items", "When the game asks how much the wallet holds", "Runs right after the game worked it out, so you can change it", [changed(fact("items", "number", "Room in the wallet", "The most rupees Link can carry", "{0}.ret"))])},
  "replace item_func_GREEN_RUPEE": moment("items", "When Link picks up a green rupee", "Your steps run in place of what the game does"),
  init: moment("own", "When the game starts", "Runs once, before Link is in the world"),
  tick: {...moment("time", "All the time", "Runs again and again, many times a second", [{...fact("time", "number", "Time since the last round", "In seconds, a very small number", "{0}"), group: "Time"}])},
  shutdown: moment("own", "When the mod is turned off", "Runs once, at the end"),
  "Timer.every": moment("time", "", "Runs again each time this many seconds are over"),
  "Timer.after": moment("time", "", "Runs once, after this many seconds"),
};
