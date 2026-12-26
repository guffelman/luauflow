import {amount, type Component, type Group, type Hole, part, words} from "../plugin";
import {ARRIVAL, BUTTON, CREATURE, hearts, ITEM, SOUND, SPOT, STORY, wholeHearts} from "./holes";
import {ACTORS, HOOKS, INPUT, MIXIN, PLAYER, SAVE, STORAGE, UI, WORLD} from "./modules";

export const heal = part("link", "heal", "Heal Link", "Never above his full hearts", "heal Link by $hearts", {hearts: wholeHearts("Hearts", "1")}, "Player.set_hearts(Player.get_hearts() + hearts * 4)", [PLAYER]);
export const hurt = part("link", "hurt", "Take hearts from Link", "Leaves him a quarter of a heart", "take $hearts from Link", {hearts: wholeHearts("Hearts", "1")}, "Player.set_hearts(math.max(1, Player.get_hearts() - hearts * 4))", [PLAYER]);
export const giveRupees = part("items", "giveRupees", "Give rupees", "Up to what the wallet holds", "give $count rupees", {count: amount("Rupees", "20")}, "Player.set_rupees(Player.get_rupees() + count)", [PLAYER]);
export const pay = part("items", "pay", "Link pays with rupees", "Takes them and says yes, or says no when he has too few", "Link pays $price rupees", {price: amount("Rupees", "50")}, "if Player.get_rupees() < price then\n\treturn false\nend\nPlayer.set_rupees(Player.get_rupees() - price)\nreturn true", [PLAYER]);
export const giveItem = part("items", "giveItem", "Give an item", "Link gets it at once, and it stays in the saved game", "give Link this: $item", {item: ITEM}, "Mixin.call(\"execItemGet\", { \"u8\" }, { item })", [MIXIN]);
export const pressed = part("buttons", "pressed", "A button is pressed", "Only while Link can move", "$button is pressed", {button: BUTTON}, "return World.has_control() and bit32.btest(Input.pad_trigger(), Input.BUTTON[button])", [INPUT, WORLD]);
export const held = part("buttons", "held", "A button is held down", "Only while Link can move", "$button is held down", {button: BUTTON}, "return World.has_control() and bit32.btest(Input.pad_hold(), Input.BUTTON[button])", [INPUT, WORLD]);
export const makeNearLink = part("enemies", "makeNearLink", "Make a creature near Link", "It appears a few steps from him", "make $count of these near Link: $name", {name: CREATURE, count: amount("How many", "1")}, "local x, y, z = Player.get_position()\nif x == nil then\n\treturn\nend\nfor number = 1, math.min(count, 10) do\n\tlocal turn = number * 2.4\n\tActors.spawn(name, x + math.cos(turn) * 250, y + 20, z + math.sin(turn) * 250)\nend", [ACTORS, PLAYER]);
export const takeTo = part("places", "takeTo", "Take Link to a place", "He arrives there at once", "take Link to $arrival", {arrival: ARRIVAL}, "World.warp(arrival.stage, arrival.point, arrival.room)", [WORLD]);
export const setStory = part("story", "setStory", "Make a story event happen", "It stays in the saved game", "make this happen in the story: $event", {event: STORY}, "Mixin.call(\"dSv_event_c_onEventBit\", { \"ptr\", \"u16\" }, { Save.event_bits(), event })", [MIXIN, SAVE]);
export const say = part("screen", "say", "Show a message", "In a corner of the screen, for a moment", "show the message “$title”", {title: words("Title", "Hello"), detail: words("Text", "From my mod")}, 'UI.toast({ title = tostring(title), detail = tostring(detail), tone = "info" })', [UI]);
export const keep = part("memory", "keep", "Remember for next time", "Known when the game starts again", "remember $name as $value for next time", {name: words("Name", "count"), value: amount("Value", "1")}, "Storage.store(name, value)\nStorage.save()", [STORAGE]);
export const kept = part("memory", "kept", "What was remembered", "Zero the first time", "the remembered $name", {name: words("Name", "count")}, "return Storage.retrieve(name) or 0", [STORAGE]);
export const firstTime = part("memory", "firstTime", "Only the first time", "Yes one time in the whole save, then no", "it is the first time", {name: words("Name", "gift")}, "if Storage.retrieve(name) then\n\treturn false\nend\nStorage.store(name, 1)\nStorage.save()\nreturn true", [STORAGE]);
export const isNear = part("link", "isNear", "Link is near a point", "Within this distance", "Link is near the point", {x: amount("Across", "0"), y: amount("Up", "0"), z: amount("Along", "0"), distance: amount("Distance", "500")}, "local linkX, linkY, linkZ = Player.get_position()\nif linkX == nil then\n\treturn false\nend\nreturn vector.magnitude(vector.create(linkX - x, linkY - y, linkZ - z)) < distance", [PLAYER]);

const REACH = amount("How close", "300");
export const linkAt = part("link", "linkAt", "Link is at a spot", "Click the spot in the world", "Link is at $spot", {spot: SPOT, reach: REACH}, "local x, y, z = Player.get_position()\nif x == nil then\n\treturn false\nend\nreturn vector.magnitude(vector.create(x - spot.x, y - spot.y, z - spot.z)) < reach", [PLAYER]);
export const cameTo: Component = {...part("link", "cameTo", "Link walks up to a spot", "Yes once each time he comes", "Link walks up to $spot", {spot: SPOT, reach: REACH}, "local x, y, z = Player.get_position()\nif x == nil then\n\treturn false\nend\nlocal place = `at {spot.x} {spot.y} {spot.z}`\nlocal wasHere = own[place]\nown[place] = vector.magnitude(vector.create(x - spot.x, y - spot.y, z - spot.z)) < reach\nreturn own[place] and not wasHere", [PLAYER], "spot, reach, own"), call: "cameTo({ x = 0, y = 0, z = 0 }, 300, self)"};
export const makeAt = part("enemies", "makeAt", "Make a creature at a spot", "Click the spot in the world", "make this at $spot: $name", {name: CREATURE, spot: SPOT}, "Actors.spawn(name, spot.x, spot.y + 20, spot.z)", [ACTORS]);
export const moveLinkTo = part("places", "moveLinkTo", "Move Link to a spot", "He is there at once, in the same place", "move Link to $spot", {spot: SPOT}, "local link = Player.actor()\nif link ~= nil then\n\tlocal at = Hooks.actorView(link).current.pos\n\tat.x, at.y, at.z = spot.x, spot.y + 20, spot.z\nend", [HOOKS, PLAYER]);

export const whenHurt = part("link", "whenHurt", "When Link is about to be hurt", "Runs just before he loses the hearts, so you can still change the damage", "", {}, "own:before(\"daAlink_c_setDamagePoint\", function(hit)\n\tif hit.i_dmgAmount > 0 then\n\t\tsteps(hit)\n\tend\nend)", [], "own, steps");
export const whenItem = part("items", "whenItem", "When Link gets an item", "Runs for every item, also rupees and hearts he picks up", "", {}, "local isBusy = false\nown:after(\"execItemGet\", function(got)\n\tif isBusy then\n\t\treturn\n\tend\n\tisBusy = true\n\tlocal isFine, problem = pcall(steps, got.item_id)\n\tisBusy = false\n\tif not isFine then\n\t\terror(problem, 0)\n\tend\nend)", [], "own, steps");
export const hasItem = part("items", "hasItem", "Link has an item", "Yes once he owns it", "Link has this: $item", {item: ITEM}, "return Mixin.call(\"checkItemGet\", { \"u8\", \"i32\" }, { item, 0 }) == 1", [MIXIN]);
export const isWolf = part("link", "isWolf", "Link is a wolf", "No while he is a human", "Link is a wolf", {}, "local link = Player.facing()\nreturn link ~= nil and link.is_wolf", [PLAYER]);
export const enemyNear = part("enemies", "enemyNear", "An enemy is near", "One that has noticed Link", "an enemy is near", {}, "local fight = Player.combat_state()\nreturn fight ~= nil and fight.enemy_near", [PLAYER]);
export const hourNow = part("time", "hourNow", "The hour in the game", "From 0 to 23", "the hour", {}, "return Mixin.call(\"dKy_getdaytime_hour\", {}, {})", [MIXIN]);
export const isNight = part("time", "isNight", "It is night", "From 19 until 6", "it is night", {}, "return Mixin.call(\"dKy_daynight_check\", {}, {}) == 1", [MIXIN]);
export const setHour = part("time", "setHour", "Change the time of day", "The sun moves there at once", "make it $hour o'clock", {hour: amount("Hour", "12")}, "Mixin.call(\"dKy_instant_timechg\", { \"f32\" }, { hour % 24 * 15 })", [MIXIN]);
export const playSound = part("screen", "playSound", "Play a sound of the game", "Such as the puzzle tune", "play this sound: $sound", {sound: SOUND}, "local link = Player.actor()\nif link ~= nil then\n\tMixin.call(\"daAlink_c_seStartOnlyReverb\", { \"ptr\", \"u32\" }, { link, sound })\nend", [MIXIN, PLAYER]);

export const TYPED: Record<string, Hole[]> = {
  "Player.set_hearts": [hearts("Hearts", "12")],
  "Player.set_rupees": [amount("Rupees", "50")],
  "Player.set_magic": [amount("Magic", "16")],
  "Save.grant_item": [ITEM],
  "Save.set_event_bit": [STORY],
  "Timer.after": [amount("Seconds", "2")],
  "Timer.every": [amount("Seconds", "60")],
};

export const COMPONENTS: Group<Component>[] = [
  {title: "Moments", items: [{...whenHurt, expert: true}, {...whenItem, expert: true}]},
  {title: "Link", items: [heal, hurt, linkAt, cameTo, isWolf, {...isNear, expert: true}]},
  {title: "Rupees and items", items: [giveRupees, pay, giveItem, hasItem]},
  {title: "Creatures and places", items: [makeNearLink, makeAt, enemyNear, moveLinkTo, takeTo]},
  {title: "Buttons and messages", items: [pressed, held, say, playSound]},
  {title: "Time of day", items: [hourNow, isNight, setHour]},
  {title: "Story and memory", items: [setStory, keep, kept, firstTime]},
];
