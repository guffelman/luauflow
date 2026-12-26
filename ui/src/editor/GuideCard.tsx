import Icon, {COLORS} from "../controls/Icon";
import type {Detail} from "../flow/details";
import {builtInOf, callFor, guideRows, guideTitle, type Scope} from "../flow/guide";
import {CARD, NOTE, type PlacedCard} from "../flow/layout";
import type {Look} from "../flow/looks";
import type {Node} from "../flow/node";
import {subjectOf} from "../flow/pack";
import {type Run, valueOf} from "../flow/run";
import {type CardEdits, ON_TILE} from "./Card";
import GuideRows from "./GuideRows";
import {useLit} from "./useLit";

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
  run?: Run;
  edits: CardEdits;
  onInside: () => void;
  onCode: () => void;
  onDrag: (event: {clientX: number; clientY: number}) => void;
}

export default function GuideCard({card: {step, x, y, height, head, group}, look: own, scope, aimed, dragged, inside, detail, chosen, onDetails, run, edits, onInside, onCode, onDrag}: Props) {
  const topic = builtInOf(step, scope.pack)?.topic ?? (step.kind === "call" ? callFor(step, scope)?.topic : undefined);
  const type = guideTitle(step, scope);
  const about = [detail?.title === undefined ? undefined : type, detail?.about ?? step.note].filter((one) => one !== undefined).join(". ");
  const {icon, color} = topic === undefined ? own : subjectOf(scope.pack, topic);
  const count = run?.seen.steps.get(step.code[0]) ?? 0;
  const isLit = useLit(count);
  const isMarked = run?.marked === step.code[0];
  const isPaused = run?.seen.paused === step.code[0];
  const check = step.kind === "if" && step.parts.length > 0 ? step.parts[0]! : undefined;
  const answer = run === undefined || check === undefined ? undefined : valueOf(run.seen, check);
  const hold = (event: {stopPropagation: () => void}) => event.stopPropagation();
  const look = ["flow-card", dragged && "dragged", group !== undefined && "grouped", chosen && "chosen", run !== undefined && count === 0 && "unrun", isLit && "lit", isPaused && "paused"].filter(Boolean).join(" ");
  const hasElse = step.kind === "if" && step.blocks.length > step.parts.length;
  return (
    <div className={look} style={{left: x, top: y, width: CARD, height}} onPointerDown={hold}>
      {(answer !== undefined || isPaused) && (
        <div className="flow-verdict">
          {isPaused && <span className="flow-chip paused">Stopped here</span>}
          {answer !== undefined && <span className={answer === "yes" ? "flow-chip yes" : "flow-chip no"}>{answer === "yes" ? "Yes" : "No"}</span>}
          {answer !== undefined && answer !== "yes" && (
            <button className="flow-chip force" onPointerDown={hold} onClick={() => run!.onForce(check!.code)}>
              Say yes once
            </button>
          )}
        </div>
      )}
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
        {run !== undefined && (
          <button className={isMarked ? "flow-mark on" : "flow-mark"} onPointerDown={hold} onClick={() => run.onMark(isMarked ? null : step.code[0])}>
            <div className="flow-mark-dot" />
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
      <GuideRows rows={guideRows(step, scope)} scope={scope} aimed={aimed} seen={run?.seen} edits={edits} onElse={hasElse ? undefined : () => edits.onBranch(step, true)} />
    </div>
  );
}
