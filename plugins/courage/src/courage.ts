import {AUGMENT} from "./game";
import {joined, type Plugin} from "./plugin";
import {MOD} from "./mod";
import {KIT} from "./stagekit";

const USES_KIT = /require\("(stagekit_|[\w.]*\.stagekit_)|\bself:(hasItem|missionDone|setting|after|every|wait)\(/;
const IS_MOD = /require\("(Augment|Courage|Petrichor)\.|\bmod\(["'`\w]/;
const BOTH = joined(AUGMENT, KIT);

export {nearSpot} from "./stagekit/examples";
export {type Role, SCRIPTS} from "./stagekit/scripts";

export const COURAGE: Plugin = {
  packFor: (files, hasAbout) => {
    if (files.some(({text}) => USES_KIT.test(text))) return BOTH;
    return hasAbout || files.some(({text}) => IS_MOD.test(text)) ? AUGMENT : undefined;
  },
  project: MOD,
};
