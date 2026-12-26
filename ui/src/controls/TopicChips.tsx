import type {Subject, Topic} from "../flow/pack";
import Icon, {COLORS} from "./Icon";

export default function TopicChips({subjects, topics, on, onTurn}: {subjects: Record<Topic, Subject>; topics: Topic[]; on: ReadonlySet<Topic>; onTurn: (topic: Topic) => void}) {
  return (
    <div className="flow-topic-chips">
      {Object.entries(subjects).filter(([topic]) => topics.includes(topic)).map(([topic, {title, icon, color}]) => (
          <button key={topic} className={on.has(topic) ? "flow-topic-chip on" : "flow-topic-chip"} onClick={() => onTurn(topic)}>
            <Icon name={icon} size={11} color={on.has(topic) ? COLORS.white : color} />
            <span>{title}</span>
          </button>
      ))}
    </div>
  );
}
