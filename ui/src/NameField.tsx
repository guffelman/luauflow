import {useState} from "react";

import Icon, {COLORS} from "./Icon";

interface Props {
  button: string;
  hint: string;
  problemOf: (words: string) => string;
  onMake: (words: string) => void;
}

export default function NameField({button, hint, problemOf, onMake}: Props) {
  const [words, setWords] = useState<string | null>(null);
  if (words === null) {
    return (
      <button className="action" onClick={() => setWords("")}>
        <Icon name="add" size={11} />
        <span>{button}</span>
      </button>
    );
  }

  const problem = words === "" ? "" : problemOf(words);
  const make = () => {
    if (words === "" || problem !== "") return;
    setWords(null);
    onMake(words);
  };
  return (
    <div className="flow-name-field">
      <input
        className="input"
        placeholder={hint}
        value={words}
        ref={(field) => field?.focus()}
        onChange={(event) => setWords(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") make();
          if (event.key === "Escape") setWords(null);
        }}
      />
      <button className="action primary" disabled={words === "" || problem !== ""} onClick={make}>
        Make
      </button>
      {problem !== "" && <span className="flow-wrong">{problem}</span>}
    </div>
  );
}
