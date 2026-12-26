import {useState} from "react";

import Icon, {COLORS} from "../controls/Icon";
import NameField from "../controls/NameField";
import TextField from "../controls/TextField";
import type {Detail} from "../flow/details";
import {typeOf} from "../flow/own";
import type {Hole, Pack, Topic} from "../flow/pack";
import {Field, holeWith, TypeChips, WordsArea} from "./Fields";

export interface Sharing {
  state: "new" | "same" | "changed";
  problem: string;
  onSave: () => void;
  onUse?: () => void;
}

export interface Parts {
  holes: [string, Hole][];
  topic: Topic;
  gives?: Hole;
  sharing: Sharing;
  onAdd: (words: string) => void;
  onHole: (name: string, hole: Hole) => void;
  onDrop: (name: string) => void;
  onGives: (hole?: Hole) => void;
  onRemove?: () => void;
}

interface Props {
  title: string;
  about: string;
  usual: string;
  pack: Pack;
  parts?: Parts;
  onChange: (change: Detail) => void;
  onClose: () => void;
}

const NUMBER = /^-?\d+(\.\d+)?$/;
const SHARING = {
  new: {note: "Save it once, then add it anywhere else", button: "Save to my components"},
  same: {note: "Saved. Find it under Components, Saved by you", button: "Saved"},
  changed: {note: "This one is different from the one you saved", button: "Update the saved one"},
};

function Input({name, hole, pack, open, onTurn, onHole, onDrop}: {name: string; hole: Hole; pack: Pack; open: boolean; onTurn: () => void; onHole: Parts["onHole"]; onDrop: Parts["onDrop"]}) {
  return (
    <div className="flow-detail-box">
      <div className="flow-detail-line" onClick={onTurn}>
        <Icon name={open ? "closed" : "open"} size={9} color={COLORS.quiet} />
        <div className="flow-picker-words">
          <span className="strong flow-title">{hole.title}</span>
          {hole.about !== undefined && !open && <span className="guide-note">{hole.about}</span>}
        </div>
        <span className="flow-picker-kind">{typeOf(hole, pack).title}</span>
      </div>
      {open && (
        <>
          <TextField value={hole.title} onCommit={(title) => title.trim() !== "" && onHole(name, {...hole, title: title.trim()})} />
          <WordsArea value={hole.about ?? ""} hint="What is it for?" onCommit={(about) => onHole(name, {...hole, about: about === "" ? undefined : about})} />
          <TypeChips chosen={hole} pack={pack} onPick={(type) => onHole(name, holeWith(hole, type, pack))} />
          {hole.kind === "number" && (
            <div className="flow-detail-line">
              <span className="guide-label">Starts as</span>
              <TextField value={hole.start ?? "1"} onCommit={(start) => NUMBER.test(start) && onHole(name, {...hole, start})} />
            </div>
          )}
          <button className="link" onClick={() => onDrop(name)}>
            Remove
          </button>
        </>
      )}
    </div>
  );
}

function ComponentParts({parts: {holes, topic, gives, sharing, onAdd, onHole, onDrop, onGives, onRemove}, pack, onTopic}: {parts: Parts; pack: Pack; onTopic: (topic: Topic) => void}) {
  const [open, setOpen] = useState<string | null>(null);
  const [isGiving, setIsGiving] = useState(false);
  const {note, button} = SHARING[sharing.state];
  const origin = holes.find(([, {from}]) => from !== undefined)?.[1].from?.moment;
  const only = origin === undefined ? undefined : (pack.moments[origin] ?? {title: undefined});
  const add = (words: string) => {
    setOpen(null);
    onAdd(words);
  };
  return (
    <>
      <Field label="What it needs" note="Each one becomes a setting on the card">
        {only !== undefined && <span className="guide-note">{only.title === undefined ? "Belongs to another kind of project" : `Works only in "${only.title}"`}</span>}
        {holes.filter(([, {from}]) => from === undefined).map(([name, hole]) => <Input key={name} name={name} hole={hole} pack={pack} open={open === name} onTurn={() => setOpen(open === name ? null : name)} onHole={onHole} onDrop={onDrop} />)}
        <NameField button="Add a setting" hint="Such as Price" problemOf={() => ""} onMake={add} />
      </Field>
      <Field label="What it gives back" note="An answer that other steps can use">
        <div className="flow-detail-line" onClick={() => setIsGiving(!isGiving)}>
          <Icon name={isGiving ? "closed" : "open"} size={9} color={COLORS.quiet} />
          <span>{gives === undefined ? "Nothing" : typeOf(gives, pack).title}</span>
        </div>
        {isGiving && <TypeChips chosen={gives} pack={pack} onPick={(type) => onGives(holeWith({title: "Answer", kind: "any"}, type, pack))} />}
        {isGiving && gives !== undefined && (
          <button className="link" onClick={() => onGives()}>
            Give nothing back
          </button>
        )}
      </Field>
      <Field label="Icon">
        <div className="flow-topic-chips">
          {Object.entries(pack.topics).map(([one, {title, icon, color}]) => (
            <button key={one} className={one === topic ? "flow-topic-chip on" : "flow-topic-chip"} onClick={() => onTopic(one)}>
              <Icon name={icon} size={11} color={one === topic ? COLORS.white : color} />
              <span>{title}</span>
            </button>
          ))}
        </div>
      </Field>
      <Field label="Use it in other places" note={sharing.problem === "" ? note : `${sharing.problem}.`}>
        <button className={sharing.state === "same" ? "action" : "action primary"} disabled={sharing.state === "same" || sharing.problem !== ""} onClick={sharing.onSave}>
          {button}
        </button>
        {sharing.onUse !== undefined && (
          <button className="action" onClick={sharing.onUse}>
            Use the saved one here
          </button>
        )}
      </Field>
      {onRemove !== undefined && (
        <button className="link" onClick={onRemove}>
          {`Remove it from this ${pack.thing}`}
        </button>
      )}
    </>
  );
}

export default function FlowDetails({title, about, usual, pack, parts, onChange, onClose}: Props) {
  return (
    <div className="flow-details">
      <div className="flow-tabs">
        <Icon name={parts === undefined ? "info" : "piece"} size={13} color={parts === undefined ? COLORS.quiet : COLORS.area} />
        <span className="strong">{parts === undefined ? "About this flow" : "About this component"}</span>
        <div className="grow" />
        <button className="action" onClick={onClose}>
          Done
        </button>
      </div>
      <Field label="Name">
        <TextField value={title} onCommit={(next) => onChange({title: next.trim()})} />
      </Field>
      <Field label="Description">
        <WordsArea value={about} hint={usual} onCommit={(next) => onChange({about: next})} />
      </Field>
      {parts !== undefined && <ComponentParts parts={parts} pack={pack} onTopic={(topic) => onChange({topic})} />}
    </div>
  );
}
