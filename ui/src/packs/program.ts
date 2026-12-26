import {COLORS, type IconName} from "../controls/Icon";
import {callsOf, type Component, type Example, type Fact, filled, type Group, type Hole, joined, type Pack, part, type Piece, type Topic, words} from "../flow/pack";
import type {About, ProjectKind} from "../plugin";
import {chance, LUAU} from "./language";

const LIST: Hole = {title: "List", kind: "list", start: "{}"};
const ANY: Hole = {title: "Value", kind: "any", start: '"text"'};
const ENTRY = "main.luau";

const pickOne = part("lists", "pickOne", "One of a list by chance", "Any item, or nothing when the list is empty", "one of $list by chance", {list: LIST}, "if #list == 0 then\n\treturn nil\nend\nreturn list[math.random(#list)]");
const hasIn = part("lists", "hasIn", "A list has something", "Yes when it is in there", "$list has $value", {list: LIST, value: ANY}, "return table.find(list, value) ~= nil");

const fact = (topic: Topic, kind: string, title: string, note: string, code: string, says = title, holes: Record<string, Hole> = {}): Fact => ({topic, kind, title, note, code, says, holes});
const asked = (component: Component, kind: string): Fact => {
  const {topic, title, note, name, says, holes = {}} = component;
  return {...fact(topic!, kind, title, note, `${name}(${Object.keys(holes).map((one) => `$${one}`).join(", ")})`, says, holes), components: [component]};
};

const facts: Fact[] = [
  asked(hasIn, "yes or no"),
  asked(pickOne, "any"),
  fact("lists", "number", "How many are in a list", "Counts them", "#$list", "how many are in $list", {list: LIST}),
  fact("text", "text", "In capital letters", "The same words, large", "string.upper($text)", "$text in capital letters", {text: words("Words", "hello")}),
  fact("text", "text", "In small letters", "The same words, small", "string.lower($text)", "$text in small letters", {text: words("Words", "HELLO")}),
  fact("text", "number", "How long the words are", "Counts the letters", "string.len($text)", "how long $text is", {text: words("Words", "hello")}),
  fact("text", "text", "Anything as words", "Also a number or yes and no", "tostring($value)", "$value as words", {value: ANY}),
  fact("time", "text", "The time now", "Hours and minutes", 'os.date("%H:%M")'),
  fact("time", "text", "The date today", "Year, month and day", 'os.date("%Y-%m-%d")'),
  fact("time", "number", "Seconds since the start", "How long the program has worked", "os.clock()"),
];

const piece = (icon: IconName, color: string) => (topic: Topic, title: string, note: string, pattern: string, holes: Record<string, Hole> = {}, components: Component[] = []): Piece => ({topic, title, note, code: filled(pattern, holes), icon, color, components});
const show = piece("talk", COLORS.water);
const decide = piece("filter", COLORS.area);
const again = piece("turn", COLORS.arrival);
const value = piece("settings", COLORS.actor);
const act = piece("play", COLORS.door);
const stop = piece("stop", COLORS.remove);

const blocks: Group<Piece>[] = [
  {
    title: "Show",
    items: [show("screen", "Show words", "Or any other value", 'print("Hello")')],
  },
  {
    title: "Only if",
    items: [
      decide("logic", "Only if", "The steps inside run when it is true", "if true then\nend"),
      decide("logic", "One way or the other", "Different steps for yes and no", "if true then\nelse\nend"),
      decide("logic", "By chance", "Now and then", "if chance(50) then\nend", {}, [chance]),
    ],
  },
  {
    title: "Again",
    items: [
      again("logic", "Do it several times", "You say how often", "for number = 1, 3 do\nend"),
      again("lists", "For everything in a list", "One after the other", 'for number, item in { "one", "two" } do\nend'),
      again("logic", "As long as", "Until it is no longer true", "while false do\nend"),
    ],
  },
  {
    title: "Remember",
    items: [
      value("memory", "Remember something", "The steps after it can use it", "local count = 0"),
      value("memory", "Make a list", "Empty at first", "local things = {}"),
    ],
  },
  {
    title: "Lists",
    items: [
      act("lists", "Put in a list", "At the end", 'table.insert($list, "text")', {list: LIST}),
      act("lists", "Put a list in order", "Small to large, or by the alphabet", "table.sort($list)", {list: LIST}),
      act("lists", "Empty a list", "Takes everything out", "table.clear($list)", {list: LIST}),
    ],
  },
  {
    title: "Stop",
    items: [stop("logic", "Stop with a problem", "Says what went wrong", 'error("What went wrong")')],
  },
];

const example = (kind: Example["kind"], subject: Topic, topic: string) => (title: string, note: string, code: string, components: Component[] = []): Example => ({kind, subject, topic, title, note, who: "any", code, components});
const small = example("triggered", "screen", "Small programs");
const games = example("looping", "logic", "Games");

const hello = small("Say hello", "The smallest program", 'print("Hello")');
const shopping = small("A shopping list", "Counts and shows what is on it", 'local things = { "bread", "milk", "apples" }\ntable.sort(things)\nprint(`{#things} things to buy`)\nfor number, item in things do\n\tprint(number, item)\nend');
const dice = games("Roll until a six", "Counts the rolls", 'local rolled = 0\nlocal rolls = 0\nwhile rolled ~= 6 do\n\trolled = math.random(1, 6)\n\trolls += 1\n\tprint(`You rolled {rolled}`)\nend\nprint(`It took {rolls} rolls`)');
const lunch = games("Pick what to eat", "One of a list by chance", 'local meals = { "soup", "pizza", "salad" }\nprint(`Today: {pickOne(meals)}`)', [pickOne]);

export const PROGRAM: Pack = joined(LUAU, {
  ...LUAU,
  title: "Luau program",
  thing: "program",
  whole: {title: "When the program starts", about: "Runs once, from top to bottom", topic: "own", facts: []},
  calls: {
    ...callsOf([pickOne, hasIn, chance]),
    print: {title: "Show words", labels: ["What"], holes: [{...ANY, title: "What"}], topic: "screen"},
    error: {title: "Stop with a problem", labels: ["What went wrong"], holes: [words("What went wrong", "")]},
    "table.insert": {title: "Put in a list", labels: ["List", "What"], holes: [LIST, ANY], topic: "lists"},
    "table.sort": {title: "Put a list in order", labels: ["List"], holes: [LIST], topic: "lists"},
    "table.clear": {title: "Empty a list", labels: ["List"], holes: [LIST], topic: "lists"},
  },
  blocks,
  components: [{title: "Lists", items: [pickOne, hasIn]}],
  examples: [hello, shopping, dice, lunch],
  facts,
});

export const NEW_PROGRAM: ProjectKind = {
  title: "Luau program",
  thing: "program",
  fields: [{key: "name", title: "Name", hint: "Shopping list"}],
  entry: ENTRY,
  starters: [{title: "Nothing yet", note: "An empty program, you pick what it does"}, ...[hello, shopping, dice, lunch].map((one) => ({title: one.title, note: one.note, example: one}))],
  pack: PROGRAM,
  files: (_: About) => [{name: ENTRY, text: ""}],
};
