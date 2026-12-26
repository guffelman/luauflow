import {useState} from "react";

import {toggled} from "../controls/filter";
import Icon from "../controls/Icon";
import TopicChips from "../controls/TopicChips";
import {type Example, type Pack, type Piece, subjectOf, type Topic} from "../flow/pack";

interface Props {
  pack: Pack;
  who: string;
  isFirst: boolean;
  left: number;
  width: number;
  height: number;
  onPick: (piece: Piece) => void;
  onRecipe: (recipe: Example) => void;
}

interface TileProps {
  pack: Pack;
  topic: Topic;
  title: string;
  note: string;
  onPick: () => void;
}

function Tile({pack, topic, title, note, onPick}: TileProps) {
  const {icon, color} = subjectOf(pack, topic);
  return (
    <div className="flow-start-tile" onClick={onPick}>
      <Icon name={icon} size={20} color={color} />
      <div className="flow-picker-words">
        <span className="strong">{title}</span>
        <span className="guide-note">{note}</span>
      </div>
    </div>
  );
}

export default function StartPage({pack, who, isFirst, left, width, height, onPick, onRecipe}: Props) {
  const [on, setOn] = useState<ReadonlySet<Topic>>(new Set());
  const recipes = pack.examples.filter((one) => one.asks !== undefined && (one.who === who || one.who === "any"));
  const [isReady, setIsReady] = useState(recipes.length > 0);
  const starts = pack.blocks.flatMap(({items}) => items).filter(({begins, expert}) => begins !== undefined && expert !== true);
  const [group, setGroup] = useState("");
  const groups = [...new Set(recipes.map(({topic}) => topic))];
  const topics = [...new Set(starts.map(({topic}) => topic!))];
  return (
    <div className="flow-start-page" style={{left, width, height}}>
      <span className="flow-start-title">{isReady ? "What should happen?" : `When ${isFirst ? "" : "else "}should your ${pack.thing} do something?`}</span>
      <span className="quiet">{isReady ? "Pick one, answer a few questions, and it is made for you. You can change all of it afterwards." : pack.hint}</span>
      {recipes.length > 0 && (
        <div className="flow-start-ways">
          <button className={isReady ? "action on" : "action"} onClick={() => setIsReady(true)}>
            Ready-made
          </button>
          <button className={isReady ? "action" : "action on"} onClick={() => setIsReady(false)}>
            Build my own
          </button>
        </div>
      )}
      {isReady && (
        <div className="flow-topic-chips">
          {groups.map((topic) => (
            <button key={topic} className={topic === group ? "flow-topic-chip on" : "flow-topic-chip"} onClick={() => setGroup(topic === group ? "" : topic)}>
              {topic}
            </button>
          ))}
        </div>
      )}
      {isReady && groups.filter((topic) => group === "" || topic === group).map((topic) => (
        <div key={topic} className="flow-start-group">
          <span className="guide-heading">{topic}</span>
          <div className="flow-start-tiles">
            {recipes.filter((one) => one.topic === topic).map((recipe) => <Tile key={recipe.title} pack={pack} topic={recipe.subject!} title={recipe.title} note={recipe.note} onPick={() => onRecipe(recipe)} />)}
          </div>
        </div>
      ))}
      {!isReady && <TopicChips subjects={pack.topics} topics={topics} on={on} onTurn={(topic) => setOn(toggled(on, topic))} />}
      {!isReady && (
        <div className="flow-start-tiles">
          {starts.filter(({topic}) => on.size === 0 || on.has(topic!)).map((piece) => <Tile key={piece.title} pack={pack} topic={piece.topic!} title={piece.title} note={piece.note} onPick={() => onPick(piece)} />)}
        </div>
      )}
    </div>
  );
}
