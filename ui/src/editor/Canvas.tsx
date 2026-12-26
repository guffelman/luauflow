import type {CrElement} from "@getcreact/creact";
import {useEffect, useMemo, useRef, useState} from "react";

import {followPointer} from "../controls/drag";
import {toggled} from "../controls/filter";
import Icon, {COLORS} from "../controls/Icon";
import {type Details, stepKey} from "../flow/details";
import {canSpread} from "../flow/edit";
import {guideRows, type GuideRow, scopeAt, wordsFor} from "../flow/guide";
import {CARD, drawFlow, type Frame, GROUPS, GUIDE_ROW, LINE, NOTE, type Inside, type Place, type PlacedGroup, type PlacedSlot, type Wire, WIRE, wirePath} from "../flow/layout";
import {type FlowEntry, type Look, stepLook, titleOf, workWords} from "../flow/looks";
import {isBuiltIn} from "../flow/moments";
import {type Block, callOf, isNamedFlow, type Node} from "../flow/node";
import type {Pack} from "../flow/pack";
import type {Project, Source, Target} from "../flow/project";
import {rowsOf} from "../flow/rows";
import type {Run} from "../flow/run";
import {followed, keyOf, NOTHING_TURNED, type Turned} from "../flow/turned";
import Card, {type CardEdits, ON_TILE} from "./Card";
import GuideCard from "./GuideCard";
import GuideRows from "./GuideRows";

const NEAR = 90;
const START = {width: 288, height: 46};
const GUIDED_START = {width: 340, height: 62};
const MARGIN = 40;
const PAD = 8;
const CARD_FOOT = 6;
const BAND = 400;
const NONE: ReadonlySet<string> = new Set();

function WireLine({wire: {points, arrow}}: {wire: Wire}) {
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const left = Math.min(...xs) - PAD;
  const top = Math.min(...ys) - PAD;
  const width = Math.max(...xs) - left + PAD;
  const height = Math.max(...ys) - top + PAD;
  const [endX, endY] = points.at(-1)!;
  const [fromX, fromY] = points.at(-2)!;
  const across = Math.sign(endX - fromX);
  const down = Math.sign(endY - fromY);
  const tip = `M${endX - left - across * 6 - down * 4} ${endY - top - down * 6 - across * 4}L${endX - left} ${endY - top}L${endX - left - across * 6 + down * 4} ${endY - top - down * 6 + across * 4}`;
  return (
    <svg className="flow-wire" style={{left, top}} width={width} height={height} viewBox={`0 0 ${width} ${height}`} fill="none">
      <path d={wirePath(points, left, top)} stroke={WIRE} strokeWidth={1.6} fill="none" />
      {arrow && <path d={tip} stroke={WIRE} strokeWidth={1.6} strokeLinecap="round" fill="none" />}
    </svg>
  );
}

const heightOf = ({points}: Wire) => {
  const ys = points.map(([, y]) => y);
  return {from: Math.min(...ys), to: Math.max(...ys)};
};

interface Props {
  entry: FlowEntry;
  source: Source;
  project: Project;
  pack: Pack;
  look: Look;
  width: number;
  height: number;
  room: number;
  slot: PlacedSlot | null;
  aimed: Node | null;
  dragging: boolean;
  origin: {x: number; y: number};
  editsOf: (source: Source) => CardEdits;
  onOpen: (target: Target) => void;
  onSlot: (slot: PlacedSlot | null) => void;
  onMove: (source: Source, step: Node, slot: PlacedSlot) => void;
  onSpread: (source: Source, block: Block) => void;
  onNear: (near: (x: number, y: number) => PlacedSlot | null) => void;
  guide?: {rows: GuideRow[]; step?: Node; parents: Node[]};
  details: Details;
  about: string;
  chosen?: string;
  onDetails?: (source: Source, step: Node) => void;
  run?: Run;
}

function FrameBox({frame: {inside, x, y, width, height}, onOpen, onClose}: {frame: Frame; onOpen: () => void; onClose: () => void}) {
  const hold = (event: {stopPropagation: () => void}) => event.stopPropagation();
  return (
    <div className="flow-frame" style={{left: x, top: y, width, height}}>
      <div className="flow-frame-head">
        <Icon name="piece" size={12} color={COLORS.area} />
        <span className="strong flow-title">{inside.title}</span>
        <span className="flow-raw">{inside.about}</span>
        <div className="grow" />
        <button className="tool-button" onPointerDown={hold} onClick={onOpen}>
          <Icon name="exit" size={12} color={COLORS.quiet} />
        </button>
        <button className="tool-button" onPointerDown={hold} onClick={onClose}>
          <Icon name="up" size={11} color={COLORS.quiet} />
        </button>
      </div>
    </div>
  );
}

const namesIn = (steps: Node[]) => steps.flatMap(({kind, name = "", parts}) => (name !== "" ? [titleOf(name)] : parts.filter((part) => part.kind === "binding").map((part) => part.name!)));

function GroupCard({group: {kind, steps, open, x, y, height}, onTurn}: {group: PlacedGroup; onTurn: () => void}) {
  const {title, icon, color} = GROUPS[kind];
  const canTurn = kind !== "values";
  return (
    <div className={canTurn ? "flow-card flow-setup" : "flow-card"} style={{left: x, top: y, width: CARD, height}} onPointerDown={(event) => event.stopPropagation()} onClick={canTurn ? onTurn : undefined}>
      <div className="flow-head flow-group-head" style={{height: LINE}}>
        <div className="flow-tile small" style={{background: color}}>
          <Icon name={icon} size={11} color={ON_TILE} />
        </div>
        <span className="strong flow-title">{title}</span>
        <span className="flow-raw">{open ? "" : namesIn(steps).join(", ")}</span>
        <span className="tree-count">{steps.length}</span>
        {canTurn && <Icon name={open ? "closed" : "open"} size={9} color={COLORS.quiet} />}
      </div>
    </div>
  );
}

export default function Canvas({entry, source, project, pack, look, about, width, height, room, slot, aimed, dragging, origin, editsOf, onOpen, onSlot, onMove, onSpread, onNear, guide, details, chosen, onDetails, run}: Props) {
  const kept = useRef(NOTHING_TURNED);
  const [turns, setTurns] = useState(0);
  const turned = useMemo(() => (kept.current = followed(kept.current, project.sources)), [project, turns]);
  const setTurned = (next: Turned) => {
    kept.current = next;
    setTurns(turns + 1);
  };
  const box = useRef<CrElement>(null);
  const [band, setBand] = useState(0);
  const [moved, setMoved] = useState<{step: Node; slot: PlacedSlot | null} | null>(null);
  const detailsOf = (step: Node, at: Place) => turned.details.get(keyOf(step, at)) ?? NONE;
  const insideOf = (step: Node, at: Place): Inside | undefined => {
    const key = keyOf(step, at);
    const target = turned.inside.has(key) ? project.insideOf(at.source, step) : undefined;
    if (target === undefined) return undefined;
    const {node, parents} = target;
    const title = project.nameOf(target);
    return {title, about: target.source === at.source ? "" : target.source.name, block: node.blocks[0]!, node, parents, place: {source: target.source, path: key}};
  };
  const above = [...entry.parents, ...(entry.node === undefined ? [] : [entry.node])];
  const scopeOf = (step: Node, at: Place, parents: Node[]) => scopeAt(at.source, parents, step.code[0], project, pack);
  const isGuided = guide !== undefined;
  const keyIn = (step: Node, at: Place) => stepKey(at.source, step) ?? "";
  const isCoded = (step: Node, at: Place) => step.kind === "note" || step.kind.startsWith("unread") || turned.coded.has(keyOf(step, at));
  const turnCode = (step: Node, at: Place) => setTurned({...turned, coded: toggled(turned.coded, keyOf(step, at))});
  const start = isGuided ? GUIDED_START : START;
  const startHeight = start.height + (guide === undefined || guide.rows.length === 0 ? 0 : guide.rows.length * GUIDE_ROW + CARD_FOOT);
  const drawing = useMemo(
    () =>
      drawFlow(entry.block, {source, path: ""}, above, {
        rowsOf: (step, at) => rowsOf(step, detailsOf(step, at), pack, (call) => project.resolve(at.source, call)?.node),
        isOpen: (step, at) => detailsOf(step, at).has(""),
        wordsOf: (step) => workWords(step, pack, project.heard),
        insideOf,
        listens: project.listens,
        isGroupOpen: (first, at) => turned.setups.has(keyOf(first, at)),
        guided: (step, at, parents) => {
          if (isCoded(step, at)) return undefined;
          const count = guideRows(step, scopeOf(step, at, parents)).length;
          return (step.note === undefined && details[keyIn(step, at)] === undefined ? 0 : NOTE) + (count === 0 ? 0 : count * GUIDE_ROW + CARD_FOOT);
        },
        checkWords: (check, at, parents) => wordsFor(check, scopeOf(check, at, parents)),
      }),
    [entry, source, turned, pack, project, details],
  );
  const turnInside = (step: Node, at: Place) => setTurned({...turned, inside: toggled(turned.inside, keyOf(step, at))});
  const isWide = drawing.width + MARGIN * 2 > width;
  const left = isWide ? MARGIN : (width - drawing.width) / 2;
  const top = MARGIN / 2 + startHeight + room;
  const paper = {width: isWide ? drawing.width + MARGIN * 2 : width, height: Math.max(height, top + drawing.height + MARGIN)};
  useEffect(() => {
    box.current!.scrollLeft = (paper.width - width) / 2;
  }, []);

  const near = (x: number, y: number) => {
    const {scrollLeft, scrollTop} = box.current!;
    const at = {x: x - origin.x - left + scrollLeft, y: y - origin.y - top + scrollTop};
    const far = (one: PlacedSlot) => Math.hypot(Math.max(0, Math.abs(one.x - at.x) - CARD / 2), one.y - at.y);
    const [best] = drawing.slots.toSorted((one, other) => far(one) - far(other));
    return best !== undefined && far(best) < NEAR ? best : null;
  };
  useEffect(() => onNear(near));

  const drag = (from: Source, step: Node) => (event: {clientX: number; clientY: number}) => {
    if (step.fixed === true) return;
    const {clientX, clientY} = event;
    let target: PlacedSlot | null = null;
    followPointer(
      event,
      (dx, dy) => {
        if (Math.hypot(dx, dy) < 5) return;
        target = near(clientX + dx, clientY + dy);
        setMoved({step, slot: target});
      },
      () => {
        setMoved(null);
        if (target !== null) onMove(from, step, target);
      },
    );
  };

  const marked = moved?.slot ?? slot;
  const seenFrom = (band - 1) * BAND;
  const seenTo = (band + 1) * BAND + height;
  const isSeen = (from: number, to: number) => to + top > seenFrom && from + top < seenTo;
  return (
    <div
      ref={box}
      className="flow-canvas"
      style={{width, height}}
      onScroll={({scrollTop}) => setBand(Math.floor(scrollTop / BAND))}
      onPointerDown={(event) => {
        const {scrollLeft, scrollTop} = box.current!;
        onSlot(null);
        followPointer(event, (dx, dy) => {
          box.current!.scrollLeft = scrollLeft - dx;
          box.current!.scrollTop = scrollTop - dy;
        });
      }}
    >
      <div className="flow-paper" style={paper}>
        <div className="flow-page" style={{left, top, width: drawing.width, height: drawing.height}}>
          <div className={isGuided ? "flow-start guided" : "flow-start"} style={{left: drawing.width / 2 - start.width / 2, top: 30 - startHeight, borderColor: look.color, width: start.width, height: startHeight}} onPointerDown={(event) => event.stopPropagation()}>
            <div className="flow-start-head" style={{height: start.height - 2}}>
              <Icon name={look.icon} size={15} color={look.color} />
              <div className="flow-start-words">
                <span className="strong">{look.title}</span>
                <span className="quiet">{about}</span>
              </div>
              {guide?.step !== undefined && (
                <button className="tool-button" onClick={() => editsOf(source).onRemove(guide.step!)}>
                  <Icon name="close" size={9} color={COLORS.quiet} />
                </button>
              )}
            </div>
            {guide !== undefined && guide.rows.length > 0 && <GuideRows rows={guide.rows} scope={scopeAt(source, guide.parents, guide.step?.code[0] ?? 0, project, pack)} aimed={aimed} seen={run?.seen} edits={editsOf(source)} />}
          </div>
          {drawing.frames.map((frame) => (
            <FrameBox key={frame.key} frame={frame} onOpen={() => onOpen({source: frame.inside.place.source, node: frame.inside.node, parents: []})} onClose={() => turnInside(frame.step, frame.place)} />
          ))}
          {drawing.panels.map(({key, title, color, x, y, width: wide, height: tall}) => (
            <div key={key} className="flow-panel" style={{left: x, top: y, width: wide, height: tall}}>
              <span style={{color}}>{title}</span>
            </div>
          ))}
          {drawing.groups.filter(({y, height: tall}) => isSeen(y, y + tall)).map((group) => (
            <GroupCard key={group.key} group={group} onTurn={() => setTurned({...turned, setups: toggled(turned.setups, keyOf(group.steps[0]!, group.place))})} />
          ))}
          {drawing.wires.filter((wire) => isSeen(heightOf(wire).from, heightOf(wire).to)).map((wire) => <WireLine key={wire.key} wire={wire} />)}
          {drawing.labels.filter(({y}) => isSeen(y, y)).map(({key, text: words, x, y}) => (
            <div key={key} className="flow-word" style={{left: x - 60, top: y - 9}}>
              <span>{words}</span>
            </div>
          ))}
          {drawing.cards.filter(({y, height: tall}) => isSeen(y, y + tall)).map((card) => {
            const {step, place: at} = card;
            const target = project.insideOf(at.source, step);
            if (!isCoded(step, at)) {
              const canShow = target !== undefined && !project.listens(step) && !(isGuided && isBuiltIn(target.node, pack));
              return (
                <GuideCard
                  key={card.key}
                  card={card}
                  look={stepLook(step, pack, project.ownTitle(at.source, step), project.heardBy(step))}
                  scope={scopeOf(step, at, card.parents)}
                  aimed={aimed}
                  dragged={moved?.step === step}
                  detail={details[keyIn(step, at)]}
                  chosen={chosen !== undefined && chosen === keyIn(step, at)}
                  onDetails={onDetails === undefined ? undefined : () => onDetails(at.source, step)}
                  inside={canShow ? turned.inside.has(keyOf(step, at)) : undefined}
                  run={at.source === source ? run : undefined}
                  edits={editsOf(at.source)}
                  onInside={() => turnInside(step, at)}
                  onCode={() => turnCode(step, at)}
                  onDrag={drag(at.source, step)}
                />
              );
            }
            return (
              <Card
                key={card.key}
                card={card}
                look={stepLook(step, pack, project.ownTitle(at.source, step), project.heardBy(step))}
                heard={project.heardBy(step) !== undefined}
                inside={turned.inside.has(keyOf(step, at))}
                aimed={aimed}
                dragged={moved?.step === step}
                target={target}
                edits={editsOf(at.source)}
                onTurn={(path) => setTurned({...turned, details: new Map(turned.details).set(keyOf(step, at), toggled(detailsOf(step, at), path))})}
                onInside={() => turnInside(step, at)}
                onPlain={turned.coded.has(keyOf(step, at)) ? () => turnCode(step, at) : undefined}
                onDrag={drag(at.source, step)}
              />
            );
          })}
          {drawing.ends && (
            <div className="flow-end" style={{left: drawing.width / 2 - 30, top: drawing.height - 30}}>
              <Icon name="stop" size={9} color={COLORS.remove} />
              End
            </div>
          )}
          {isGuided && entry.block.steps.length === 0 && (
            <div className="guide-hint" style={{left: drawing.width / 2 - 150, top: drawing.height + 8}}>
              <span className="strong">Now choose what happens</span>
              <span className="guide-note">Press the + above, then pick a block on the right</span>
            </div>
          )}
          {drawing.tidies.filter(({block, source: from, y}) => isSeen(y, y) && canSpread(from.text, block)).map(({key, source: from, block, x, y}) => (
            <button key={key} className="action small flow-tidy" style={{left: x, top: y}} onPointerDown={(event) => event.stopPropagation()} onClick={() => onSpread(from, block)}>
              Make room for steps
            </button>
          ))}
          {drawing.slots.filter(({y}) => isSeen(y, y)).map((one) => {
            const isOn = marked?.source === one.source && marked.at === one.at && marked.indent === one.indent;
            const look = ["flow-slot", isOn && "on", (dragging || moved !== null) && "offered", one.tight && "tight"].filter(Boolean).join(" ");
            return (
              <div key={one.key} className={look} style={{left: one.x - 9 - (one.tight ? CARD / 2 : 0), top: one.y - 9}} onPointerDown={(event) => event.stopPropagation()} onClick={() => onSlot(isOn ? null : one)}>
                <Icon name="add" size={10} color={isOn ? COLORS.white : COLORS.quiet} />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
