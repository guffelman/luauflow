import {useState} from "react";

const KEY = "luauflow.view";
const EVERYTHING = "everything";

export function useSimple(): [boolean, (simple: boolean) => void] {
  const [simple, setSimple] = useState(() => localStorage.getItem(KEY) !== EVERYTHING);
  const choose = (next: boolean) => {
    localStorage.setItem(KEY, next ? "simple" : EVERYTHING);
    setSimple(next);
  };
  return [simple, choose];
}
