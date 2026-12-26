import {useEffect, useState} from "react";

import Icon, {COLORS} from "../controls/Icon";
import {componentIn} from "../flow/components";
import {withSpaces, withTabs} from "../flow/luau";
import type {Answer} from "../flow/node";
import type {Component} from "../flow/pack";

const START = "-- Says hello some times\nlocal function hello(name, times)\n\tfor count = 1, times do\n\t\tprint(name)\n\tend\nend\n";

interface Props {
  answers: (text: string) => Answer | null;
  onAsk: (text: string) => void;
  onSave: (component: Component) => void;
  onClose: () => void;
}

export default function ComponentMaker({answers, onAsk, onSave, onClose}: Props) {
  const [text, setText] = useState(withSpaces(START));
  const code = withTabs(text);
  useEffect(() => onAsk(code), [code]);
  const answer = answers(code);
  const {component, problem} = answer !== null ? componentIn(answer) : {component: undefined, problem: ""};
  return (
    <div className="flow-maker">
      <div className="flow-preview-head">
        <Icon name="piece" size={13} color={COLORS.area} />
        <span className="strong">Write a component</span>
        <div className="grow" />
        <button className="tool-button" onClick={onClose}>
          <Icon name="close" size={10} color={COLORS.quiet} />
        </button>
      </div>
      <span className="quiet">Any Luau function. Its name, settings and the note above it make the block.</span>
      <textarea className="flow-code large" value={text} onChange={(event) => setText(event.target.value)} />
      <div className="flow-preview-head">
        <span className={problem === "" ? "quiet" : "flow-wrong"}>{component === undefined ? problem : `${component.title}. ${component.note}`}</span>
        <div className="grow" />
        <button className="action primary" disabled={component === undefined} onClick={() => component !== undefined && onSave(component)}>
          Save component
        </button>
      </div>
    </div>
  );
}
