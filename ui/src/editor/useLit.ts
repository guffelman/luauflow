import {useEffect, useRef, useState} from "react";

const GLOW = 500;

export function useLit(count: number) {
  const before = useRef(count);
  const [isLit, setIsLit] = useState(false);
  useEffect(() => {
    if (before.current === count) return;
    before.current = count;
    setIsLit(true);
    const timer = setTimeout(() => setIsLit(false), GLOW);
    return () => clearTimeout(timer);
  }, [count]);
  return isLit;
}
