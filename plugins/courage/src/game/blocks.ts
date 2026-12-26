import {amount, chance, COLORS, type Component, filled, type Group, type Hole, type IconName, type Piece, type Topic} from "../plugin";
import {giveItem, giveRupees, heal, held, hurt, keep, kept, makeNearLink, pay, pressed, say, setStory, takeTo, enemyNear, hasItem, isNight, isWolf, playSound, setHour, whenHurt, whenItem} from "./components";
import {DEEDS} from "./facts";
import {PLACE, STORY} from "./holes";
import {ASSETS, AUDIO, EVENTS, HOOKS, INPUT, LOG, PLAYER, SAVE, STORAGE, TIMER, UI, WORLD} from "./modules";

interface More {
  needs?: string[];
  components?: Component[];
  holes?: Record<string, Hole>;
}

const START = "init()";
const FRAME = "tick(delta)";

const block = (icon: IconName, color: string, own: Partial<Piece> = {}) => (topic: Topic, title: string, note: string, pattern: string, {holes = {}, ...more}: More = {}): Piece => ({
  topic,
  title,
  note,
  code: filled(pattern, holes),
  icon,
  color,
  ...more,
  ...own,
});

const when = block("play", COLORS.chest, {begins: START});
const whilePlaying = block("play", COLORS.chest, {begins: FRAME});
const again = block("time", COLORS.path, {begins: START});
const decide = block("filter", COLORS.area);
const act = block("play", COLORS.door);
const time = block("time", COLORS.path);
const value = block("settings", COLORS.actor);
const show = block("talk", COLORS.stage);
const stop = block("stop", COLORS.remove);

const expert = {expert: true};
const hook = block("script", COLORS.quiet, {begins: START, ...expert});
const deep = block("script", COLORS.quiet, expert);

const does = (component: Component, make = act): Piece => ({...make(component.topic!, component.title, component.note, component.call), components: [component]});
const asks = (component: Component, title: string, note: string): Piece => ({...decide(component.topic!, title, note, `if ${component.call} then\nend`), components: [component]});

export const BLOCKS: Group<Piece>[] = [
  {
    title: "When this happens",
    items: [
      whilePlaying("buttons", "When you press a button", "Pick which button", 'if pressed("Z") then\nend', {components: [pressed]}),
      whilePlaying("buttons", "While you hold a button", "Again and again until you let go", 'if held("Z") then\nend', {components: [held]}),
      when("link", "When Link is about to be hurt", "You can still change the damage", "whenHurt(self, function(hit)\nend)", {components: [whenHurt]}),
      when("items", "When Link gets an item", "Also rupees and hearts he picks up", "whenItem(self, function(item)\nend)", {components: [whenItem]}),
      when("enemies", "When an enemy dies", "Once for every enemy", "Hooks.onEnemyKilled(self, function(hit)\nend)", {needs: [HOOKS]}),
      when("enemies", "When an enemy is hit", "For every hit", "Hooks.onEnemyDamaged(self, function(hit)\nend)", {needs: [HOOKS]}),
      when("places", "When a place loads", "Each time Link arrives somewhere", 'Events.on("scene_load", function(place)\nend)', {needs: [EVENTS]}),
      when("places", "When Link enters another room", "Inside a dungeon or a house", 'Events.on("room_change", function(place)\nend)', {needs: [EVENTS]}),
      again("time", "Every few seconds", "Again and again, you say how often", "Timer.every($seconds, function()\nend)", {needs: [TIMER], holes: {seconds: amount("Seconds", "60")}}),
      ...DEEDS.map(({symbol, topic, title, note}) => when(topic, title, note, `self:after("${symbol}", function()\nend)`)),
      hook("logic", "Before a game function", "By its name in the game", 'self:before("daAlink_c_setDamagePoint", function(ctx)\nend)'),
      hook("logic", "After a game function", "Can change its answer", 'self:after("dSv_player_status_a_c_getRupeeMax", function(ctx)\nend)'),
      hook("logic", "Instead of a game function", "Only one mod can do this", 'self:replace("item_func_GREEN_RUPEE", function(ctx)\nend)'),
    ],
  },
  {
    title: "Only if",
    items: [
      decide("link", "If Link has few hearts", "You say how few", "if Player.get_hearts() <= 4 then\nend", {needs: [PLAYER]}),
      decide("link", "If Link can move", "Not in a menu, a talk or a scene", "if World.has_control() then\nend", {needs: [WORLD]}),
      decide("items", "If Link has the rupees", "He keeps them", "if Player.get_rupees() >= 50 then\nend", {needs: [PLAYER]}),
      asks(pay, "If Link pays", "Takes the rupees, when he has them"),
      decide("places", "If Link is in a place", "Pick which place", "if World.current_stage() == $place then\nend", {needs: [WORLD], holes: {place: PLACE}}),
      decide("story", "If something already happened", "An event of the game's story", "if Save.is_event_bit($event) then\nend", {needs: [SAVE], holes: {event: STORY}}),
      asks(hasItem, "If Link has an item", "Pick which item"),
      asks(isWolf, "If Link is a wolf", "Not while he is a human"),
      asks(enemyNear, "If an enemy is near", "One that has noticed him"),
      asks(isNight, "If it is night", "From 19 until 6"),
      asks(chance, "By chance", "Only some of the time"),
      asks(held, "If a button is held", "While it is down"),
      decide("logic", "If, or else", "One way or the other", "if World.has_control() then\nelse\nend", {needs: [WORLD]}),
      deep("buttons", "If a button is pressed", "Straight from the pad, in Every frame", "if bit32.btest(Input.pad_trigger(), Input.BUTTON.Z) then\nend", {needs: [INPUT]}),
      deep("link", "Where Link is", "Nothing when he is not there", "local x, y, z = Player.get_position()\nif x ~= nil then\nend", {needs: [PLAYER]}),
    ],
  },
  {
    title: "Change Link",
    items: [does(heal), {...act("link", "Fill his hearts", "All of them", "Player.set_hearts(Player.get_max_hearts())", {needs: [PLAYER]})}, does(hurt), act("link", "Fill his magic", "All of it", "Player.set_magic(Player.get_max_magic())", {needs: [PLAYER]}), does(giveRupees), does(giveItem)],
  },
  {
    title: "Change the world",
    items: [
      does(makeNearLink),
      does(takeTo),
      does(setHour),
      does(setStory),
    ],
  },
  {
    title: "Show and play",
    items: [
      does(say, show),
      does(playSound, show),
      deep("screen", "Play your own sound", "A sound file in the assets folder of your mod", 'Audio.play(Assets.path("sound.wav"), 1, false)', {needs: [AUDIO, ASSETS]}),
      deep("screen", "Write in the log", "To find problems", 'Log.info("my mod", "It works")', {needs: [LOG]}),
      deep("screen", "Add a line to the pause menu", "Put it in The mod loads", 'UI.registerItem({ id = "heal", label = "Heal Link", scope = "pause" })', {needs: [UI]}),
    ],
  },
  {
    title: "Wait and repeat",
    items: [
      time("time", "Wait, then do", "Once, after some seconds", "Timer.after($seconds, function()\nend)", {needs: [TIMER], holes: {seconds: amount("Seconds", "2")}}),
      time("time", "Do it several times", "At once, one after the other", "for number = 1, 3 do\nend"),
      stop("logic", "Stop here", "The steps after this do not run", "return"),
    ],
  },
  {
    title: "Set and remember",
    items: [
      value("logic", "Set a value", "Pick what to change, then what it becomes", "Player.set_hearts(12)", {needs: [PLAYER]}),
      value("memory", "Remember something", "Until the game closes", "self.count = 0"),
      value("memory", "Count up", "Adds to a remembered number", "self.count = (self.count or 0) + 1"),
      does(keep, value),
      {...value("memory", "Look up what was kept", "Zero the first time", 'local count = kept("count")'), components: [kept]},
      deep("memory", "Read a kept value", "Straight from the storage", 'local count = Storage.retrieve("count") or 0', {needs: [STORAGE]}),
    ],
  },
];
