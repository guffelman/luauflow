import {type ReactNode, useState} from "react";

import {type Type, typeOf, typesIn} from "../flow/own";
import {type Hole, type Pack, startOf} from "../flow/pack";

export function Field({label, note, children}: {label: string; note?: string; children: ReactNode}) {
  return (
    <div className="flow-detail-field">
      <span className="strong">{label}</span>
      {note !== undefined && <span className="guide-note">{note}</span>}
      {children}
    </div>
  );
}

export function WordsArea({value, hint, onCommit}: {value: string; hint: string; onCommit: (value: string) => void}) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    setDraft(null);
    if (draft !== null && draft.trim() !== value) onCommit(draft.trim());
  };
  return <textarea className="flow-detail-words" placeholder={hint} value={draft ?? value} onChange={(event) => setDraft(event.target.value)} onBlur={commit} />;
}

export function TypeChips({chosen, pack, onPick}: {chosen?: Hole; pack: Pack; onPick: (type: Type) => void}) {
  const own = chosen === undefined ? undefined : typeOf(chosen, pack);
  return (
    <div className="flow-topic-chips">
      {typesIn(pack).map((type) => (
        <button key={type.title} className={type.title === own?.title ? "flow-topic-chip on" : "flow-topic-chip"} onClick={() => onPick(type)}>
          {type.title}
        </button>
      ))}
    </div>
  );
}

export const holeWith = (hole: Hole, {kind, unit}: Type, pack: Pack): Hole => ({...hole, kind, unit, start: startOf(kind, pack)});
