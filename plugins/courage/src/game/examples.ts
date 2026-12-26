import type {Component, Example, FlowKind, Topic} from "../plugin";
import {giveRupees, heal, pay, pressed, say, whenHurt} from "./components";
import {EVENTS, HOOKS, PLAYER, STORAGE, TIMER, UI, WORLD} from "./modules";

const START = "init()";
const FRAME = "tick(delta)";

const group = (kind: FlowKind, subject: Topic, topic: string, flow: string) => (title: string, note: string, inside: string, needs: string[] = [], components: Component[] = []): Example => ({
  kind,
  subject,
  topic,
  title,
  note,
  who: "any",
  flows: {[flow]: inside},
  needs,
  components,
});

const places = group("triggered", "places", "Places", START);
const fights = group("triggered", "enemies", "Fights", START);
const game = group("triggered", "items", "Change how the game works", START);
const menus = group("triggered", "screen", "Menu", START);
const buttons = group("looping", "buttons", "Buttons", FRAME);
const always = group("looping", "link", "All the time", FRAME);
const laters = group("scheduled", "time", "Later", START);
const keeps = group("triggered", "memory", "Keep for next time", START);

export const greet = places("Say hello in every place", "Shows a message", 'Events.on("scene_load", function(place)\n\tsay("Hello", "You arrived somewhere new")\nend)', [EVENTS], [say]);
export const healer = buttons("Heal with a button", "Costs 10 rupees", 'if pressed("Z") then\n\tif pay(10) then\n\t\theal(1)\n\tend\nend', [], [pressed, pay, heal]);
export const halved = game("Half the damage", "Link takes half of every hit", "whenHurt(self, function(hit)\n\thit.i_dmgAmount = hit.i_dmgAmount // 2\nend)", [], [whenHurt]);
export const bounty = fights("Rupees for every enemy", "Ten for each one", "Hooks.onEnemyKilled(self, function(hit)\n\tgiveRupees(10)\nend)", [HOOKS], [giveRupees]);

export const EXAMPLES: Example[] = [
  greet,
  places("A gift in one place", "Once, each time the mod loads", 'Events.on("scene_load", function(place)\n\tif place.stage == "F_SP103" and not self.gave then\n\t\tself.gave = true\n\t\tgiveRupees(50)\n\tend\nend)', [EVENTS], [giveRupees]),
  places("Tell the number of the room", "Each time Link enters another room", 'Events.on("room_change", function(place)\n\tsay("New room", `Number {place.room}`)\nend)', [EVENTS], [say]),
  bounty,
  fights("Heal after a fight", "A heart for every enemy", "Hooks.onEnemyKilled(self, function(hit)\n\theal(1)\nend)", [HOOKS], [heal]),
  fights("Never lose more than a heart", "However hard the hit is", "Hooks.onPlayerDamaged(self, function(amount)\n\treturn math.min(amount, 4)\nend)", [HOOKS]),
  halved,
  game("A wallet without a limit", "Up to 9999 rupees", 'self:after("dSv_player_status_a_c_getRupeeMax", function(ctx)\n\tctx.ret = 9999\nend)'),
  game("Green rupees are worth five", "In place of one", 'self:replace("item_func_GREEN_RUPEE", function(ctx)\n\tgiveRupees(5)\nend)', [], [giveRupees]),
  menus("Heal from the pause menu", "Adds a line to the menu", 'UI.registerItem({ id = "heal", label = "Heal Link", scope = "pause" })\nEvents.on(`{self.__name}:item/heal`, function()\n\tPlayer.set_hearts(Player.get_max_hearts())\nend)', [UI, EVENTS, PLAYER]),
  keeps("Count how often you played", "Known the next time too", 'local count = (Storage.retrieve("count") or 0) + 1\nStorage.store("count", count)\nStorage.save()', [STORAGE]),
  healer,
  always("Hearts come back slowly", "A quarter every five seconds", "self.waited = (self.waited or 0) + delta\nif self.waited > 5 and World.has_control() then\n\tself.waited = 0\n\tPlayer.set_hearts(Player.get_hearts() + 1)\nend", [WORLD, PLAYER]),
  always("Magic never runs out", "While Link can move", "if World.has_control() then\n\tPlayer.set_magic(Player.get_max_magic())\nend", [WORLD, PLAYER]),
  laters("A message after a while", "Five seconds after a place loads", 'Events.on("scene_load", function()\n\tTimer.after(5, function()\n\t\tsay("Still here?", "Five seconds are over")\n\tend)\nend)', [EVENTS, TIMER], [say]),
  laters("Pocket money", "A rupee every minute", "Timer.every(60, function()\n\tif World.has_control() then\n\t\tgiveRupees(1)\n\tend\nend)", [TIMER, WORLD], [giveRupees]),
];
