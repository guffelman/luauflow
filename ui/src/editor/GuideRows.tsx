import {useState} from "react";

import Icon, {COLORS} from "../controls/Icon";
import TextField from "../controls/TextField";
import {CHECK, type GuideRow, isUnset, type Scope, shownText, type SignBox, wordsFor, writtenText} from "../flow/guide";
import {GUIDE_ROW} from "../flow/layout";
import {codeOf, type Node} from "../flow/node";
import {type Hole, type Pack, subjectOf} from "../flow/pack";
import {type Seen, valueOf} from "../flow/run";
import type {CardEdits} from "./Card";

const VARIABLE: Hole = {title: "What do you want to set?", kind: "variable"};
const PLAIN = /^-?[\d.]+$/;

interface RowProps<Row> {
  row: Row;
  scope: Scope;
  aimed: Node | null;
  seen?: Seen;
  edits: CardEdits;
  onElse?: () => void;
}

function Sign({sign, edits}: {sign: SignBox; edits: CardEdits}) {
  const chosen = sign.options.find(({code}) => code === sign.chosen);
  return (
    <button className="guide-sign" onClick={(event) => edits.onSign(sign, event)}>
      <span>{chosen?.title ?? sign.chosen}</span>
      <Icon name="closed" size={8} color={COLORS.quiet} />
    </button>
  );
}

function NumberBox({code, hole: {unit = ""}, pack, onChange}: {code: string; hole: Hole; pack: Pack; onChange: (code: string) => void}) {
  const [draft, setDraft] = useState<string | null>(null);
  const measure = pack.units[unit];
  const {per, step} = measure ?? {per: 1, step: 1};
  const value = Number(code) / per;
  const set = (next: number) => onChange(String(per === 1 ? next : Math.round(next * per)));
  const commit = () => {
    setDraft(null);
    if (draft !== null && PLAIN.test(draft) && Number(draft) !== value) set(Number(draft));
  };
  return (
    <div className="guide-number">
      <button className="tool-button" onClick={() => set(Math.max(0, value - step))}>
        <span>−</span>
      </button>
      <input
        className="input"
        value={draft ?? String(value)}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") commit();
        }}
      />
      <button className="tool-button" onClick={() => set(value + step)}>
        <span>+</span>
      </button>
      {measure !== undefined && <span className="guide-unit">{value === 1 ? measure.one : measure.many}</span>}
    </div>
  );
}

function YesNo({code, onChange}: {code: string; onChange: (code: string) => void}) {
  return (
    <div className="guide-yes">
      <button className={code === "true" ? "action on" : "action"} onClick={() => onChange("true")}>
        Yes
      </button>
      <button className={code === "false" ? "action on" : "action"} onClick={() => onChange("false")}>
        No
      </button>
    </div>
  );
}

function Now({node, seen}: {node: Node; seen?: Seen}) {
  const value = seen === undefined ? undefined : valueOf(seen, node);
  return value === undefined ? null : <span className="flow-now">{value}</span>;
}

const capital = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);

function ValueBox({node, hole, scope, aimed, edits}: {node: Node; hole: Hole; scope: Scope; aimed: Node | null; edits: CardEdits}) {
  const code = codeOf(scope.source.text, node);
  const hasChoices = scope.pack.choices[hole.kind] !== undefined;
  const isNumber = node.kind === "number" && !hasChoices && PLAIN.test(code);
  const isText = (node.kind === "text" && !hasChoices && code.startsWith('"')) || node.kind === "filled text";
  const pick = () => edits.onPick(node, hole, scope);
  const isMissing = isUnset(node) || (hole === CHECK && code === "true");
  const isYesNo = node.kind === "yes or no" && !isMissing;
  if (isNumber || isText || isYesNo) {
    return (
      <>
        {isNumber && <NumberBox code={code} hole={hole} pack={scope.pack} onChange={(next) => edits.onValue(node, next)} />}
        {isText && <TextField value={shownText(node, scope)} onCommit={(next) => edits.onValue(node, writtenText(next, node, scope))} />}
        {isYesNo && <YesNo code={code} onChange={(next) => edits.onValue(node, next)} />}
        <button className={aimed === node ? "flow-kind on" : "flow-kind"} onClick={pick}>
          <Icon name="search" size={10} color={aimed === node ? COLORS.white : COLORS.quiet} />
        </button>
      </>
    );
  }
  const look = ["guide-value", aimed === node && "on", isMissing && "missing"].filter(Boolean).join(" ");
  const words = wordsFor(node, scope, hole);
  return (
    <button className={look} onClick={pick}>
      <span className="guide-words">{isMissing ? "Choose one" : capital(words)}</span>
      <Icon name="open" size={8} color={COLORS.quiet} />
    </button>
  );
}

function Row({row, scope, aimed, seen, edits, onElse}: RowProps<GuideRow>) {
  switch (row.type) {
    case "what": {
      const {icon, color} = subjectOf(scope.pack, row.topic);
      return (
        <button className={aimed === row.node ? "guide-value what on" : "guide-value what"} onClick={() => edits.onPick(row.node, VARIABLE, scope)}>
          <Icon name={icon} size={12} color={color} />
          <span className="guide-words">{capital(row.title)}</span>
          <Now node={row.target} seen={seen} />
          <Icon name="closed" size={8} color={COLORS.quiet} />
        </button>
      );
    }
    case "name":
      return (
        <>
          <span className="guide-label">Name</span>
          <TextField value={codeOf(scope.source.text, row.node)} onCommit={(next) => edits.onCode(row.node.code, next)} />
        </>
      );
    case "joint":
      return (
        <>
          <Sign sign={row.sign} edits={edits} />
          <div className="grow" />
          <button className="link" onClick={() => edits.onCode(row.node.code, codeOf(scope.source.text, (row.node.kind === "group" ? row.node.parts[0]! : row.node).parts[0]!))}>
            Remove the next check
          </button>
        </>
      );
    case "checks":
      return (
        <>
          <button className="link" onClick={() => edits.onWrap(row.node, "$ and true")}>
            Add another check
          </button>
          <div className="grow" />
          {onElse !== undefined && (
            <button className="link" onClick={onElse}>
              Add otherwise
            </button>
          )}
        </>
      );
    case "value":
      return (
        <>
          {row.label !== "" && <span className="guide-label">{row.label}</span>}
          {row.sign !== undefined && <Sign sign={row.sign} edits={edits} />}
          <ValueBox node={row.node} hole={row.hole} scope={scope} aimed={aimed} edits={edits} />
          <Now node={row.node} seen={seen} />
        </>
      );
  }
}

export default function GuideRows({rows, scope, aimed, seen, edits, onElse}: {rows: GuideRow[]; scope: Scope; aimed: Node | null; seen?: Seen; edits: CardEdits; onElse?: () => void}) {
  return rows.map((row) => (
    <div key={row.key} className="guide-row" style={{height: GUIDE_ROW}}>
      <Row row={row} scope={scope} aimed={aimed} seen={seen} edits={edits} onElse={onElse} />
    </div>
  ));
}
