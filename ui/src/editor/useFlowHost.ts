import {useEffect, useMemo, useRef, useState} from "react";

import type {Answer, Block} from "../flow/node";
import type {Component} from "../flow/pack";
import type {FlowHost} from "./FlowEditor";

const SAVED = "luauflow.components";
const KEPT = 64;

export interface RawAnswer {
  problem: string;
  body: Block;
}

const readSaved = (): Component[] => JSON.parse(localStorage.getItem(SAVED) ?? "[]");

interface Hosted {
  host: FlowHost;
  receive: (text: string, answer: RawAnswer) => void;
  save: () => void;
}

export function useFlowHost(ask: (text: string) => void, onSave: () => void): Hosted {
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [saved, setSaved] = useState(readSaved);
  const send = useRef(ask);
  send.current = ask;
  const store = useRef(onSave);
  store.current = onSave;
  const checking = useRef(false);
  const [isChecking, setIsChecking] = useState(false);
  const [isWaiting, setIsWaiting] = useState(false);
  useEffect(() => {
    if (!isWaiting || isChecking) return;
    setIsWaiting(false);
    store.current();
  }, [isWaiting, isChecking]);
  const save = () => (checking.current ? setIsWaiting(true) : store.current());
  const receive = (text: string, answer: RawAnswer) => setAnswers((all) => [{...answer, text}, ...all.filter((one) => one.text !== text)].slice(0, KEPT));
  const host = useMemo(
    () => ({
      answers: (text: string) => answers.find((one) => one.text === text) ?? null,
      ask: (text: string) => send.current(text),
      onChecking: (now: boolean) => {
        checking.current = now;
        setIsChecking(now);
      },
      saved,
      save: (components: Component[]) => {
        localStorage.setItem(SAVED, JSON.stringify(components));
        setSaved(components);
      },
    }),
    [answers, saved],
  );
  return {host, receive, save};
}
