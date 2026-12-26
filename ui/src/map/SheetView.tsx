import type {CrElement} from "@getcreact/creact";
import {type ReactNode, useMemo, useRef, useState} from "react";

import {followPointer} from "../controls/drag";
import {matcher} from "../controls/filter";
import Icon, {COLORS} from "../controls/Icon";
import Search from "../controls/Search";
import {ON_TILE} from "../editor/Card";
import {TALL, WIRE} from "../flow/layout";
import {fileTitle, isTestFile} from "../flow/outline";
import type {Pack} from "../flow/pack";
import type {Project, Source, Target} from "../flow/project";
import {type Box, isOver, PILL, type Sheet, type SheetFile, type SheetFlow, sheetOf} from "./sheet";

const HEAD = 52;
const FOOT = 30;
const PAD = 14;
const READABLE = 0.4;
const CLOSEST = 1.4;
const STEP = 1.4;
const CLICK = 5;
const BENDS = 20;
const DETAIL = 1.3;
const EDGE = 50;
const FAR = 2.5;
const NAMED = 6;
const UNLIT = "#2a2d33";
const ZOOMS = navigator.platform.toLowerCase().startsWith("mac") ? "pinch or hold ⌘ and scroll to zoom" : "hold Ctrl and scroll to zoom";
const FADED = "#3a3f48";

export interface Spot {
  scale: number;
  x: number;
  y: number;
}

interface Area {
  width: number;
  height: number;
}

function around({x, y, width, height}: Box, area: Area): Spot {
  const scale = Math.min(CLOSEST, (area.width - PAD * 2) / width, (area.height - PAD * 2) / height);
  return {scale, x: (area.width - width * scale) / 2 - x * scale, y: (area.height - height * scale) / 2 - y * scale};
}

const between = (value: number, room: number, taken: number) => (taken <= room ? (room - taken) / 2 : Math.max(room - taken, Math.min(0, value)));

const isSeen = ({x, y, width, height}: Box, {scale, x: left, y: top}: Spot, area: Area) =>
  (x + width) * scale + left > 0 && x * scale + left < area.width && (y + height) * scale + top > 0 && y * scale + top < area.height;

function FarPicture({file, scale, matches}: {file: SheetFile; scale: number; matches: (words: string) => boolean}) {
  const paths = file.flows.flatMap((flow) => {
    const isLit = matches(flow.words);
    return flow.fills.map(([color, d]) => ({key: `${flow.key} ${color}`, color: isLit ? color : UNLIT, d, x: flow.x, y: flow.y}));
  });
  return (
    <svg className="flow-wire" style={{left: 0, top: 0}} width={file.width * scale} height={file.height * scale} viewBox={`0 0 ${file.width} ${file.height}`} fill="none">
      {paths.map(({key, color, d, x, y}) => <path key={key} d={d} fill={color} transform={`translate(${x} ${y})`} />)}
    </svg>
  );
}

function FlowPicture({flow: {width, height, fills, bars, lines, frames}, scale}: {flow: SheetFlow; scale: number}) {
  return (
    <svg className="flow-wire" style={{left: 0, top: 0}} width={width * scale} height={height * scale} viewBox={`0 0 ${width} ${height}`} fill="none">
      {frames.map(({x, y, width: wide, height: tall}) => (
        <path key={`${x} ${y}`} d={`M${x} ${y}h${wide}v${tall}h${-wide}z`} fill="#1d1f24" stroke="#33373f" strokeWidth={1.2} />
      ))}
      <path d={lines} stroke={WIRE} strokeWidth={1.6} fill="none" />
      {fills.map(([color, d]) => <path key={color} d={d} fill={scale >= READABLE ? "#25282e" : color} />)}
      {scale >= READABLE && bars.map(([color, d]) => <path key={color} d={d} fill={color} />)}
    </svg>
  );
}

function FlowWords({flow, scale, seen}: {flow: SheetFlow; scale: number; seen: (box: Box) => boolean}) {
  const cards = flow.cards.filter((card) => seen({...card, x: card.x + flow.x, y: card.y + flow.y}));
  const frames = flow.frames.filter((frame) => frame.title !== "" && seen({...frame, x: frame.x + flow.x, y: frame.y + flow.y}));
  const labels = flow.labels.filter(({x, y}) => seen({x: x + flow.x, y: y + flow.y, width: 0, height: 0}));
  return (
    <>
      {labels.map(({key, text, x, y}) => (
        <div key={key} className="flow-word" style={{left: (x - 60) * scale, top: (y - 9) * scale, width: 120 * scale, height: 18 * scale, fontSize: 11 * scale}}>
          <span style={{padding: `${scale}px ${9 * scale}px`}}>{text}</span>
        </div>
      ))}
      {frames.map(({x, y, title, color}) => (
        <span key={`${x} ${y} frame`} className="flow-sheet-frame" style={{left: (x + 10) * scale, top: (y + 6) * scale, fontSize: 11 * scale, color}}>
          {title}
        </span>
      ))}
      {cards.map(({x, y, width, icon, color, title, text, isLine, head}) => (
        <div key={`${x} ${y} ${isLine}`} className="flow-sheet-card" style={{left: x * scale, top: y * scale, width: width * scale, height: head * scale, paddingLeft: (isLine ? 12 : 14.5) * scale, gap: 13 * scale, fontSize: 13 * scale}}>
          {title !== "" && <Icon name={icon} size={13 * scale} color={isLine ? color : ON_TILE} />}
          <div className={head === TALL ? "flow-words tall" : "flow-words"} style={{gap: (head === TALL ? 2 : 7) * scale}}>
            <span className="flow-title">{title}</span>
            <span className="flow-sheet-text" style={{fontSize: 12 * scale}}>{text}</span>
          </div>
        </div>
      ))}
    </>
  );
}

function NearFlows({file, spot, area}: {file: SheetFile; spot: Spot; area: Area}) {
  const {scale} = spot;
  const seen = (box: Box) => isSeen({...box, x: box.x + file.x, y: box.y + file.y}, spot, area);
  return (
    <>
      {file.flows.filter(seen).map((flow) => (
        <div key={flow.key} className="flow-sheet-flow" style={{left: flow.x * scale, top: flow.y * scale, width: flow.width * scale, height: flow.height * scale}}>
          <FlowPicture flow={flow} scale={scale} />
          {scale >= READABLE && <FlowWords flow={flow} scale={scale} seen={seen} />}
          <div className="flow-sheet-name" style={{left: 0, top: 0, width: flow.width * scale, height: PILL * scale, gap: 7 * scale}}>
            <Icon name={flow.icon} size={16 * scale} color={flow.color} />
            <span className="strong" style={{fontSize: (scale >= READABLE ? 20 : 34) * scale}}>{flow.title}</span>
          </div>
        </div>
      ))}
    </>
  );
}

function FileBox({file, scale, title, border, changed, children}: {file: SheetFile; scale: number; title: number; border: string; changed: boolean; children: ReactNode}) {
  return (
    <div className="flow-sheet-file" style={{left: file.x * scale, top: file.y * scale, width: file.width * scale, height: file.height * scale, borderColor: border, opacity: border === FADED ? 0.3 : 1}}>
      <div className="flow-sheet-title" style={{height: title * scale, fontSize: Math.min(30, title * scale * 0.6), paddingLeft: Math.max(5, EDGE * scale)}}>
        {file.title}
        {changed && <div className="app-unsaved" />}
      </div>
      {children}
    </div>
  );
}

function linkPath(from: Box, to: Box) {
  const isBeside = Math.abs(to.x + to.width / 2 - from.x - from.width / 2) > Math.abs(to.y + to.height / 2 - from.y - from.height / 2);
  const isAfter = isBeside ? to.x >= from.x : to.y >= from.y;
  const [startX, endX] = isBeside ? [from.x + (isAfter ? from.width : 0), to.x + (isAfter ? 0 : to.width)] : [from.x + from.width / 2, to.x + to.width / 2];
  const [startY, endY] = isBeside ? [from.y + from.height / 2, to.y + to.height / 2] : [from.y + (isAfter ? from.height : 0), to.y + (isAfter ? 0 : to.height)];
  const points = Array.from({length: BENDS + 1}, (_, at) => {
    const part = at / BENDS;
    const eased = part * part * (3 - 2 * part);
    const [across, down] = isBeside ? [part, eased] : [eased, part];
    return `${(startX + (endX - startX) * across).toFixed(0)} ${(startY + (endY - startY) * down).toFixed(0)}`;
  });
  return `M${points.join("L")}`;
}

function FileLinks({sheet: {files, uses, width, height}, scale, hovered}: {sheet: Sheet; scale: number; hovered: SheetFile}) {
  const used = files.filter(({source}) => uses.get(hovered.source)!.has(source)).map((file) => ({file, color: COLORS.arrival}));
  const users = files.filter(({source}) => uses.get(source)!.has(hovered.source)).map((file) => ({file, color: COLORS.path}));
  return (
    <svg className="flow-wire" style={{left: 0, top: 0}} width={width * scale} height={height * scale} viewBox={`0 0 ${width} ${height}`} fill="none">
      {[...used, ...users].map(({file, color}) => <path key={`${color} ${file.source.name}`} d={linkPath(hovered, file)} stroke={color} strokeWidth={1.6 / scale} fill="none" />)}
    </svg>
  );
}

function namesOf(sources: Source[]) {
  const names = sources.map(fileTitle);
  return names.length <= NAMED ? names.join(", ") : `${names.slice(0, NAMED).join(", ")} and ${names.length - NAMED} more`;
}

function aboutFile({source, title}: SheetFile, uses: Sheet["uses"]) {
  const used = [...uses.get(source)!];
  const users = [...uses].filter(([, own]) => own.has(source)).map(([user]) => user);
  return [title, used.length > 0 && `uses ${namesOf(used)} (green)`, users.length > 0 && `used by ${namesOf(users)} (orange)`].filter(Boolean).join("   ");
}

function borderOf(file: SheetFile, hovered: SheetFile | undefined, uses: Sheet["uses"]) {
  if (hovered === undefined) return file.color;
  if (hovered.source === file.source) return COLORS.white;
  if (uses.get(hovered.source)!.has(file.source)) return COLORS.arrival;
  return uses.get(file.source)!.has(hovered.source) ? COLORS.path : FADED;
}

interface Props {
  simple: boolean;
  project: Project;
  pack: Pack;
  title: string;
  width: number;
  height: number;
  unsaved: ReadonlySet<string>;
  spot: Spot | null;
  onSpot: (spot: Spot | null) => void;
  onOpen: (target: Target) => void;
  onFile: (name: string) => void;
  onList: () => void;
}

export default function SheetView({simple, project, pack, title, width, height, unsaved, spot: kept, onSpot, onOpen, onFile, onList}: Props) {
  const [words, setWords] = useState("");
  const [hovered, setHovered] = useState<SheetFile | undefined>(undefined);
  const box = useRef<CrElement>(null);
  const area = {width, height: height - HEAD - FOOT};
  const sheet = useMemo(() => sheetOf(project, pack, isTestFile, area, simple), [project, pack, simple]);
  const whole = {x: 0, y: 0, width: sheet.width, height: sheet.height};
  const all = around(whole, area);
  const spot = kept ?? all;
  const matches = matcher(words);
  const isFar = all.scale < READABLE && spot.scale < all.scale * FAR;
  const drawnAt = all.scale;
  const pictures = useMemo(() => new Map(sheet.files.map((file) => [file, <FarPicture key="far" file={file} scale={drawnAt} matches={matches} />])), [sheet, drawnAt, words]);
  const far = useMemo(
    () => sheet.files.map((file) => <FileBox key={file.source.name} file={file} scale={drawnAt} title={sheet.title} border={file.flows.some(({words: own}) => matches(own)) ? borderOf(file, hovered, sheet.uses) : FADED} changed={unsaved.has(file.source.name)}>{pictures.get(file)}</FileBox>),
    [sheet, pictures, hovered, unsaved.size],
  );
  const headsAt = (scale: number) =>
    sheet.groups.map(({title: name, x, y, height: tall}) => (
      <div key={name} className="flow-sheet-group" style={{left: x * scale, top: y * scale, height: tall * scale, fontSize: Math.min(34, tall * scale * 0.5)}}>
        {name}
      </div>
    ));

  const step = DETAIL ** Math.ceil(Math.log(spot.scale) / Math.log(DETAIL));
  const half = {width: area.width / step / 2, height: area.height / step / 2};
  const column = Math.floor(-spot.x / spot.scale / half.width);
  const row = Math.floor(-spot.y / spot.scale / half.height);
  const near = useMemo(() => {
    if (isFar) return null;
    const seen: Spot = {scale: step, x: -column * half.width * step, y: -row * half.height * step};
    const window = {width: area.width * (DETAIL + 0.5), height: area.height * (DETAIL + 0.5)};
    const files = sheet.files.filter((file) => isSeen(file, seen, window));
    return (
      <>
        {headsAt(step)}
        {files.map((file) => (
          <FileBox key={file.source.name} file={file} scale={step} title={sheet.title} border={file.color} changed={unsaved.has(file.source.name)}>
            <NearFlows file={file} spot={seen} area={window} />
          </FileBox>
        ))}
      </>
    );
  }, [sheet, isFar, step, column, row, area.width, area.height, unsaved.size]);

  const placeOf = ({clientX, clientY}: {clientX: number; clientY: number}) => {
    const {left, top} = box.current!.getBoundingClientRect();
    return {x: clientX - left, y: clientY - top};
  };
  const zoom = (by: number, x: number, y: number) => {
    const scale = Math.max(all.scale, Math.min(CLOSEST, spot.scale * by));
    if (scale === all.scale) return onSpot(null);
    const change = scale / spot.scale;
    onSpot({scale, x: x - (x - spot.x) * change, y: y - (y - spot.y) * change});
  };
  const pan = (across: number, down: number) => {
    if (kept === null) return;
    const sizeAt = (length: number) => (length + EDGE * 2) * spot.scale;
    const edge = EDGE * spot.scale;
    onSpot({scale: spot.scale, x: between(spot.x - edge - across, area.width, sizeAt(sheet.width)) + edge, y: between(spot.y - edge - down, area.height, sizeAt(sheet.height)) + edge});
  };
  const fileAt = (x: number, y: number) => sheet.files.find((file) => isOver(file, (x - spot.x) / spot.scale, (y - spot.y) / spot.scale));
  const press = (x: number, y: number) => {
    const file = fileAt(x, y);
    if (file === undefined) return;
    if (spot.scale < READABLE && spot.scale < around(file, area).scale * 0.95) return onSpot(around(file, area));
    const flow = file.flows.find((one) => isOver(one, (x - spot.x) / spot.scale - file.x, (y - spot.y) / spot.scale - file.y));
    if (flow === undefined) return;
    if (spot.scale < READABLE) return onSpot(around({...flow, x: flow.x + file.x, y: flow.y + file.y}, area));
    if (flow.target === undefined) onFile(file.source.name);
    else onOpen(flow.target);
  };

  return (
    <div className={simple ? "flow-map plain" : "flow-map"} style={{width, height}}>
      <div className="flow-map-head" style={{height: HEAD}}>
        <span className="strong flow-map-name">{`All of ${title}`}</span>
        <button className="action" onClick={onList}>
          Show as a list
        </button>
        <button className="action" disabled={kept === null} onClick={() => onSpot(null)}>
          Show everything
        </button>
        <button className="action" onClick={() => zoom(1 / STEP, width / 2, area.height / 2)}>
          Further
        </button>
        <button className="action" onClick={() => zoom(STEP, width / 2, area.height / 2)}>
          Closer
        </button>
        <div className="flow-map-search">
          <Search hint="Light up what matches, such as shop" value={words} onChange={setWords} />
        </div>
      </div>
      <div
        ref={box}
        className="flow-sheet"
        style={area}
        onWheel={(event) => {
          if (!event.ctrlKey && !event.metaKey) return pan(event.deltaX, event.deltaY);
          const {x, y} = placeOf(event);
          zoom(Math.exp(Math.max(-0.4, Math.min(0.4, -event.deltaY * 0.01))), x, y);
        }}
        onPointerMove={(event) => {
          const {x, y} = placeOf(event);
          const next = fileAt(x, y);
          if (next !== hovered) setHovered(next);
        }}
        onPointerDown={(event) => {
          const from = spot;
          const {x, y} = placeOf(event);
          let isMoving = false;
          followPointer(
            event,
            (dx, dy) => {
              isMoving ||= Math.hypot(dx, dy) > CLICK;
              if (isMoving) onSpot({...from, x: from.x + dx, y: from.y + dy});
            },
            () => {
              if (!isMoving) press(x, y);
            },
          );
        }}
      >
        {isFar ? (
          <div className="flow-page" style={{left: spot.x, top: spot.y, width: sheet.width * drawnAt, height: sheet.height * drawnAt, transform: `scale(${spot.scale / drawnAt})`, transformOrigin: "0 0"}}>
            {headsAt(drawnAt)}
            {far}
            {hovered !== undefined && <FileLinks sheet={sheet} scale={drawnAt} hovered={hovered} />}
          </div>
        ) : (
          <div className="flow-page" style={{left: spot.x, top: spot.y, width: sheet.width * step, height: sheet.height * step, transform: `scale(${spot.scale / step})`, transformOrigin: "0 0"}}>
            {near}
          </div>
        )}
      </div>
      <div className="flow-sheet-foot" style={{height: FOOT}}>
        <span>{hovered === undefined ? "The gold file is where it starts. Point at a file to see which files it works with." : aboutFile(hovered, sheet.uses)}</span>
        <div className="grow" />
        <span className="quiet">{spot.scale < READABLE ? `Click to go closer, ${ZOOMS}, scroll or drag to move` : `Click a flow to open it, ${ZOOMS}`}</span>
      </div>
    </div>
  );
}
