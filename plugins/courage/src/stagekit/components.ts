import type {Component, Group} from "../plugin";

const PLAYER = "Courage.Player";
const MOTION = "stagekit_motion as Motion";
const HOOKS = "Courage.Hooks";
const ACTOR_LIST = "stagekit_actor_list as ActorList";
const MEMORY = "stagekit_memory as Memory";

const part = (name: string, title: string, note: string, settings: string, example: string, needs: string[], body: string): Component => ({
  name: `Script:${name}`,
  title,
  note,
  settings,
  needs,
  call: `self:${name}(${example})`,
  code: `function Script:${name}(${settings})\n${body
    .split("\n")
    .map((line) => (line === "" ? "" : `\t${line}`))
    .join("\n")}\nend`,
});

export const wayToLink = part("wayToLink", "Way to Link", "Gives the way to Link and how far he is", "view", "view", [PLAYER, MOTION], `local x, y, z = Player.get_position()
if not x then
	return vector.zero, math.huge
end
local way = vector.create(x, y, z) - Motion.spotOf(view)
return way, vector.magnitude(way)`);

export const isNear = part("isNear", "Link is near", "True while Link is closer than this", "view, reach", "view, 300", [PLAYER, MOTION], `local x, y, z = Player.get_position()
if not x then
	return false
end
return vector.magnitude(vector.create(x, y, z) - Motion.spotOf(view)) < reach`);

export const faceLink = part("faceLink", "Turn to Link", "Turns a little each frame. 1 is at once", "view, pace", "view, 0.1", [PLAYER, MOTION], `local x, y, z = Player.get_position()
if x then
	Motion.face(view, vector.create(x, y, z) - Motion.spotOf(view), pace)
end`);

export const moveUp = part("moveUp", "Move up or down", "Takes this many seconds. Below zero moves down", "view, height, seconds", "view, 200, 2", [], `local frames = math.max(1, math.floor(seconds * 30))
for _ = 1, frames do
	view.current.pos.y += height / frames
	self:wait(0)
end`);

export const moveBy = part("moveBy", "Move somewhere", "Slides along x and z in this many seconds", "view, x, z, seconds", "view, 300, 0, 2", [], `local frames = math.max(1, math.floor(seconds * 30))
for _ = 1, frames do
	view.current.pos.x += x / frames
	view.current.pos.z += z / frames
	self:wait(0)
end`);

export const spin = part("spin", "Spin", "Whole turns in this many seconds", "view, turns, seconds", "view, 1, 1", [MOTION], `local frames = math.max(1, math.floor(seconds * 30))
local start = view.shape_angle.y / 32768 * math.pi
for frame = 1, frames do
	view.shape_angle.y = Motion.angle(start + turns * 2 * math.pi * frame / frames)
	self:wait(0)
end`);

export const growTo = part("growTo", "Grow or shrink", "1 is the normal size", "view, size, seconds", "view, 2, 1", [], `local frames = math.max(1, math.floor(seconds * 30))
local step = (size - view.scale.x) / frames
for _ = 1, frames do
	view.scale.x += step
	view.scale.y += step
	view.scale.z += step
	self:wait(0)
end`);

export const shake = part("shake", "Shake", "Trembles on the spot, then stands as before", "view, reach, seconds", "view, 6, 0.5", [], `local x, z = view.current.pos.x, view.current.pos.z
for _ = 1, math.floor(seconds * 30) do
	view.current.pos.x = x + (math.random() * 2 - 1) * reach
	view.current.pos.z = z + (math.random() * 2 - 1) * reach
	self:wait(0)
end
view.current.pos.x, view.current.pos.z = x, z`);

export const waitForLink = part("waitForLink", "Wait for Link", "Goes on once Link is this close", "view, reach", "view, 300", [PLAYER, MOTION], `local distance = math.huge
while distance > reach do
	self:wait(0.1)
	local x, y, z = Player.get_position()
	if x then
		distance = vector.magnitude(vector.create(x, y, z) - Motion.spotOf(view))
	end
end`);

export const giveRupees = part("giveRupees", "Give rupees", "Below zero takes them", "amount", "10", [PLAYER], `local rupees = Player.get_rupees() + amount
Player.set_rupees(math.clamp(rupees, 0, Player.get_max_rupees()))`);

export const healLink = part("healLink", "Heal Link", "4 is one heart", "quarters", "4", [PLAYER], `Player.set_hearts(math.min(Player.get_hearts() + quarters, Player.get_max_hearts()))`);

export const hurtLink = part("hurtLink", "Hurt Link", "4 is one heart. Always leaves him a quarter", "quarters", "2", [PLAYER], `Player.set_hearts(math.max(Player.get_hearts() - quarters, 1))`);

export const chance = part("chance", "By chance", "True this often out of 100", "percent", "25", [], "return math.random() * 100 < percent");

export const cooledDown = part("cooledDown", "Not too often", "True once, then false until the seconds are over", "seconds", "2", [], `if self.isCooling then
	return false
end
self.isCooling = true
self:after(seconds, function()
	self.isCooling = false
end)
return true`);

export const waitUntilBeaten = part("waitUntilBeaten", "Wait until they are beaten", "Goes on once none of them is left around Link", "name", '"E_oc"', [PLAYER, MOTION, HOOKS, ACTOR_LIST], `local isLeft = true
while isLeft do
	self:wait(1)
	isLeft = false
	local x, y, z = Player.get_position()
	ActorList.each(function(actor)
		if x and ActorList.nameOf(actor) == name then
			local way = Motion.spotOf(Hooks.actorView(actor)) - vector.create(x, y, z)
			isLeft = isLeft or vector.magnitude(way) < 3000
		end
	end)
end`);

export const setSwitch = part("setSwitch", "Turn a switch", "Doors, chests and gates of the game react to switches", "view, number, on", "view, 1, true", [MEMORY], "Memory.setSwitch(number, view.current.roomNo, on)");

export const COMPONENT_GROUPS: Group<Component>[] = [
  {title: "Link", items: [isNear, waitForLink, wayToLink, faceLink, healLink, hurtLink, giveRupees]},
  {title: "Movement, waits until done", items: [moveUp, moveBy, spin, growTo, shake]},
  {title: "Rules", items: [chance, cooledDown, setSwitch, waitUntilBeaten]},
];
