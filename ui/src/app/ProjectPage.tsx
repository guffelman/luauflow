import {useState} from "react";

import Icon, {COLORS} from "../controls/Icon";
import {idOf} from "../flow/names";
import type {About, AboutFile, Field, NewFile, ProjectKind, Starter} from "../plugin";
import {newFiles} from "./plugins";

export interface Making {
  kind: ProjectKind;
  folder: string;
}

interface Props {
  makings: Making[];
  place: string;
  problem: string;
  onPlace: (folder: string) => void;
  onMake: (place: string, folder: string, files: NewFile[]) => void;
  onOpen: () => void;
  onBack?: () => void;
}

const NEW: About = {id: "", name: "", author: "", description: "", version: "0.1.0"};

function Fields({fields, about, onChange}: {fields: Field[]; about: About; onChange: (about: About) => void}) {
  return fields.map(({key, title, hint}) => (
    <div key={key} className="mod-row">
      <span className="mod-label">{title}</span>
      <input className="input" placeholder={hint} value={about[key]} onChange={(event) => onChange({...about, [key]: event.target.value})} />
    </div>
  ));
}

export function NewProjectPage({makings, place: chosen, problem, onPlace, onMake, onOpen, onBack}: Props) {
  const [about, setAbout] = useState(NEW);
  const [title, setTitle] = useState("");
  const [start, setStart] = useState("");
  const {kind, folder} = makings.find((one) => one.kind.title === title) ?? makings.at(-1)!;
  const starter: Starter = kind.starters.find((one) => one.title === start) ?? kind.starters[0]!;
  const place = chosen === "" ? folder : chosen;
  const id = idOf(about.name);
  return (
    <div className="mod-page">
      <div className="mod-box">
        <span className="mod-title">Make something new</span>
        {makings.length > 1 && (
          <div className="flow-topic-chips">
            {makings.map((one) => (
              <button key={one.kind.title} className={one.kind === kind ? "flow-topic-chip on" : "flow-topic-chip"} onClick={() => setTitle(one.kind.title)}>
                {one.kind.title}
              </button>
            ))}
          </div>
        )}
        <Fields fields={kind.fields} about={about} onChange={setAbout} />
        <div className="mod-row">
          <span className="mod-label">Folder</span>
          <span className="flow-long">{id === "" ? place : `${place}/${id}`}</span>
          <button className="action" onClick={() => onPlace(place)}>
            Change
          </button>
        </div>
        <span className="strong">Start with</span>
        <div className="column">
          {kind.starters.map((one) => (
            <div key={one.title} className={one === starter ? "mod-start chosen" : "mod-start"} onClick={() => setStart(one.title)}>
              <Icon name={one.example === undefined ? "script" : "play"} size={13} color={one.example === undefined ? COLORS.quiet : COLORS.chest} />
              <span className="mod-start-name">{one.title}</span>
              <span className="quiet">{one.note}</span>
            </div>
          ))}
        </div>
        {problem !== "" && <span className="flow-wrong">{problem}</span>}
        <div className="actions">
          <button className="action primary" disabled={id === ""} onClick={() => onMake(place, id, newFiles(kind, {...about, id}, starter))}>
            {`Make the ${kind.thing}`}
          </button>
          <button className="action" onClick={onOpen}>
            Open a folder
          </button>
          {onBack !== undefined && (
            <button className="action" onClick={onBack}>
              Go back
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function AboutPage({kind, file, text, onChange}: {kind: ProjectKind; file: AboutFile; text: string; onChange: (text: string) => void}) {
  const about = file.read(text);
  return (
    <div className="mod-page">
      <div className="mod-box">
        <span className="mod-title">{`About this ${kind.thing}`}</span>
        <Fields fields={kind.fields} about={about} onChange={(next) => onChange(file.write(text, next))} />
        <span className="quiet">{file.note(about)}</span>
      </div>
    </div>
  );
}
