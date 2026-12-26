import Icon, {COLORS} from "../controls/Icon";
import type {Loaded, PluginFile} from "./plugins";

export default function PluginsPage({plugins, active, folder, onTurn}: {plugins: PluginFile[]; active: Loaded[]; folder: string; onTurn: (id: string) => void}) {
  const rows = plugins.map((file) => ({...file, running: active.find(({id}) => id === file.id)}));

  return (
    <div className="mod-page">
      <div className="mod-box">
        <span className="mod-title">Plugins</span>
        <span className="quiet">Luau Flow knows Luau. A plugin teaches it the words of a game or a program.</span>
        {rows.map(({id, title, about, running}) => (
          <div key={id} className="mod-row">
            <Icon name="piece" size={14} color={running === undefined ? COLORS.quiet : COLORS.area} />
            <div className="flow-picker-words">
              <span className="strong">{title}</span>
              <span className={running?.problem ? "flow-wrong" : "guide-note"}>{running?.problem || about}</span>
            </div>
            <div className="grow" />
            {!running?.problem && (
              <button className={running === undefined ? "action" : "action on"} onClick={() => onTurn(id)}>
                {running === undefined ? "Off" : "On"}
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
