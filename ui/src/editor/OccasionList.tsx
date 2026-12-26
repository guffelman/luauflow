import Icon, {COLORS} from "../controls/Icon";
import NameField from "../controls/NameField";
import type {Occasion} from "../flow/moments";
import {type Pack, subjectOf} from "../flow/pack";

const MOST = 64;
const shortened = (words: string) => `${words.charAt(0).toUpperCase()}${words.slice(1, MOST)}${words.length > MOST ? "…" : ""}`;

interface Props {
  pack: Pack;
  occasions: Occasion[];
  width: number;
  shown?: string;
  choosing: boolean;
  problemOf: (words: string) => string;
  onPick: (key: string) => void;
  onStart: () => void;
  onMake: (words: string) => void;
  onDrag: (occasion: Occasion, event: {clientX: number; clientY: number}) => void;
  alone?: boolean;
  onLeave?: () => void;
}

function Entry({pack, occasion: {key, title, topic, words}, isShown, onPick, onHold}: {pack: Pack; occasion: Occasion; isShown: boolean; onPick: (key: string) => void; onHold?: (event: {clientX: number; clientY: number}) => void}) {
  const {icon, color} = subjectOf(pack, topic);
  return (
    <div className={isShown ? "flow-occasion chosen" : "flow-occasion"} onPointerDown={onHold} onClick={() => onPick(key)}>
      <Icon name={icon} size={14} color={color} />
      <div className="flow-picker-words">
        <span className="strong occasion-title">{title}</span>
        <span className="flow-occasion-does">{words === "" ? "Nothing yet" : shortened(words)}</span>
      </div>
    </div>
  );
}

export default function OccasionList({pack, occasions, width, shown, choosing, problemOf, onPick, onStart, onMake, onDrag, alone = false, onLeave}: Props) {
  const starts = occasions.filter(({isAction}) => !isAction);
  const actions = occasions.filter(({isAction}) => isAction);
  const components = actions.map((one) => <Entry key={one.key} pack={pack} occasion={one} isShown={!choosing && one.key === shown} onPick={onPick} onHold={(event) => onDrag(one, event)} />);
  if (alone) {
    return (
      <div className="flow-names" style={{width}}>
        <button className="action" onClick={onLeave}>
          <Icon name="back" size={11} />
          <span>Back</span>
        </button>
        <div className="flow-group">
          <span className="guide-heading">Saved component</span>
          {components}
        </div>
        <span className="guide-note">Projects that already have it keep their own copy. Open it there and choose "Use the saved one here".</span>
      </div>
    );
  }
  return (
    <div className="flow-names" style={{width}}>
      {pack.whole === undefined && (
        <button className={choosing ? "action on" : "action primary"} onClick={onStart}>
          <Icon name="add" size={11} color={COLORS.white} />
          <span>When something happens</span>
        </button>
      )}
      <div className="flow-group">
        <span className="guide-heading">{`What your ${pack.thing} does`}</span>
        {starts.length === 0 && <span className="guide-note">Nothing yet. Pick a moment to start.</span>}
        {starts.map((one) => <Entry key={one.key} pack={pack} occasion={one} isShown={!choosing && one.key === shown} onPick={onPick} />)}
      </div>
      <div className="flow-group">
        <span className="guide-heading">Your components</span>
        <span className="guide-note">Steps with a name. Drag one into any flow</span>
        {components}
        <NameField button="New component" hint="What does it do?" problemOf={problemOf} onMake={onMake} />
      </div>
    </div>
  );
}
