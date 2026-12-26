import Icon, {COLORS} from "../controls/Icon";
import NameField from "../controls/NameField";
import TextField from "../controls/TextField";
import type {Detail} from "../flow/details";
import {Field, WordsArea} from "./Fields";

interface Props {
  type: string;
  does: string;
  inputs: {title: string; about: string}[];
  detail?: Detail;
  problemOf: (words: string) => string;
  onChange: (change: Detail) => void;
  onExtract: (words: string) => void;
  onOpen?: () => void;
  onClose: () => void;
}

export default function StepDetails({type, does, inputs, detail, problemOf, onChange, onExtract, onOpen, onClose}: Props) {
  return (
    <div className="flow-details">
      <div className="flow-tabs">
        <Icon name="info" size={13} color={COLORS.quiet} />
        <span className="strong">About this step</span>
        <div className="grow" />
        <button className="action" onClick={onClose}>
          Done
        </button>
      </div>
      <div className="flow-detail-box">
        <span className="strong">{type}</span>
        {does !== "" && <span className="guide-note">{does}</span>}
        {inputs.map(({title, about}) => <span key={title} className="guide-note">{`${title}: ${about}`}</span>)}
      </div>
      <Field label="Your own name for it">
        <TextField value={detail?.title ?? type} onCommit={(title) => onChange({title: title.trim() === type ? undefined : title.trim()})} />
      </Field>
      <Field label="Description" note="Shown under the name. Why is this step here?">
        <WordsArea value={detail?.about ?? ""} hint="Such as: so the player can afford the shop" onCommit={(about) => onChange({about})} />
      </Field>
      <Field label={onOpen === undefined ? "Use it in more places" : "This is one of your components"} note={onOpen === undefined ? "Makes a component of this step and everything inside it" : "Change it once, and it changes everywhere in this mod"}>
        {onOpen === undefined ? (
          <NameField button="Turn into a component" hint="What does it do?" problemOf={problemOf} onMake={onExtract} />
        ) : (
          <button className="action" onClick={onOpen}>
            Edit the component
          </button>
        )}
      </Field>
    </div>
  );
}
