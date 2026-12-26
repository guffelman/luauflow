import type {CrElement} from "@getcreact/creact";
import {useEffect, useRef, useState} from "react";

import Icon, {COLORS} from "./Icon";

interface Props {
  title: string;
  className: string;
  onRename?: (title: string) => void;
}

export default function Title({title, className, onRename}: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  const field = useRef<CrElement>(null);
  const isEditing = draft !== null;
  useEffect(() => {
    if (isEditing) field.current?.focus();
  }, [isEditing]);
  const commit = () => {
    setDraft(null);
    if (draft !== null && draft.trim() !== title) onRename?.(draft.trim());
  };

  if (isEditing) {
    return (
      <div className="flow-title-field" onClick={(event) => event.stopPropagation()}>
        <input
          ref={field}
          className="input"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === "Enter") commit();
            if (event.key === "Escape") setDraft(null);
          }}
        />
      </div>
    );
  }
  return (
    <>
      <span className={className}>{title}</span>
      {onRename !== undefined && (
        <button
          className="tool-button"
          onClick={(event) => {
            event.stopPropagation();
            setDraft(title);
          }}
        >
          <Icon name="edit" size={11} color={COLORS.quiet} />
        </button>
      )}
    </>
  );
}
