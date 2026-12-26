import {type ReactNode, useState} from "react";

import Icon, {COLORS} from "../controls/Icon";
import TextField from "../controls/TextField";
import type {Scope, SignBox} from "../flow/guide";
import {canBranch, CARD, codeLines, CODE_LINE, inlineRow, isText as isWritten, isValue, NOTE, type PlacedCard, ROW} from "../flow/layout";
import {type Look, valueLook} from "../flow/looks";
import {codeOf, FUNCTIONS, type Node, type Span} from "../flow/node";
import type {Hole} from "../flow/pack";
import type {Target} from "../flow/project";
import type {Row} from "../flow/rows";

const LABEL = 62;
const DEEPER = 12;
export const ON_TILE = "#14161a";

export interface CardEdits {
  onCode: (span: Span, code: string) => void;
  onValue: (value: Node, code: string) => void;
  onAim: (node: Node) => void;
  onAdd: (row: Row) => void;
  onRemovePart: (siblings: Node[], part: Node) => void;
  onOpen: (node: Node) => void;
  onBranch: (step: Node, isElse: boolean) => void;
  onRemove: (step: Node) => void;
  onExtract: (card: PlacedCard) => void;
  onPick: (node: Node, hole: Hole, scope: Scope) => void;
  onSign: (sign: SignBox, event: {clientX: number; clientY: number}) => void;
  onWrap: (node: Node, template: string, needs?: string[]) => void;
}

interface RowProps {
  row: Row;
  text: string;
  aimed: Node | null;
  edits: CardEdits;
  onTurn: () => void;
}

function RowLine({depth, children}: {depth: number; children: ReactNode}) {
  return (
    <div className="flow-part" style={{height: ROW, paddingLeft: 9 + depth * DEEPER}}>
      {children}
    </div>
  );
}

function ValueRow({row, text, aimed, edits, onTurn}: RowProps) {
  const {node, label, named, depth, siblings, open, opens} = row;
  const code = codeOf(text, node!);
  const isFlow = node!.kind === "function";
  const isLong = code.includes("\n");
  const {icon, color} = valueLook(node!.kind);
  return (
    <RowLine depth={depth}>
      {named !== undefined ? (
        <div className="flow-named" style={{width: LABEL + 14}}>
          <TextField value={codeOf(text, named)} onCommit={(next) => edits.onCode(named.code, next)} />
        </div>
      ) : (
        label !== "" && (
          <span className="flow-label" style={{width: LABEL}}>
            {label}
          </span>
        )
      )}
      <button className={aimed === node ? "flow-kind on" : "flow-kind"} onClick={() => edits.onAim(node!)}>
        <Icon name={icon} size={10} color={aimed === node ? COLORS.white : color} />
      </button>
      {isFlow && (
        <button className="action flow-open" onClick={() => edits.onOpen(node!)}>
          Open this flow
        </button>
      )}
      {!isFlow && isLong && <span className="flow-long">{`${code.split("\n")[0]} …`}</span>}
      {!isFlow && !isLong && <TextField value={code} onCommit={(next) => edits.onValue(node!, next)} />}
      {opens && (
        <button className="tool-button" onClick={onTurn}>
          <Icon name={open ? "closed" : "open"} size={9} color={COLORS.quiet} />
        </button>
      )}
      {siblings !== undefined && (
        <button className="tool-button" onClick={() => edits.onRemovePart(siblings, node!)}>
          <Icon name="close" size={8} color={COLORS.faint} />
        </button>
      )}
    </RowLine>
  );
}

function OtherRow({row: {sign, label, depth, ...row}, text, edits}: {row: Row; text: string; edits: CardEdits}) {
  if (sign === undefined) {
    return (
      <RowLine depth={depth}>
        <button className="link" onClick={() => edits.onAdd({label, depth, ...row})}>
          {label}
        </button>
      </RowLine>
    );
  }
  return (
    <RowLine depth={depth}>
      <span className="flow-label" style={{width: LABEL}}>
        {label}
      </span>
      <div className="flow-sign">
        <TextField value={text.slice(...sign.nameSpan!)} onCommit={(next) => edits.onCode(sign.nameSpan!, next)} />
      </div>
    </RowLine>
  );
}

function CodeText({text, onCommit}: {text: string; onCommit: (text: string) => void}) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? text;
  return (
    <textarea
      className="flow-code"
      style={{height: codeLines(shown) * CODE_LINE + 6}}
      value={shown}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => {
        setDraft(null);
        if (shown !== text) onCommit(shown);
      }}
    />
  );
}

interface Props {
  card: PlacedCard;
  look: Look;
  heard: boolean;
  inside: boolean;
  aimed: Node | null;
  dragged: boolean;
  target?: Target;
  edits: CardEdits;
  onTurn: (path: string) => void;
  onInside: () => void;
  onPlain?: () => void;
  onDrag: (event: {clientX: number; clientY: number}) => void;
}

export default function Card({card, look: {title, icon, color}, heard, inside, aimed, dragged, target, edits, onTurn, onInside, onPlain, onDrag}: Props) {
  const {step, group, detail, head, rows, open, x, y, height, place} = card;
  const {text} = place.source;
  const isText = isWritten(step);
  const isTall = group === undefined && detail !== "";
  const isFlow = FUNCTIONS.has(step.kind);
  const inline = open || isText || heard ? undefined : inlineRow(text, rows);
  const canOpen = !isText && (rows.length > 0 || canBranch(step));
  const isNamed = group === undefined || !isValue(step);
  const hold = (event: {stopPropagation: () => void}) => event.stopPropagation();
  const look = ["flow-card", dragged && "dragged", group !== undefined && "grouped"].filter(Boolean).join(" ");
  return (
    <div className={look} style={{left: x, top: y, width: CARD, height}} onPointerDown={hold}>
      <div className={step.fixed ? "flow-head" : "flow-head movable"} style={{height: head}} onPointerDown={onDrag}>
        {group === undefined ? (
          <div className="flow-tile" style={{background: color}}>
            <Icon name={icon} size={14} color={ON_TILE} />
          </div>
        ) : (
          <Icon name={icon} size={isNamed ? 13 : 10} color={isNamed ? color : COLORS.quiet} />
        )}
        <div className={isTall ? "flow-words tall" : "flow-words"}>
        {isNamed && (isTall || inline?.named === undefined) && <span className="strong flow-title">{title}</span>}
        {inline !== undefined && (
          <div className="flow-inline" onPointerDown={hold}>
            {inline.named !== undefined && (
              <>
                <div className="flow-named" style={{width: 86}}>
                  <TextField value={codeOf(text, inline.named)} onCommit={(next) => edits.onCode(inline.named!.code, next)} />
                </div>
                <span className="quiet">=</span>
              </>
            )}
            <TextField value={codeOf(text, inline.node!)} onCommit={(next) => edits.onValue(inline.node!, next)} />
          </div>
        )}
        {inline === undefined && (isTall || group !== undefined) && <span className="flow-raw">{detail}</span>}
        </div>
        <div className={isTall ? "flow-tools tall" : "flow-tools"}>
        {canOpen && (
          <button className="tool-button" onPointerDown={hold} onClick={() => onTurn("")}>
            <Icon name={open ? "closed" : "open"} size={9} color={COLORS.quiet} />
          </button>
        )}
        {target !== undefined && (
          <button className={inside ? "flow-into on" : "flow-into"} onPointerDown={hold} onClick={onInside}>
            <Icon name={inside ? "up" : "down"} size={11} color={inside ? COLORS.white : COLORS.area} />
          </button>
        )}
        {open && !step.fixed && !isFlow && (
          <button className="tool-button" onPointerDown={hold} onClick={() => edits.onExtract(card)}>
            <Icon name="piece" size={11} color={COLORS.quiet} />
          </button>
        )}
        {onPlain !== undefined && (
          <button className="tool-button" onPointerDown={hold} onClick={onPlain}>
            <Icon name="script" size={11} color={COLORS.white} />
          </button>
        )}
        {!step.fixed && (
          <button className="tool-button" onPointerDown={hold} onClick={() => edits.onRemove(step)}>
            <Icon name="close" size={9} color={COLORS.quiet} />
          </button>
        )}
        </div>
      </div>
      {step.note !== undefined && (
        <div className="flow-note" style={{height: NOTE}}>
          {step.note}
        </div>
      )}
      {isText && <CodeText text={codeOf(text, step)} onCommit={(next) => edits.onCode(step.code, next)} />}
      {open && !isText &&
        rows.map((row) =>
          row.node === undefined ? (
            <OtherRow key={row.key} row={row} text={text} edits={edits} />
          ) : (
            <ValueRow key={row.key} row={row} text={text} aimed={aimed} edits={edits} onTurn={() => onTurn(row.key)} />
          ),
        )}
      {open && canBranch(step) && (
        <RowLine depth={0}>
          <button className="link" onClick={() => edits.onBranch(step, false)}>
            Add another check
          </button>
          <button className="link" onClick={() => edits.onBranch(step, true)}>
            Add if not
          </button>
        </RowLine>
      )}
    </div>
  );
}
