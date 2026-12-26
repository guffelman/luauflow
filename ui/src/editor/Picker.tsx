import {useMemo, useState} from "react";

import Icon, {COLORS} from "../controls/Icon";
import List from "../controls/List";
import NameField from "../controls/NameField";
import Search from "../controls/Search";
import TextField from "../controls/TextField";
import {kindWords, type Offer, offersFor, type Scope, wordsFor} from "../flow/guide";
import {fileNameOf, nameProblem} from "../flow/names";
import {codeOf, type Node} from "../flow/node";
import {APART, offerLines, usedIn} from "../flow/offers";
import {type Hole, subjectOf} from "../flow/pack";

const HEAD = 104;
const FOOT = 74;
const MAKER = 130;
const ROW = 42;
const CRUMBS = 24;
const POINT = 34;

const START: Partial<Record<Hole["kind"], [string, string][]>> = {
  number: [["A number I type", "1"]],
  text: [["Words I type", '"text"']],
  any: [["A number I type", "1"], ["Words I type", '"text"'], ["Yes", "true"], ["No", "false"]],
};

const MATH: [string, string][] = [["Add to it", "$ + 1"], ["Take from it", "$ - 1"], ["Multiply it", "$ * 2"], ["Divide it", "$ // 2"]];

interface Props {
  node: Node;
  hole: Hole;
  scope: Scope;
  height: number;
  pointAt?: string;
  onPoint: () => void;
  onPick: (offer: Pick<Offer, "code" | "needs" | "components"> & Partial<Pick<Offer, "fact">>) => void;
  onClose: () => void;
}

export default function Picker({node, hole, scope, height, pointAt, onPoint, onPick, onClose}: Props) {
  const [words, setWords] = useState("");
  const [writes, setWrites] = useState(false);
  const [path, setPath] = useState("");
  const {pack, hasSelf} = scope;
  const kinds = Object.values(pack.kinds).filter(({kept}) => kept !== undefined);
  const [kind, setKind] = useState(kinds[0]!);
  const isVariable = hole.kind === "variable";
  const canName = isVariable && hasSelf;
  const foot = canName ? MAKER : FOOT;
  const code = codeOf(scope.source.text, node);
  const offers = useMemo(() => {
    const math = hole.kind === "number" ? MATH.map(([title, own]) => ({title, code: own, note: "Then choose by how much", group: "Work it out"})) : [];
    const typed = (START[hole.kind] ?? []).map(([title, own]) => ({title, code: own, note: "", group: "Type it"}));
    return [...typed, ...offersFor(hole, scope), ...math];
  }, [node, hole, scope]);
  const used = useMemo(() => usedIn(scope, hole), [hole, scope]);
  const lines = useMemo(() => offerLines(offers, used, path, words), [offers, used, path, words]);
  const isInside = path !== "" && words.trim() === "";
  const steps = path.split(APART);
  const head = HEAD + (isInside ? CRUMBS : 0) + (pointAt === undefined ? 0 : POINT);
  return (
    <div className="column">
      <div className="flow-picker-head" style={{height: head}}>
        <div className="flow-tabs">
          <span className="strong">{hole.title === "" ? "Choose a value" : hole.title}</span>
          <div className="grow" />
          <button className="action" onClick={onClose}>
            Done
          </button>
        </div>
        <span className="quiet flow-title">{isVariable ? "The list shows everything you can change here" : `${hole.about === undefined ? "" : `${hole.about}. `}Now: ${wordsFor(node, scope, hole)}`}</span>
        {pointAt !== undefined && (
          <button className="action primary flow-point" onClick={onPoint}>
            <Icon name="stage" size={12} color={COLORS.white} />
            <span>{pointAt}</span>
          </button>
        )}
        <Search hint={isInside ? "Search everything" : "Search"} value={words} onChange={setWords} />
        {isInside && (
          <div className="flow-picker-path">
            <button className="link" onClick={() => setPath("")}>
              All
            </button>
            {steps.map((step, at) => (
              <span key={step} className="flow-picker-step">
                <Icon name="open" size={8} color={COLORS.faint} />
                <button className="link" onClick={() => setPath(steps.slice(0, at + 1).join(APART))}>
                  {step}
                </button>
              </span>
            ))}
          </div>
        )}
      </div>
      <List key={path} items={lines} row={ROW} height={height - head - foot} keyOf={({key}) => key}>
        {(one) => {
          if (one.type === "group") return <div className="flow-picker-group">{one.title}</div>;
          const {fact} = one.type === "folder" ? one.first : one.offer;
          const {icon, color} = fact === undefined ? {icon: "item" as const, color: COLORS.quiet} : subjectOf(pack, fact.topic);
          if (one.type === "folder") {
            return (
              <div className="flow-picker-offer" onClick={() => setPath(one.path)}>
                <Icon name={fact === undefined ? "folder" : icon} size={14} color={color} />
                <div className="flow-picker-words">
                  <span className="strong flow-title">{one.title}</span>
                  <span className="guide-note">{one.note}</span>
                </div>
                <span className="tree-count">{one.count}</span>
                <Icon name="open" size={9} color={COLORS.quiet} />
              </div>
            );
          }
          return (
            <div className={one.offer.code === code ? "flow-picker-offer chosen" : "flow-picker-offer"} onClick={() => onPick(one.offer)}>
              <Icon name={icon} size={13} color={color} />
              <div className="flow-picker-words">
                <span className="flow-title">{one.offer.title}</span>
                {one.note !== "" && <span className="guide-note">{one.note}</span>}
              </div>
              {fact !== undefined && <span className="flow-picker-kind">{kindWords(fact, pack)}</span>}
            </div>
          );
        }}
      </List>
      <div className="flow-picker-foot" style={{height: foot}}>
        {canName && (
          <>
            <span className="strong">Something new to remember</span>
            <div className="flow-topic-chips">
              {kinds.map((one) => (
                <button key={one.title} className={one === kind ? "flow-topic-chip on" : "flow-topic-chip"} onClick={() => setKind(one)}>
                  {one.title}
                </button>
              ))}
            </div>
            <NameField button="Name it" hint="Such as wins" problemOf={(own) => nameProblem(fileNameOf(own), false)} onMake={(own) => onPick({code: `self.${fileNameOf(own)} = ${kind.kept}`})} />
          </>
        )}
        {!isVariable && !writes && (
          <button className="link" onClick={() => setWrites(true)}>
            I know Luau, let me write it
          </button>
        )}
        {!isVariable && writes && <TextField value={code} onCommit={(next) => onPick({code: next})} />}
      </div>
    </div>
  );
}
