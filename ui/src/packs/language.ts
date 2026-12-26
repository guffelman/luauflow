import {COLORS, type IconName} from "../controls/Icon";
import {amount, component, type Component, type Example, type Fact, type FlowKind, type Hole, type Pack, part, type Piece} from "../flow/pack";

const piece = (icon: IconName, color: string) => (title: string, note: string, code: string): Piece => ({title, note, code, icon, color, topic: "logic", expert: true});
const decide = piece("filter", COLORS.area);
const loop = piece("turn", COLORS.arrival);
const value = piece("settings", COLORS.actor);
const flow = piece("piece", COLORS.area);
const act = piece("play", COLORS.door);
const type = piece("info", COLORS.water);

const mapped = component("map", "Change every item", "Gives a new list", "list, change", "{ 1, 2, 3 }, function(item)\n\treturn item * 2\nend", "local out = {}\nfor index, item in list do\n\tout[index] = change(item)\nend\nreturn out");
const filtered = component("filter", "Keep some items", "Those the flow says yes to", "list, keeps", "{ 1, 2, 3 }, function(item)\n\treturn item > 1\nend", "local out = {}\nfor _, item in list do\n\tif keeps(item) then\n\t\ttable.insert(out, item)\n\tend\nend\nreturn out");
const summed = component("sum", "Add up a list", "Gives one number", "list", "{ 1, 2, 3 }", "local total = 0\nfor _, number in list do\n\ttotal += number\nend\nreturn total");
const copied = component("copy", "Copy a table", "With every table inside it", "original", "{}", 'local out = {}\nfor key, inside in original do\n\tout[key] = if type(inside) == "table" then copy(inside) else inside\nend\nreturn out');
const shuffled = component("shuffle", "Shuffle a list", "In place", "list", "{ 1, 2, 3 }", "for index = #list, 2, -1 do\n\tlocal other = math.random(index)\n\tlist[index], list[other] = list[other], list[index]\nend");
const picked = component("pick", "Pick one by chance", "Any item of a list", "list", '{ "red", "blue" }', "return list[math.random(#list)]");
const rounded = component("round", "Round", "To this many digits", "number, digits", "3.14159, 2", "local scale = 10 ^ digits\nreturn math.floor(number * scale + 0.5) / scale");
const between = component("lerp", "Part of the way", "0 is the start, 1 the end", "from, to, share", "0, 100, 0.5", "return from + (to - from) * share");
const remembered = component("memoize", "Remember answers", "Works each one out only once", "work", "function(number)\n\treturn number ^ 2\nend", "local known = {}\nreturn function(key)\n\tif known[key] == nil then\n\t\tknown[key] = work(key)\n\tend\n\treturn known[key]\nend");
const tried = component("retry", "Try again", "Gives up after some times", "times, work", '3, function()\n\terror("not yet")\nend', "for count = 1, times do\n\tlocal ok, answer = pcall(work)\n\tif ok then\n\t\treturn answer\n\tend\nend\nreturn nil");
const splitWords = component("words", "Split into words", "Gives a list", "text", '"one two three"', 'return string.split(text, " ")');

export const chance = part("logic", "chance", "By chance", "Yes this many times out of 100", "it happens $percent times out of 100", {percent: amount("Out of 100", "50")}, "return math.random(100) <= percent");

const worked = (title: string, note: string, code: string, says: string, holes: Record<string, Hole>): Fact => ({topic: "logic", kind: "number", title, note, code, says, holes});
const facts: Fact[] = [
  worked("A random number", "Any whole number between two", "math.random($from, $to)", "a random number from $from to $to", {from: amount("From", "1"), to: amount("To", "6")}),
  worked("The smaller of two", "Good for a limit, such as never more than", "math.min($first, $second)", "the smaller of $first and $second", {first: amount("First", "1"), second: amount("Second", "4")}),
  worked("The bigger of two", "Good for never less than", "math.max($first, $second)", "the bigger of $first and $second", {first: amount("First", "1"), second: amount("Second", "4")}),
  worked("A whole number", "Leaves out what comes after the point", "math.floor($number)", "$number as a whole number", {number: amount("Number", "1")}),
  {topic: "logic", kind: "yes or no", title: chance.title, note: chance.note, code: "chance($percent)", holes: chance.holes, says: chance.says, components: [chance]},
];

const deep = (items: Component[]) => items.map((one) => ({...one, expert: true}));
const example = (kind: FlowKind, topic: string) => (title: string, note: string, code: string, components: Component[] = []): Example => ({kind, topic, title, note, code, who: "any", expert: true, components});
const starts = example("triggered", "Start here");
const errors = example("triggered", "When something goes wrong");
const listens = example("triggered", "Tell and listen");
const counts = example("looping", "Count and repeat");
const lists = example("looping", "Go through lists");
const sequences = example("scheduled", "Step by step");
const values = example("called", "Give an answer");
const tables = example("called", "Tables and objects");
const texts = example("called", "Text");
const flows = example("called", "Flows that use flows");
const types = example("called", "Types");

const examples: Example[] = [
  starts("Say hello", "The smallest script", 'print("Hello")'),
  starts("Name some values", "Text, a number, yes or no", 'local name = "Ada"\nlocal age = 36\nlocal isHere = true\nprint(name, age, isHere)'),
  starts("Decide", "Three ways to go", 'local score = 72\nif score > 90 then\n\tprint("Excellent")\nelseif score > 60 then\n\tprint("Good")\nelse\n\tprint("Try again")\nend'),
  starts("One or the other", "Decides inside a value", 'local count = 3\nprint(if count == 1 then "one apple" else `{count} apples`)'),
  starts("Swap two values", "Both at once", "local first, second = 1, 2\nfirst, second = second, first\nprint(first, second)"),
  errors("Catch a problem", "The script goes on", 'local ok, problem = pcall(function()\n\terror("broken")\nend)\nif not ok then\n\tprint("Caught:", problem)\nend'),
  errors("Check what comes in", "Stops with a clear message", 'local function half(number)\n\tassert(type(number) == "number", "half needs a number")\n\treturn number / 2\nend\nprint(half(10))'),
  errors("Try three times", "Until it works", 'local tries = 0\nlocal answer = retry(3, function()\n\ttries += 1\n\tif tries < 3 then\n\t\terror("not yet")\n\tend\n\treturn "done"\nend)\nprint(answer, tries)', [tried]),
  listens("A bell others can listen to", "Runs every flow that was added", 'local listeners = {}\nlocal function listen(work)\n\ttable.insert(listeners, work)\nend\nlocal function ring(...)\n\tfor _, work in listeners do\n\t\twork(...)\n\tend\nend\nlisten(function(name)\n\tprint("Someone came:", name)\nend)\nring("Ada")'),
  counts("Count to ten", "One at a time", "for number = 1, 10 do\n\tprint(number)\nend"),
  counts("Count down", "In steps of two", 'for number = 10, 0, -2 do\n\tprint(number)\nend\nprint("Go")'),
  counts("Double until it is large", "As long as it is true", "local size = 1\nwhile size < 100 do\n\tsize *= 2\nend\nprint(size)"),
  counts("Roll until a six", "At least once", "local rolls = 0\nlocal rolled\nrepeat\n\trolled = math.random(6)\n\trolls += 1\nuntil rolled == 6\nprint(rolls)"),
  counts("Skip some rounds", "Goes on with the next one", "for number = 1, 10 do\n\tif number % 3 == 0 then\n\t\tcontinue\n\tend\n\tprint(number)\nend"),
  lists("Every item of a list", "With its number", 'for index, name in { "Ada", "Grace", "Alan" } do\n\tprint(index, name)\nend'),
  lists("Every entry of a table", "With its name", 'for name, age in { ada = 36, alan = 41 } do\n\tprint(name, age)\nend'),
  lists("Find the first match", "Leaves the loop early", "local found\nfor _, number in { 3, 8, 12, 5 } do\n\tif number > 7 then\n\t\tfound = number\n\t\tbreak\n\tend\nend\nprint(found)"),
  lists("Double, then keep the large ones", "Two components", "local doubled = map({ 1, 2, 3 }, function(item)\n\treturn item * 2\nend)\nlocal large = filter(doubled, function(item)\n\treturn item > 3\nend)\nprint(#large)", [mapped, filtered]),
  lists("Sort by a rule", "Youngest first", 'local people = { { name = "Ada", age = 36 }, { name = "Kay", age = 12 } }\ntable.sort(people, function(one, other)\n\treturn one.age < other.age\nend)\nprint(people[1].name)'),
  lists("Shuffle and pick", "By chance", 'local cards = { "red", "blue", "green" }\nshuffle(cards)\nprint(cards[1], pick(cards))', [shuffled, picked]),
  lists("Add up a list", "Gives one number", "print(sum({ 4, 8, 15, 16, 23, 42 }))", [summed]),
  sequences("Stop and go on", "Waits in the middle until it is called again", 'local work = coroutine.create(function()\n\tprint("first")\n\tcoroutine.yield()\n\tprint("second")\nend)\ncoroutine.resume(work)\nprint("in between")\ncoroutine.resume(work)'),
  sequences("One value at a time", "Makes the next one only when asked", "local nextSquare = coroutine.wrap(function()\n\tfor number = 1, 5 do\n\t\tcoroutine.yield(number ^ 2)\n\tend\nend)\nprint(nextSquare(), nextSquare(), nextSquare())"),
  sequences("Two at the same time", "Takes turns", 'local function worker(name)\n\treturn coroutine.create(function()\n\t\tfor step = 1, 3 do\n\t\t\tprint(name, step)\n\t\t\tcoroutine.yield()\n\t\tend\n\tend)\nend\nlocal workers = { worker("one"), worker("two") }\nfor round = 1, 3 do\n\tfor _, one in workers do\n\t\tcoroutine.resume(one)\n\tend\nend'),
  values("Add two numbers", "Two settings, one answer", "local function add(one, other)\n\treturn one + other\nend\nprint(add(2, 3))"),
  values("Two answers", "Smallest and largest", "local function range(list)\n\treturn math.min(table.unpack(list)), math.max(table.unpack(list))\nend\nlocal low, high = range({ 4, 9, 2 })\nprint(low, high)"),
  values("Any number of settings", "Takes all that come", "local function average(...)\n\tlocal total = 0\n\tfor _, number in { ... } do\n\t\ttotal += number\n\tend\n\treturn total / select(\"#\", ...)\nend\nprint(average(1, 2, 3, 6))"),
  values("Calls itself", "The factorial", "local function factorial(number)\n\tif number <= 1 then\n\t\treturn 1\n\tend\n\treturn number * factorial(number - 1)\nend\nprint(factorial(5))"),
  values("Round and mix", "Two components", "print(round(3.14159, 2), lerp(0, 50, 0.25))", [rounded, between]),
  tables("A person", "Named entries", 'local person = {\n\tname = "Ada",\n\tage = 36,\n\tlikes = { "math", "music" },\n}\nperson.age += 1\nprint(person.name, person.age, #person.likes)'),
  tables("An object with its own flows", "Makes new ones", 'local Counter = {}\nCounter.__index = Counter\nfunction Counter.new(start)\n\treturn setmetatable({ value = start }, Counter)\nend\nfunction Counter:add(amount)\n\tself.value += amount\n\treturn self\nend\nprint(Counter.new(5):add(2):add(3).value)'),
  tables("Add with a plus sign", "Says what + means", "local Vector = {}\nVector.__index = Vector\nVector.__add = function(one, other)\n\treturn setmetatable({ x = one.x + other.x }, Vector)\nend\nlocal sum = setmetatable({ x = 1 }, Vector) + setmetatable({ x = 2 }, Vector)\nprint(sum.x)"),
  tables("Copy with everything inside", "The first one stays as it was", 'local first = { list = { 1, 2 } }\nlocal second = copy(first)\nsecond.list[1] = 99\nprint(first.list[1], second.list[1])', [copied]),
  tables("Cannot be changed", "Frozen", "local settings = table.freeze({ volume = 5 })\nprint(settings.volume, table.isfrozen(settings))"),
  texts("Text with values", "Between { and }", 'local name, count = "Ada", 3\nprint(`{name} has {count} apples and {count * 2} pears`)'),
  texts("Count the words", "And make it large", 'local text = "one two three"\nprint(#words(text), string.upper(text))', [splitWords]),
  texts("Find numbers in a text", "With a pattern", 'for number in string.gmatch("3 apples, 12 pears", "%d+") do\n\tprint(tonumber(number))\nend'),
  texts("Fill in a form", "Two digits after the point", 'print(string.format("%s costs %.2f", "Tea", 2.5))'),
  flows("Give a flow to a flow", "Runs it several times", 'local function times(count, work)\n\tfor number = 1, count do\n\t\twork(number)\n\tend\nend\ntimes(3, function(number)\n\tprint("round", number)\nend)'),
  flows("A flow that remembers", "Keeps its own count", "local function counter()\n\tlocal count = 0\n\treturn function()\n\t\tcount += 1\n\t\treturn count\n\tend\nend\nlocal nextNumber = counter()\nnextNumber()\nprint(nextNumber())"),
  flows("Work it out only once", "Remembers answers", 'local square = memoize(function(number)\n\tprint("working")\n\treturn number ^ 2\nend)\nprint(square(4), square(4))', [remembered]),
  types("Say what a value is", "The type checker helps", "local age: number = 36\nlocal names: { string } = {}\ntable.insert(names, \"Ada\")\nprint(age, #names)"),
  types("Your own type", "With fields", 'type Person = {\n\tname: string,\n\tage: number?,\n}\nlocal function greet(person: Person): string\n\treturn `Hello {person.name}`\nend\nprint(greet({ name = "Ada" }))'),
  types("Works with any type", "The same type in and out", "local function first<T>(list: { T }): T?\n\treturn list[1]\nend\nprint(first({ 7, 8 }))"),
  types("One of a few words", "Nothing else fits", 'type Side = "left" | "right"\nlocal side: Side = "left"\nprint(side)'),
];

const call = (title: string, ...labels: string[]) => ({title, labels});

export const LUAU: Pack = {
  title: "Luau",
  thing: "script",
  hint: "Pick a moment. After that you choose what happens. You can undo everything.",
  proper: [],
  topics: {
    screen: {title: "Screen", icon: "talk", color: COLORS.water},
    text: {title: "Words", icon: "edit", color: COLORS.exit},
    lists: {title: "Lists", icon: "list", color: COLORS.door},
    time: {title: "Time", icon: "time", color: COLORS.path},
    memory: {title: "Memory", group: "Remembered", icon: "save", color: COLORS.actor},
    logic: {title: "Rules", group: "Chance and math", icon: "filter", color: COLORS.area},
    own: {title: "Your own", icon: "piece", color: COLORS.light},
  },
  kinds: {
    number: {title: "Number", start: "1", kept: "0"},
    text: {title: "Words", start: '"text"', kept: '"text"'},
    "yes or no": {title: "Yes or no", start: "true", kept: "true"},
    list: {title: "List", start: "{}", kept: "{}"},
    any: {title: "Anything", start: "nil"},
  },
  units: {},
  starts: {},
  opens: [],
  works: {
    "coroutine.create": {title: "Steps that can wait", words: "step by step", kind: "scheduled"},
    "coroutine.wrap": {title: "Steps that can wait", words: "step by step", kind: "scheduled"},
    pcall: {title: "Try it", words: "try this", now: true},
    xpcall: {title: "Try it", words: "try this", now: true},
    "table.sort": {title: "Sort by a rule", words: "is one before the other", now: true},
    "string.gsub": {title: "Replace in a text", words: "for each match", now: true},
  },
  calls: {
    print: call("Write"),
    error: call("Stop with a problem", "problem"),
    assert: call("Make sure", "is true", "or say"),
    setmetatable: call("Give it behavior", "table", "behavior"),
    "table.insert": call("Add to a list", "list", "item"),
    "table.remove": call("Remove from a list", "list", "place"),
    "table.sort": call("Sort a list", "list"),
    "table.clear": call("Empty a table", "table"),
    "table.freeze": call("Freeze a table", "table"),
    "table.concat": call("Join a list", "list", "between"),
    "coroutine.yield": call("Wait here", "gives"),
    "coroutine.resume": call("Go on with", "steps"),
    "math.random": call("Random number", "from", "to"),
    "math.floor": call("Round down", "number"),
    "string.format": call("Fill in a text", "text"),
  },
  blocks: [
    {
      title: "Decide",
      items: [
        decide("If", "Goes on inside only when it is true", "if true then\nend"),
        decide("If, or else", "One way or the other", "if true then\nelse\nend"),
        decide("Three ways", "Checks one after the other", "if true then\nelseif false then\nelse\nend"),
      ],
    },
    {
      title: "Repeat",
      items: [
        loop("Count", "A number of times", "for number = 1, 10 do\nend"),
        loop("While", "As long as it is true", "while false do\nend"),
        loop("Until", "At least once, until it is true", "repeat\nuntil true"),
        loop("For each", "Everything in a list or table", "for key, item in { 1, 2, 3 } do\nend"),
        loop("Leave the loop", "Inside a loop", "break"),
        loop("Next round", "Inside a loop", "continue"),
      ],
    },
    {
      title: "Remember",
      items: [
        value("Name a value", "Known from here on", "local value = 1"),
        value("Set a value", "One that has a name", "value = 1"),
        value("Change a value", "Add, take, multiply or join", "value += 1"),
      ],
    },
    {
      title: "Flows",
      items: [
        flow("A flow", "With settings, for later", "local function work(value)\nend"),
        flow("Answer with", "Ends the flow and gives a value", "return true"),
        flow("Stop here", "Ends the flow", "return"),
        flow("Group", "Keeps names to itself", "do\nend"),
        flow("Steps that can wait", "Go on when they are resumed", "local steps = coroutine.create(function()\n\tcoroutine.yield()\nend)"),
        flow("Try it", "Catches problems", "local ok, problem = pcall(function()\nend)"),
      ],
    },
    {
      title: "Do",
      items: [
        act("Write", "Shows a value", 'print("hello")'),
        act("Add to a list", "At the end", "table.insert({}, 1)"),
        act("Remove from a list", "The last one", "table.remove({ 1 })"),
        act("Sort by a rule", "Says which comes first", "table.sort({ 2, 1 }, function(one, other)\n\treturn one < other\nend)"),
        act("Stop with a problem", "Until something catches it", 'error("problem")'),
        act("Use another file", "By its name", 'local Module = require("module")'),
        act("Note", "Words for people", "-- note"),
      ],
    },
    {
      title: "Types",
      items: [
        type("A type", "A table with fields", "type Item = { name: string, count: number }"),
        type("One of a few words", "Nothing else fits", 'type Side = "left" | "right"'),
        type("A type for others", "Other files can use it", "export type Item = { name: string }"),
      ],
    },
  ],
  components: [
    {title: "Lists", items: deep([mapped, filtered, summed, shuffled, picked])},
    {title: "Numbers and text", items: [chance, ...deep([rounded, between, splitWords])]},
    {title: "Tables and flows", items: deep([copied, remembered, tried])},
  ],
  examples,
  facts,
  moments: {},
  choices: {},
};
