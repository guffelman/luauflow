import Icon, {COLORS} from "./Icon";
import type {Loaded} from "./plugins";

export default function PluginsPage({plugins, folder, off, onTurn}: {plugins: Loaded[]; folder: string; off: string[]; onTurn: (id: string) => void}) {
  return (
    <div className="mod-page">
      <div className="mod-box">
        <span className="mod-title">Plugins</span>
        <span className="quiet">Luau Flow knows Luau. A plugin teaches it the words of a game or a program.</span>
        {plugins.map(({id, title, about, problem}) => (
          <div key={id} className="mod-row">
            <Icon name="piece" size={14} color={off.includes(id) ? COLORS.quiet : COLORS.area} />
            <div className="flow-picker-words">
              <span className="strong">{title}</span>
              <span className={problem === "" ? "guide-note" : "flow-wrong"}>{problem === "" ? about : problem}</span>
            </div>
            <div className="grow" />
            {problem === "" && (
              <button className={off.includes(id) ? "action" : "action on"} onClick={() => onTurn(id)}>
                {off.includes(id) ? "Off" : "On"}
              </button>
            )}
          </div>
        ))}
        {plugins.length === 0 && <span className="guide-note">None yet.</span>}
        <span className="guide-note">{`Put others in ${folder}, then start Luau Flow again. A plugin can do whatever Luau Flow can, so only add ones you trust.`}</span>
      </div>
    </div>
  );
}
