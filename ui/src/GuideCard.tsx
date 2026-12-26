import {type CardEdits, ON_TILE} from "./Card";
import type {Detail} from "./details";
import {builtInOf, callFor, guideRows, guideTitle, type Scope} from "./guide";
import GuideRows from "./GuideRows";
import Icon, {COLORS} from "./Icon";
import {subjectOf} from "./pack";
import {CARD, NOTE, type PlacedCard} from "./layout";
import type {Look} from "./looks";
import type {Node} from "./node";

interface Props {
  card: PlacedCard;
  look: Look;
  scope: Scope;
  aimed: Node | null;
  dragged: boolean;
  inside?: boolean;
  detail?: Detail;
  chosen: boolean;
  onDetails?: () => void;
  edits: CardEdits;
  onInside: () => void;
  onCode: () => void;
  onDrag: (event: {clientX: number; clientY: number}) => void;
}

export default function GuideCard({card: {step, x, y, height, head, group}, look: own, scope, aimed, dragged, inside, detail, chosen, onDetails, edits, onInside, onCode, onDrag}: Props) {
  const topic = builtInOf(step, scope.pack)?.topic ?? (step.kind === "call" ? callFor(step, scope)?.topic : undefined);
  const type = guideTitle(step, scope);
  const about = [detail?.title === undefined ? undefined : type, detail?.about ?? step.note].filter((one) => one !== undefined).join(". ");
  const {icon, color} = topic === undefined ? own : subjectOf(scope.pack, topic);
  const hold = (event: {stopPropagation: () => void}) => event.stopPropagation();
  const look = ["flow-card", dragged && "dragged", group !== undefined && "grouped", chosen && "chosen"].filter(Boolean).join(" ");
  const hasElse = step.kind === "if" && step.blocks.length > step.parts.length;
  return (
    <div className={look} style={{left: x, top: y, width: CARD, height}} onPointerDown={hold}>
      <div className={step.fixed ? "flow-head" : "flow-head movable"} style={{height: head}} onPointerDown={onDrag}>
        <div className={group === undefined ? "flow-tile" : "flow-tile small"} style={{background: color}}>
          <Icon name={icon} size={group === undefined ? 14 : 11} color={ON_TILE} />
        </div>
        <span className="strong flow-title">{detail?.title ?? type}</span>
        <div className="grow" />
        {inside !== undefined && (
          <button className="link" onPointerDown={hold} onClick={onInside}>
            {inside ? "Hide steps" : "Show steps"}
          </button>
        )}
        {step.kind === "if" && step.parts.length > 1 && !hasElse && (
          <button className="link" onPointerDown={hold} onClick={() => edits.onBranch(step, true)}>
            Add otherwise
          </button>
        )}
        {onDetails !== undefined && (
          <button className="tool-button" onPointerDown={hold} onClick={onDetails}>
            <Icon name="info" size={11} color={COLORS.faint} />
          </button>
        )}
        <button className="tool-button" onPointerDown={hold} onClick={onCode}>
          <Icon name="script" size={11} color={COLORS.faint} />
        </button>
        {!step.fixed && (
          <button className="tool-button" onPointerDown={hold} onClick={() => edits.onRemove(step)}>
            <Icon name="close" size={9} color={COLORS.quiet} />
          </button>
        )}
      </div>
      {about !== "" && (
        <div className="flow-note" style={{height: NOTE}}>
          {about}
        </div>
      )}
      <GuideRows rows={guideRows(step, scope)} scope={scope} aimed={aimed} edits={edits} onElse={hasElse ? undefined : () => edits.onBranch(step, true)} />
    </div>
  );
}
