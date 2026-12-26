import {useBridge, useBridgeEvent} from "@getcreact/creact";
import {useEffect, useMemo, useState} from "react";

import Icon, {COLORS} from "../controls/Icon";
import NameField from "../controls/NameField";
import FlowEditor from "../editor/FlowEditor";
import {type RawAnswer, useFlowHost} from "../editor/useFlowHost";
import {useSimple} from "../editor/useSimple";
import {COMPONENT_FILE, componentText, nameIn} from "../flow/components";
import {type Details, detailOf, flowKey, namesFrom, readDetails, withDetail, writtenDetails} from "../flow/details";
import {usesTabs, withSpaces, withTabs} from "../flow/luau";
import {EMPTY_BLOCK, emptyFile, fileNameOf, nameProblem} from "../flow/names";
import {ownedIn} from "../flow/own";
import type {Component} from "../flow/pack";
import {readProject, type Source, type Target} from "../flow/project";
import type {Change} from "../flow/settings";
import MapView from "../map/MapView";
import SheetView, {type Spot} from "../map/SheetView";
import {NEW_PROGRAM} from "../packs/program";
import type {NewFile} from "../plugin";
import {chosenFor, keepOff, loaded, type PluginFile, readOff} from "./plugins";
import PluginsPage from "./PluginsPage";
import {AboutPage, NewProjectPage} from "./ProjectPage";

const BAR = 44;

type Command = {type: "ready"} | {type: "read"; text: string} | {type: "open"; folder: boolean} | {type: "place"; folder: string} | {type: "create"; place: string; folder: string; files: NewFile[]} | {type: "save"; name: string; text: string} | {type: "unsaved"; count: number};
type Event = {type: "project"; name: string; folder: boolean; manifest: NewFile | null; files: Source[]; names: NewFile | null} | {type: "plugins"; plugins: PluginFile[]; folder: string; documents: string} | {type: "place"; folder: string} | {type: "refused"; text: string} | {type: "answer"; text: string; answer: RawAnswer} | {type: "saved"; name: string; text: string};
type View = "map" | "flow" | "code" | "about";
type Texts = Record<string, string>;

interface Editing {
  component: Component;
  text: string;
  details: Details;
  past: {text: string; details: Details}[];
}

const VIEWS: [View, string][] = [
  ["map", "Map"],
  ["flow", "Flow"],
  ["code", "Code"],
  ["about", "About"],
];
const FIRST = /(^|\/)main\.luau?$/;

function useWindowSize() {
  const [size, setSize] = useState({width: window.innerWidth, height: window.innerHeight});
  useEffect(() => {
    const resized = () => setSize({width: window.innerWidth, height: window.innerHeight});
    window.addEventListener("resize", resized);
    return () => window.removeEventListener("resize", resized);
  }, []);
  return size;
}

export default function App() {
  const bridge = useBridge<Command, Event>();
  const {width, height} = useWindowSize();
  const [title, setTitle] = useState("");
  const [isFolder, setIsFolder] = useState(false);
  const [making, setMaking] = useState(false);
  const [managing, setManaging] = useState(false);
  const [plugins, setPlugins] = useState<{all: PluginFile[]; folder: string; documents: string}>({all: [], folder: "", documents: ""});
  const [off, setOff] = useState(readOff);
  const [aboutFile, setAboutFile] = useState<string | null>(null);
  const [place, setPlace] = useState("");
  const [refused, setRefused] = useState("");
  const [files, setFiles] = useState<Source[]>([]);
  const [namesFile, setNamesFile] = useState<string | null>(null);
  const [texts, setTexts] = useState<Texts>({});
  const [saved, setSaved] = useState<Texts>({});
  const [past, setPast] = useState<Change[][]>([]);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [shown, setShown] = useState("");
  const [view, setView] = useState<View>("flow");
  const [spot, setSpot] = useState<Spot | null>(null);
  const [showsList, setShowsList] = useState(false);
  const [wanted, setWanted] = useState<Target | null>(null);
  const [wantsSimple, setSimple] = useSimple();
  const {host, receive, save} = useFlowHost(
    (text) => bridge.dispatch({type: "read", text}),
    () => unsaved.forEach((name) => bridge.dispatch({type: "save", name, text: texts[name]!})),
  );
  useBridgeEvent<Event>((event) => {
    switch (event.type) {
      case "project": {
        const all = [event.manifest, event.names].reduce<NewFile[]>((own, one) => (one === null ? own : [...own, one]), event.files);
        const own = Object.fromEntries(all.map(({name, text}) => [name, text]));
        setTitle(event.name);
        setIsFolder(event.folder);
        setMaking(false);
        setRefused(event.files.length === 0 ? `${event.name} has no Luau scripts.` : "");
        setFiles(event.files);
        setNamesFile(event.names?.name ?? null);
        setAboutFile(event.manifest?.name ?? null);
        setManaging(false);
        setTexts(own);
        setSaved(own);
        setPast([]);
        setEditing(null);
        setSpot(null);
        setShown((event.files.find(({name}) => FIRST.test(name)) ?? event.files[0])?.name ?? "");
        return setView(event.files.length > 1 ? "map" : "flow");
      }
      case "plugins":
        return setPlugins({all: event.plugins, folder: event.folder, documents: event.documents});
      case "place":
        return setPlace(event.folder);
      case "refused":
        return setRefused(event.text);
      case "answer":
        receive(event.text, event.answer);
        if (event.answer.problem !== "") return;
        return setFiles((all) => all.map((file) => (texts[file.name] === event.text && file.text !== event.text ? {name: file.name, text: event.text, body: event.answer.body} : file)));
      case "saved":
        return setSaved((all) => ({...all, [event.name]: event.text}));
    }
  });
  useEffect(() => bridge.dispatch({type: "ready"}), []);

  const active = useMemo(() => plugins.all.filter(({id}) => !off.includes(id)).map(loaded), [plugins, off]);
  const {pack, id: plugin, kind} = useMemo(() => chosenFor(active, files, aboutFile !== null), [active, files, aboutFile]);
  const about = aboutFile === null || kind.about === undefined ? undefined : texts[aboutFile];
  const makings = [...active.flatMap((one) => (one.plugin?.project === undefined ? [] : [{kind: one.plugin.project, folder: one.folder}])), {kind: NEW_PROGRAM, folder: plugins.documents}];
  const simple = wantsSimple;
  const namesText = namesFile === null ? "" : texts[namesFile]!;
  const details = useMemo(() => readDetails(namesText), [namesText]);
  const project = useMemo(() => (view === "map" ? readProject(files, pack, namesFrom(details)) : null), [files, pack, view, details]);
  const mapPack = useMemo(() => (project === null ? pack : {...pack, own: ownedIn(project, pack, details)}), [project, pack, details]);
  const unsaved = new Set(Object.keys(texts).filter((name) => texts[name] !== saved[name]));
  useEffect(() => bridge.dispatch({type: "unsaved", count: unsaved.size}), [unsaved.size]);
  const text = texts[shown] ?? "";
  const write = (changes: Change[]) => {
    setTexts({...texts, ...Object.fromEntries(changes.map(({name, text: next}) => [name, next]))});
    for (const {name, text: next} of changes) {
      if (name !== namesFile && name !== aboutFile && (name !== shown || view === "code")) bridge.dispatch({type: "read", text: next});
    }
  };
  const change = (changes: Change[], next = details) => {
    const all = next === details || namesFile === null ? changes : [...changes, {name: namesFile, text: writtenDetails(next)}];
    if (all.length === 0) return;
    setPast([...past, all.map(({name}) => ({name, text: texts[name] ?? ""}))]);
    write(all);
  };
  const changeOne = (name: string, next: string) => change([{name, text: next}]);
  const onRename = namesFile === null ? undefined : (key: string, title: string) => change([], withDetail(details, key, {title}));
  const undo = () => {
    if (editing !== null) return setEditing({...editing, ...editing.past.at(-1)!, past: editing.past.slice(0, -1)});
    write(past.at(-1)!);
    setPast(past.slice(0, -1));
  };
  const editSaved = (component: Component) => {
    const text = componentText(component);
    const own = [component, ...(component.uses ?? [])].filter(({holes}) => holes !== undefined);
    setEditing({component, text, details: Object.fromEntries(own.map((one) => [flowKey(COMPONENT_FILE, nameIn(text, one)), detailOf(one)])), past: []});
  };
  const changeSaved = ({text, details: old, past: before, component}: Editing, [first]: Change[], next = old) => setEditing({component, text: first?.text ?? text, details: next, past: [...before, {text, details: old}]});
  const show = (target: Target) => {
    setShown(target.source.name);
    setWanted(target);
    setView("flow");
  };
  const pick = (name: string) => {
    setShown(name);
    setWanted(null);
    setView("flow");
  };
  const helpers = about === undefined ? "" : (kind.folderOf?.(kind.about!.read(about)) ?? "");
  const newFile = (words: string) => {
    const own = fileNameOf(words);
    const name = `${helpers}${own}.luau`;
    const text = emptyFile(own);
    setFiles([...files, {name, text: "", body: EMPTY_BLOCK}]);
    changeOne(name, text);
    pick(name);
    bridge.dispatch({type: "read", text});
  };
  const fileProblem = (words: string) => {
    const own = fileNameOf(words);
    return nameProblem(own, texts[`${helpers}${own}.luau`] !== undefined);
  };
  const room = {width, height: height - BAR};
  const isMaking = making || files.length === 0;
  const isAway = isMaking || managing;
  const turn = (id: string) => {
    const next = off.includes(id) ? off.filter((one) => one !== id) : [...off, id];
    keepOff(next);
    setOff(next);
  };
  const canShow = (key: View) => (key === "map" ? isFolder : key === "code" ? !simple : key !== "about" || about !== undefined);
  return (
    <div className="app">
      <div className="app-bar">
        <Icon name="path" color={COLORS.area} />
        <span className="strong">{isAway ? "Luau Flow" : isFolder ? title : shown}</span>
        {!isAway && VIEWS.filter(([key]) => canShow(key)).map(([key, name]) => (
          <button key={key} className={view === key ? "action on" : "action"} onClick={() => {
            setEditing(null);
            setView(key);
          }}>
            {name}
          </button>
        ))}
        {!isAway && (
          <button className="action" disabled={(editing ?? {past}).past.length === 0} onClick={undo}>
            <Icon name="undo" size={12} />
            <span>Undo</span>
          </button>
        )}
        {!isAway && isFolder && !simple && <NameField button="New file" hint="What is it for?" problemOf={fileProblem} onMake={newFile} />}
        {!isAway && isFolder && (!simple || files.length > 1) && (view === "flow" || view === "code") && <span className="quiet">{shown}</span>}
        <div className="grow" />
        {!isAway && (
          <div className="app-mode">
            <button className={simple ? "action on" : "action"} onClick={() => {
              setSimple(true);
              if (view === "code") setView("flow");
            }}>
              Simple
            </button>
            <button className={simple ? "action" : "action on"} onClick={() => setSimple(false)}>
              Everything
            </button>
          </div>
        )}
        {!isAway && (
          <button className="action" onClick={() => setMaking(true)}>
            New
          </button>
        )}
        {!simple && (
          <button className="action" onClick={() => bridge.dispatch({type: "open", folder: false})}>
            Open file
          </button>
        )}
        <button className="action" onClick={() => bridge.dispatch({type: "open", folder: true})}>
          Open folder
        </button>
        <button className={managing ? "action on" : "action"} onClick={() => setManaging(!managing)}>
          Plugins
        </button>
        {!isAway && (
          <button className={unsaved.size === 0 ? "action" : "action primary"} onClick={save}>
            {unsaved.size === 0 ? "Saved" : unsaved.size === 1 ? "Save" : `Save ${unsaved.size} files`}
          </button>
        )}
      </div>
      {managing && <PluginsPage plugins={plugins.all} active={active} folder={plugins.folder} onTurn={turn} />}
      {isMaking && !managing && (
        <NewProjectPage
          makings={makings}
          place={place}
          problem={refused}
          onPlace={(folder) => bridge.dispatch({type: "place", folder})}
          onMake={(chosen, folder, own) => bridge.dispatch({type: "create", place: chosen, folder, files: own})}
          onOpen={() => bridge.dispatch({type: "open", folder: true})}
          onBack={files.length === 0 ? undefined : () => setMaking(false)}
        />
      )}
      {!isAway && <div className="app-body">
        {view === "about" && about !== undefined && <AboutPage kind={kind} file={kind.about!} text={about} onChange={(next) => changeOne(aboutFile!, next)} />}
        {view === "map" && project !== null && showsList && <MapView project={project} pack={mapPack} title={title} {...room} onOpen={show} onFile={pick} onMap={() => setShowsList(false)} onRename={onRename} />}
        {view === "map" && project !== null && !showsList && <SheetView simple={simple} project={project} pack={mapPack} title={title} {...room} unsaved={unsaved} spot={spot} onSpot={setSpot} onOpen={show} onFile={pick} onList={() => setShowsList(true)} />}
        {view === "flow" && editing !== null && (
          <FlowEditor
            key={`saved ${editing.component.name}`}
            name={COMPONENT_FILE}
            who="any"
            textOf={() => editing.text}
            pack={pack}
            plugin={plugin}
            simple
            host={host}
            {...room}
            onChange={(changes, next) => changeSaved(editing, changes, next)}
            details={editing.details}
            editing={editing.component}
            onEditSaved={editSaved}
            onLeave={() => setEditing(null)}
          />
        )}
        {view === "flow" && editing === null && (
          <FlowEditor
            name={shown}
            who="any"
            textOf={(name) => texts[name] ?? ""}
            files={files}
            wanted={wanted}
            pack={pack}
            plugin={plugin}
            simple={simple}
            host={host}
            {...room}
            onChange={change}
            onShow={show}
            details={namesFile === null ? undefined : details}
            onEditSaved={editSaved}
            onMap={isFolder ? () => setView("map") : undefined}
          />
        )}
        {view === "code" && (
          <textarea className="app-code" style={room} value={withSpaces(text)} onChange={(event) => changeOne(shown, usesTabs(text) ? withTabs(event.target.value) : event.target.value)} />
        )}
      </div>}
    </div>
  );
}
