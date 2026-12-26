import {COLORS, type Group, type IconName, type Piece} from "../plugin";

const PLAYER = "Courage.Player";

const block = (icon: IconName, color: string) => (title: string, note: string, code: string, needs: string[] = []): Piece => ({title, note, code, needs, icon, color});

const decide = block("filter", COLORS.area);
const time = block("time", COLORS.path);
const act = block("play", COLORS.door);
const move = block("move", COLORS.stage);
const story = block("story", COLORS.chest);

export const BLOCK_GROUPS: Group<Piece>[] = [
  {
    title: "Ask the mod",
    items: [
      decide("If Link has an item", "One of the mod's own items", 'if self:hasItem("star_seed") then\nend'),
      decide("If a mission is over", "By the key of the mission", 'if self:missionDone("lost_cat") then\nend'),
      decide("If a setting is on", "What the player chose in the menu", 'if self:setting("hard") then\nend'),
    ],
  },
  {
    title: "Time",
    items: [
      time("Do later", "Once, after some seconds", "self:after(2, function()\nend)"),
      time("Do again and again", "Each time the seconds are over", "self:every(1, function()\nend)"),
      time("One after the other", "Steps that may wait", "self:start(function()\n\tself:wait(1)\nend)"),
      time("Wait", "Only inside one after the other", "self:wait(1)"),
      time("Stop a timer", "One that was kept", "self:stop(self.timer)"),
    ],
  },
  {
    title: "Make something happen",
    items: [
      act("Play a sound", "By number, or the name of your own", "self:playSound(13)"),
      act("Tell other objects", "Choose who reacts in the Inspector", 'self:emit("opened")'),
      act("Play a cutscene", "By its number in this stage", "self:playScene(1)"),
      act("Open the menu", "The menu of the mod", "self:openMenu()"),
      act("Dim the lights", "0 is dark, 1 is full, in some seconds", "self:setFires(0.2, 2)"),
    ],
  },
  {
    title: "Change this object",
    items: [
      move("Set the height", "From where it was placed", "view.current.pos.y = view.home.pos.y + 100"),
      move("Move a little", "Each time it runs", "view.current.pos.x += 5"),
      move("Set the size", "1 is normal", "view.scale.x, view.scale.y, view.scale.z = 2, 2, 2"),
      move("Turn", "65536 is a whole turn", "view.shape_angle.y = 16384"),
    ],
  },
  {
    title: "Link and the story",
    items: [
      story("Set his hearts", "4 is one heart", "Player.set_hearts(Player.get_max_hearts())", [PLAYER]),
      story("Set his rupees", "", "Player.set_rupees(Player.get_rupees() + 10)", [PLAYER]),
      story("Give an item", "One of the mod's own items", 'self:giveItem("star_seed")'),
      story("Take an item", "One of the mod's own items", 'self:takeItem("star_seed")'),
      story("Start a mission", "By its key", 'self:startMission("lost_cat")'),
      story("Finish a step", "Of a mission", 'self:finishStep("lost_cat")'),
    ],
  },
];
