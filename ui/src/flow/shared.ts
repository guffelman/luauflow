import {needFor} from "./edit";
import {isNamedFlow} from "./node";
import {fileTitle} from "./outline";
import {calledFrom, type Owned} from "./own";
import type {Group, Piece} from "./pack";
import type {Project, Source} from "./project";

const modulePath = (name: string) => name.replace(/\.luau?$/, "").replaceAll("/", ".");

function piecesOf(source: Source, project: Project, owned: Owned): Piece[] {
  const answer = project.answerOf(source);
  const path = modulePath(source.name);
  return project.entriesOf(source).flatMap(({node, kind}) => {
    if (answer === undefined || !isNamedFlow(node) || kind !== "called" || !owned.has(node) || !/[.:]/.test(node.name) || !node.name.startsWith(answer)) return [];
    const own = owned.get(node)!;
    return [{...own.piece, code: calledFrom(node, own.holes), needs: [needFor(path, answer)]}];
  });
}

export const sharedPieces = (project: Project, current: Source, owned: Owned): Group<Piece>[] =>
  project.sources.filter((source) => source !== current).map((source) => ({title: `From ${fileTitle(source)}`, items: piecesOf(source, project, owned)}));
