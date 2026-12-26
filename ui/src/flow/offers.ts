import {matcher} from "../controls/filter";
import {callFor, NEAR_GROUPS, type Offer, type Scope, scopeAt} from "./guide";
import {codeOf, everyNode} from "./node";
import type {Hole} from "./pack";

const FEW = 14;
const NAMED = 4;
export const APART = " / ";
export const USED = "Already used here";

interface FolderLine {
  type: "folder";
  key: string;
  title: string;
  path: string;
  note: string;
  count: number;
  first: Offer;
}

export type OfferLine =
  | {type: "group"; key: string; title: string}
  | FolderLine
  | {type: "offer"; key: string; offer: Offer; note: string};

export function usedIn({project, pack}: Scope, {kind}: Hole): ReadonlySet<string> {
  const used = new Set<string>();
  if (pack.choices[kind] === undefined) return used;
  for (const one of project.sources) {
    const scope = scopeAt(one, [], 0, project, pack);
    everyNode(one.body, (node) => {
      if (node.kind !== "call") return;
      const {holes = []} = callFor(node, scope) ?? {};
      node.parts.filter(({role}) => role === "argument").forEach((part, at) => holes[at]?.kind === kind && used.add(codeOf(one.text, part)));
    });
  }
  return used;
}

const line = (offer: Offer, note = offer.note): OfferLine => ({type: "offer", key: `${offer.group} ${offer.title} ${offer.code}`, offer, note});
const inGroup = (group: string, path: string) => group === path || group.startsWith(path + APART);
const last = (path: string) => path.split(APART).at(-1)!;

function folderLines(offers: Offer[], path: string): FolderLine[] {
  const depth = path === "" ? 0 : path.split(APART).length;
  const groups = Map.groupBy(offers, ({group}) => group.split(APART).slice(0, depth + 1).join(APART));
  return [...groups].map(([group, own]) => ({
    type: "folder",
    key: `folder ${group}`,
    title: last(group),
    path: group,
    note: `${own.slice(0, NAMED).map(({title}) => title).join(", ")}${own.length > NAMED ? "…" : ""}`,
    count: own.length,
    first: own[0]!,
  }));
}

const openLines = (offers: Offer[]): OfferLine[] => [...Map.groupBy(offers, ({group}) => group)].flatMap(([group, own]) => [{type: "group", key: `group ${group}`, title: last(group)}, ...own.map((offer) => line(offer))]);

function foundLines(offers: Offer[], words: string): OfferLine[] {
  const matches = matcher(words);
  const inTitle = offers.filter(({title}) => matches(title));
  const elsewhere = offers.filter(({title, note, group}) => !matches(title) && matches(`${title} ${note} ${group}`));
  return [...inTitle, ...elsewhere].map((offer) => line(offer, [offer.group, offer.note].filter((one) => one !== "").join(". ")));
}

export function offerLines(offers: Offer[], used: ReadonlySet<string>, path: string, words: string): OfferLine[] {
  if (words.trim() !== "") return foundLines(offers, words);
  if (path !== "") {
    const own = offers.filter(({group}) => inGroup(group, path));
    return [...own.filter(({group}) => group === path).map((offer) => line(offer)), ...folderLines(own.filter(({group}) => group !== path), path)];
  }
  const near = offers.filter(({group}) => NEAR_GROUPS.has(group));
  const known = offers.filter(({code, fact}) => fact === undefined && used.has(code)).map((offer) => ({...offer, group: USED}));
  const rest = offers.filter(({group}) => !NEAR_GROUPS.has(group));
  const folders = folderLines(rest, "");
  const head = openLines([...near, ...known]);
  if (rest.length <= FEW) return [...head, ...openLines(rest)];
  const [only, other] = folders;
  if (only !== undefined && other === undefined) return [...head, ...offerLines(rest, used, only.title, "")];
  return [...head, {type: "group", key: "group all", title: head.length === 0 ? "Choose where to look" : "Everything else"}, ...folders];
}
