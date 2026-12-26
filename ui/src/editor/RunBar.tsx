import {useState} from "react";

import Icon, {COLORS} from "../controls/Icon";
import {type Given, givenFrom, type Run, type Trial} from "../flow/run";

const WORDS: Record<Run["state"], string> = {
  stopped: "The game is not running",
  off: "Not watching",
  unsaved: "Save to see it run",
  waiting: "Waiting for it to run",
  on: "Watching",
};

export const RUN_BAR = 40;

interface Props {
  run: Run;
  trial?: Trial;
  left: number;
  width: number;
}

export default function RunBar({run, trial, left, width}: Props) {
  const [words, setWords] = useState<Record<string, string>>({});
  const asks = trial?.type === "flow" ? trial.asks : [];
  const isPaused = run.seen.paused !== null;
  const start = () => {
    if (trial?.type === "check") return run.onForce(trial.span);
    if (trial?.type === "flow") run.onTry(trial.method, asks.map(({name, start: usual}): Given => givenFrom(words[name] ?? usual)));
  };
  return (
    <div className="flow-run-bar" style={{left, width, height: RUN_BAR}}>
      <div className={`flow-run-light ${isPaused ? "paused" : run.state}`} />
      <span>{isPaused ? "Stopped at the marked card" : WORDS[run.state]}</span>
      {run.state === "stopped" && (
        <button className="action" onClick={run.onPlay}>
          <Icon name="play" size={11} />
          <span>Play</span>
        </button>
      )}
      {run.state === "off" && (
        <button className="action" onClick={run.onWatch}>
          Watch it run
        </button>
      )}
      {run.state === "on" && !isPaused && (
        <button className="link" onClick={run.onUnwatch}>
          Stop
        </button>
      )}
      {isPaused && (
        <button className="action primary" onClick={run.onContinue}>
          <Icon name="play" size={11} color={COLORS.white} />
          <span>Continue</span>
        </button>
      )}
      {run.state !== "stopped" && trial !== undefined && (
        <>
          {asks.map(({name, title, start: usual}) => (
            <div key={name} className="flow-run-ask">
              <span className="quiet">{title}</span>
              <input className="input" value={words[name] ?? usual} onChange={(event) => setWords({...words, [name]: event.target.value})} />
            </div>
          ))}
          <button className="action primary" disabled={trial.type === "check" && run.state !== "on"} onClick={start}>
            <Icon name="play" size={11} color={COLORS.white} />
            <span>Try it now</span>
          </button>
        </>
      )}
    </div>
  );
}
