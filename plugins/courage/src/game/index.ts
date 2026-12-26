import {type Call, callsOf, chance, type Pack} from "../plugin";
import {BLOCKS} from "./blocks";
import {CHOICES} from "./choices";
import {COMPONENTS, TYPED} from "./components";
import {EXAMPLES} from "./examples";
import {FACTS, MOMENTS} from "./facts";
import {heard, OPENS, WORKS} from "./heard";
import {WORDS} from "./words";

const call = (title: string, ...labels: string[]) => ({title, labels});
const own = callsOf([chance, ...COMPONENTS.flatMap(({items}) => items)]);
const typed = (calls: Record<string, Call>) => Object.fromEntries(Object.entries(calls).map(([name, one]) => [name, {...one, holes: TYPED[name]}]));

export const AUGMENT: Pack = {
  ...WORDS,
  title: "Augment",
  starts: {},
  opens: OPENS,
  works: WORKS,
  calls: {...own, ...typed({
    "Player.set_hearts": call("Set his hearts", "quarters"),
    "Player.set_rupees": call("Set his rupees", "rupees"),
    "Player.set_magic": call("Set his magic", "magic"),
    "World.warp": call("Take Link to a place", "place", "entrance", "room"),
    "Actors.spawn": call("Make an actor", "name", "x", "y", "z"),
    "Save.grant_item": call("Give an item", "number"),
    "Save.set_event_bit": call("Turn a story flag on", "flag"),
    "UI.toast": call("Show a message", "message"),
    "UI.registerItem": call("Add a line to the menu", "line"),
    "Audio.play": call("Play a sound", "file", "volume", "repeats"),
    "Log.info": call("Write in the log", "from", "text"),
    "Storage.store": call("Keep a value", "name", "value"),
    "Storage.save": call("Write what is kept"),
  })},
  blocks: BLOCKS,
  components: COMPONENTS,
  examples: EXAMPLES,
  facts: FACTS,
  moments: MOMENTS,
  choices: CHOICES,
  heard,
};
