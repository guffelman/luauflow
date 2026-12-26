import {useMemo, useRef, useState} from "react";

import type {FlowHost} from "./FlowEditor";
import type {Answer, Block} from "./node";
import type {Component} from "./pack";

const SAVED = "luauflow.components";
const KEPT = 64;

export interface RawAnswer {
  problem: string;
  body: Block;
}

const readSaved = (): Component[] => JSON.parse(localStorage.getItem(SAVED) ?? "[]");

export function useFlowHost(ask: (text: string) => void): {host: FlowHost; receive: (text: string, answer: RawAnswer) => void} {
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [saved, setSaved] = useState(readSaved);
  const send = useRef(ask);
  send.current = ask;
  const receive = (text: string, answer: RawAnswer) => setAnswers((all) => [{...answer, text}, ...all.filter((one) => one.text !== text)].slice(0, KEPT));
  const host = useMemo(
    () => ({
      answers: (text: string) => answers.find((one) => one.text === text) ?? null,
      ask: (text: string) => send.current(text),
      saved,
      save: (components: Component[]) => {
        localStorage.setItem(SAVED, JSON.stringify(components));
        setSaved(components);
      },
    }),
    [answers, saved],
  );
  return {host, receive};
}
