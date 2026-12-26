import {useEffect, useState} from "react";

import {type Details, followed, type Gone, movedKeys} from "../flow/details";
import type {Answer} from "../flow/node";
import type {Project} from "../flow/project";
import type {Change} from "../flow/settings";

interface Trial {
  changes: (Change & {from: string})[];
  details?: Details;
  gone?: Gone;
}

interface Checks {
  project: Project | null;
  details: Details;
  textOf: (name: string) => string;
  answers: (text: string) => Answer | null;
  ask: (text: string) => void;
  onChecking: (now: boolean) => void;
  onDone: (changes: Change[], details: Details, moved: ReadonlyMap<string, ReadonlyMap<string, string>>) => void;
  onRefused: (problem: string) => void;
}

export function useTrial({project, details, textOf, answers, ask, onChecking, onDone, onRefused}: Checks) {
  const [trial, setTrial] = useState<Trial | null>(null);
  const read = trial === null ? [] : trial.changes.flatMap(({text}) => answers(text) ?? []);
  const isRead = trial !== null && read.length === trial.changes.length;

  useEffect(() => () => onChecking(false), []);
  useEffect(() => {
    if (!isRead) return;
    const {changes, gone} = trial;
    setTrial(null);
    onChecking(false);
    const problem = read.find((one) => one.problem !== "")?.problem;
    if (problem !== undefined) return onRefused(problem);
    if (changes.some(({name, from}) => from !== textOf(name))) return;
    let next = trial.details ?? details;
    const moved = new Map<string, ReadonlyMap<string, string>>();
    changes.forEach(({name, text}, at) => {
      const before = project?.sources.find((one) => one.name === name);
      if (before === undefined) return;
      const after = {name, text, body: read[at]!.body};
      next = followed(next, before, after, gone);
      moved.set(name, movedKeys(before, after, gone));
    });
    onDone(changes.map(({name, text}) => ({name, text})), next, moved);
  }, [trial, isRead]);

  return (changes: Change[], given?: Details, gone?: Gone) => {
    const all = changes.flatMap(({name, text}) => {
      const from = project!.sources.find((one) => one.name === name)!.text;
      return text === from ? [] : [{name, text, from}];
    });
    if (all.some(({name, from}) => from !== textOf(name))) return;
    if (all.length === 0) return given === undefined ? undefined : onDone([], given, new Map());
    onChecking(true);
    setTrial({changes: all, details: given, gone});
    all.forEach(({text}) => ask(text));
  };
}
