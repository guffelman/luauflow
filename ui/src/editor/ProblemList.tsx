import Icon, {COLORS} from "../controls/Icon";
import type {Problem} from "../flow/problems";

export const PROBLEM_LIST_WIDTH = 380;

export default function ProblemList({problems, left, onFix, onClose}: {problems: Problem[]; left: number; onFix: (problem: Problem) => void; onClose: () => void}) {
  return (
    <div className="guide-cover" onPointerDown={onClose}>
      <div className="guide-menu flow-problems" style={{left, top: 38, width: PROBLEM_LIST_WIDTH}} onPointerDown={(event) => event.stopPropagation()}>
        {problems.map((problem) => (
          <div key={`${problem.at} ${problem.words}`} className="flow-problem">
            <Icon name="warning" size={13} color={COLORS.chest} />
            <span className="flow-problem-words">{problem.words}</span>
            <button className="action primary" onClick={() => onFix(problem)}>{problem.fix ?? "Show me"}</button>
          </div>
        ))}
      </div>
    </div>
  );
}
