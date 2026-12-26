import {useMemo, useState} from "react";

import {matcher} from "../controls/filter";
import Icon, {COLORS} from "../controls/Icon";
import List from "../controls/List";
import Search from "../controls/Search";
import TextField from "../controls/TextField";
import {type Example, type Hole, type Pack, startOf} from "../flow/pack";

const LIST = 320;
const HEAD = 116;
const ROW = 40;

interface Props {
  recipe: Example;
  pack: Pack;
  left: number;
  width: number;
  height: number;
  onDone: (answers: Record<string, string>) => void;
  onClose: () => void;
}

const isTyped = ({kind}: Hole) => kind === "text" || kind === "number";
const shownOf = ({kind}: Hole, code: string): string => (kind === "text" ? JSON.parse(code) : code);

function typed({kind}: Hole, words: string) {
  if (kind === "text") return JSON.stringify(words);
  const number = Number(words);
  return words.trim() === "" || !Number.isFinite(number) ? undefined : String(number);
}

export default function RecipeForm({recipe, pack, left, width, height, onDone, onClose}: Props) {
  const asks = Object.entries(recipe.asks ?? {});
  const [answers, setAnswers] = useState(() => Object.fromEntries(asks.map(([name, hole]) => [name, hole.start ?? startOf(hole.kind, pack)])));
  const [choosing, setChoosing] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const hole = choosing === null ? undefined : recipe.asks![choosing];
  const choices = useMemo(() => {
    const matches = matcher(search);
    return (hole === undefined ? [] : (pack.choices[hole.kind] ?? [])).filter(({title, group}) => matches(`${group} ${title}`));
  }, [hole, pack, search]);
  const answer = (name: string, code: string | undefined) => code !== undefined && setAnswers({...answers, [name]: code});
  const choose = (name: string) => {
    setSearch("");
    setChoosing(name);
  };
  const titleOf = ({kind}: Hole, code: string) => pack.choices[kind]?.find((one) => one.code === code)?.title;
  const missing = asks.find(([name, one]) => !isTyped(one) && titleOf(one, answers[name]!) === undefined);
  return (
    <div className="flow-recipe" style={{left, width, height}}>
      <div className="flow-recipe-questions">
        <button className="link" onClick={onClose}>
          Back
        </button>
        <span className="flow-start-title">{recipe.title}</span>
        <span className="quiet">{recipe.note}</span>
        {asks.map(([name, one]) => (
          <div key={name} className="flow-recipe-row">
            <span className="strong">{one.title}</span>
            {one.about !== undefined && <span className="guide-note">{one.about}</span>}
            {isTyped(one) ? (
              <TextField value={shownOf(one, answers[name]!)} onCommit={(next) => answer(name, typed(one, next))} />
            ) : (
              <button className={name === choosing ? "action on flow-recipe-pick" : "action flow-recipe-pick"} onClick={() => choose(name)}>
                <span className="line-name">{titleOf(one, answers[name]!) ?? "Pick one"}</span>
                <Icon name="open" size={9} color={COLORS.quiet} />
              </button>
            )}
          </div>
        ))}
        {missing !== undefined && <span className="quiet">{(pack.choices[missing[1].kind] ?? []).length === 0 ? `There is no ${pack.kinds[missing[1].kind]!.title.toLowerCase()} yet. Make one first, then come back` : `Pick "${missing[1].title}" first`}</span>}
        <button className="action primary flow-recipe-done" disabled={missing !== undefined} onClick={() => onDone(answers)}>
          <Icon name="check" size={12} color={COLORS.white} />
          <span>Make it</span>
        </button>
      </div>
      {hole !== undefined && (
        <div className="flow-recipe-choices" style={{width: LIST}}>
          <span className="strong">{hole.title}</span>
          <Search hint="Search" value={search} onChange={setSearch} />
          <List key={choosing} items={choices} row={ROW} height={height - HEAD} keyOf={({code}) => code}>
            {({code, title, group}) => (
              <div
                className={code === answers[choosing!] ? "flow-picker-offer chosen" : "flow-picker-offer"}
                onClick={() => {
                  answer(choosing!, code);
                  setChoosing(null);
                }}
              >
                <div className="flow-picker-words">
                  <span className="flow-title">{title}</span>
                  <span className="guide-note">{group}</span>
                </div>
              </div>
            )}
          </List>
        </div>
      )}
    </div>
  );
}
