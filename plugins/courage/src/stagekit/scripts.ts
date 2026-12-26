import {AUGMENT} from "../game";
import {TIMER} from "../game/modules";
import {amount, COLORS, type Fact, filled, type Group, joined, methodOf, type Moment, type Pack, type Piece, type Topic} from "../plugin";
import {KIT} from "./index";

export type Role = "actor" | "stage" | "use";

interface Start {
  flow: string;
  topic: Topic;
  title: string;
  about: string;
  loops?: boolean;
  facts?: Fact[];
}

const given = (kind: string, title: string, note: string, code: string): Fact => ({topic: "own", kind, title, note, code});

const STARTS: Record<Role, Start[]> = {
  actor: [
    {flow: "create(actor, view)", topic: "own", title: "When it appears", about: "Runs once, as it comes into the place"},
    {flow: "execute(actor, view)", topic: "time", title: "All the time", about: "Runs again and again, many times a second", loops: true},
    {flow: "given(key)", topic: "items", title: "When Link gives it something", about: "Runs when he hands over an item", facts: [given("text", "The item", "Its short name", "{0}")]},
  ],
  stage: [
    {flow: "enter()", topic: "places", title: "When Link arrives", about: "Runs once, as he comes into this place"},
    {flow: "leave()", topic: "places", title: "When Link leaves", about: "Runs once, as he goes away"},
    {flow: "tick(delta)", topic: "time", title: "All the time", about: "Runs again and again while Link is here", loops: true, facts: [given("number", "Time since the last round", "In seconds, a very small number", "{0}")]},
    {flow: "itemFound(key)", topic: "items", title: "When Link finds an item", about: "Runs for the mod's own items", facts: [given("text", "The item", "Its short name", "{0}")]},
    {flow: "missionMoved(key, step)", topic: "story", title: "When a mission moves on", about: "Runs at each step of a mission", facts: [given("text", "The mission", "Its short name", "{0}"), given("any", "The step", "Where the mission is now", "{1}")]},
  ],
  use: [{flow: "use()", topic: "items", title: "When the item is used", about: "Runs each time Link uses it"}],
};

const SECONDS = {seconds: amount("Seconds", "2")};
const later: Group<Piece> = {
  title: "Wait and repeat",
  items: [
    {topic: "time", title: "Wait, then do", note: "Once, after some seconds", code: filled("self:after($seconds, function()\nend)", SECONDS), icon: "time", color: COLORS.path},
    {topic: "time", title: "Do it every few seconds", note: "Again and again, you say how often", code: filled("self:every($seconds, function()\nend)", SECONDS), icon: "time", color: COLORS.path},
  ],
};

const asExpert = <Item extends object>(groups: Group<Item>[]) => groups.map(({title, items}) => ({title, items: items.map((one) => ({...one, expert: true}))}));
const usable = AUGMENT.blocks.map(({title, items}) => ({title, items: items.filter(({begins, needs = []}) => begins === undefined && !needs.includes(TIMER))}));
const buttons = AUGMENT.blocks.flatMap(({items}) => items).filter(({begins, topic}) => begins === "tick(delta)" && topic === "buttons");

const startPiece = ({flow, topic, title, about}: Start): Piece => ({topic, title, note: about, code: "", begins: flow});
const momentOf = ({topic, title, about, facts = []}: Start): Moment => ({topic, title, about, facts});
const methodIn = ({flow}: Start) => flow.slice(0, flow.indexOf("("));

function scriptPack(role: Role): Pack {
  const starts = STARTS[role];
  const byMethod = new Map(starts.map((start) => [methodIn(start), start]));
  const timed = {holes: Object.values(SECONDS), topic: "time"};
  return joined(AUGMENT, {
    ...KIT,
    title: "stagekit script",
    thing: "script",
    hint: "Pick a moment. After that you choose what happens. You can undo everything.",
    keepsEmpty: true,
    calls: {...KIT.calls, "self:after": {title: "After … seconds", labels: ["Seconds"], ...timed}, "self:every": {title: "Every … seconds", labels: ["Seconds"], ...timed}},
    blocks: asExpert(KIT.blocks),
    components: asExpert(KIT.components),
    moments: Object.fromEntries(starts.map((start) => [methodIn(start), momentOf(start)])),
    heard: (node) => {
      const start = node.kind === "function" && node.name?.includes(":") ? byMethod.get(methodOf(node.name)) : undefined;
      return start === undefined ? [] : [{title: start.title, kind: start.loops === true ? "looping" : "triggered", raw: node.name!, words: "", handler: node, isMod: true}];
    },
  });
}

function withStarts(pack: Pack, role: Role): Pack {
  const moments = {title: "When this happens", items: [...STARTS[role].map(startPiece), ...(role === "stage" ? buttons : [])]};
  return {...pack, opens: [], blocks: [moments, ...usable, later, ...asExpert(KIT.blocks)]};
}

export const SCRIPTS: Record<Role, Pack> = {
  actor: withStarts(scriptPack("actor"), "actor"),
  stage: withStarts(scriptPack("stage"), "stage"),
  use: withStarts(scriptPack("use"), "use"),
};
