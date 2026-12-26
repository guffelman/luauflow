import {COURAGE} from "./courage";
import type {Plugin} from "./plugin";

declare const luauflow: {add: (plugin: Plugin) => void};

luauflow.add(COURAGE);
