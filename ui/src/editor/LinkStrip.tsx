import {useState} from "react";

import type {Project, Target, Trigger} from "../flow/project";

const MOST = 3;

interface Item {
  title: string;
  target: Target;
}

interface Group {
  label: string;
  items: Item[];
}

function groupsOf(target: Target, project: Project): Group[] {
  const own = project.triggers.filter((trigger) => trigger.target.node === target.node);
  const isOwn = ({target: {node}}: Trigger) => node === target.node;
  const byTitle = (triggers: Trigger[]) => [...new Map(triggers.map((one) => [one.heard.title, {title: one.heard.title, target: one.target}])).values()];
  const links = project.links();
  const starts = project.startedBy(target).filter((one) => own.length === 0 || target.node.kind !== "function" || !isOwn(one));
  return [
    {label: "Started by", items: target.node.name === undefined ? [] : byTitle(starts)},
    {label: own.length > 0 && target.node.name === undefined ? "Set up by" : "Used by", items: project.usedBy(target).map((user) => ({title: project.nameOf(user), target: user}))},
    {label: "Gets a value from", items: byTitle(links.filter(({to}) => isOwn(to)).map(({from}) => from))},
    {label: "Passes a value to", items: byTitle(links.filter(({from}) => isOwn(from)).map(({to}) => to))},
  ].filter(({items}) => items.length > 0);
}

function Links({group: {label, items}, onOpen}: {group: Group; onOpen: (target: Target) => void}) {
  const [showsAll, setShowsAll] = useState(false);
  const shown = showsAll ? items : items.slice(0, MOST);
  return (
    <div className="flow-link-row">
      <span className="quiet">{label}</span>
      {shown.map(({title, target}, at) => (
        <button key={at} className="link" onClick={() => onOpen(target)}>
          {title}
        </button>
      ))}
      {items.length > MOST && (
        <button className="link" onClick={() => setShowsAll(!showsAll)}>
          {showsAll ? "Show fewer" : `${items.length - MOST} more`}
        </button>
      )}
    </div>
  );
}

export const linkRows = (target: Target | undefined, project: Project) => (target === undefined ? [] : groupsOf(target, project));

export default function LinkStrip({groups, left, width, onOpen}: {groups: Group[]; left: number; width: number; onOpen: (target: Target) => void}) {
  return (
    <div className="flow-links" style={{left, maxWidth: width}}>
      {groups.map((group) => (
        <Links key={group.label} group={group} onOpen={onOpen} />
      ))}
    </div>
  );
}
