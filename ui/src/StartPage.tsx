import {useState} from "react";

import {toggled} from "./filter";
import Icon from "./Icon";
import {type Pack, type Piece, subjectOf, type Topic} from "./pack";
import TopicChips from "./TopicChips";

export default function StartPage({pack, isFirst, left, width, height, onPick}: {pack: Pack; isFirst: boolean; left: number; width: number; height: number; onPick: (piece: Piece) => void}) {
  const [on, setOn] = useState<ReadonlySet<Topic>>(new Set());
  const starts = pack.blocks.flatMap(({items}) => items).filter(({begins, expert}) => begins !== undefined && expert !== true);
  const topics = [...new Set(starts.map(({topic}) => topic!))];
  return (
    <div className="flow-start-page" style={{left, width, height}}>
      <span className="flow-start-title">{`When ${isFirst ? "" : "else "}should your ${pack.thing} do something?`}</span>
      <span className="quiet">{pack.hint}</span>
      <TopicChips subjects={pack.topics} topics={topics} on={on} onTurn={(topic) => setOn(toggled(on, topic))} />
      <div className="flow-start-tiles">
        {starts.filter(({topic}) => on.size === 0 || on.has(topic!)).map((piece) => {
          const {icon, color} = subjectOf(pack, piece.topic!);
          return (
            <div key={piece.title} className="flow-start-tile" onClick={() => onPick(piece)}>
              <Icon name={icon} size={20} color={color} />
              <div className="flow-picker-words">
                <span className="strong">{piece.title}</span>
                <span className="guide-note">{piece.note}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
