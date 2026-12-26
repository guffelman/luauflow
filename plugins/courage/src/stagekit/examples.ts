import type {Example, FlowKind} from "../plugin";
import {cameTo} from "../game/components";
import {chance, cooledDown, faceLink, giveRupees, growTo, healLink, hurtLink, isNear, moveBy, moveUp, setSwitch, shake, spin, waitForLink, wayToLink} from "./components";

const PLAYER = "Courage.Player";
const ACTORS = "Courage.Actors";
const INPUT = "Courage.Input";
const WORLD = "Courage.World";
const MOTION = "stagekit_motion as Motion";
const MEMORY = "stagekit_memory as Memory";

type Rest = Pick<Example, "properties" | "events" | "needs" | "components">;

const group = (kind: FlowKind, topic: string, who: Example["who"]) => (title: string, note: string, flows: Example["flows"], rest: Rest = {}): Example => ({kind, topic, who, title, note, flows, ...rest});

const appears = group("triggered", "When it appears", "actor");
const arrives = group("triggered", "When Link arrives or leaves", "stage");
const nears = group("triggered", "When Link comes near", "actor");
const told = group("called", "When another object tells it", "actor");
const items = group("triggered", "Items and missions", "stage");
const gifts = group("triggered", "Items and missions", "actor");
const menus = group("triggered", "Menu and buttons", "any");
const buttons = group("triggered", "Menu and buttons", "stage");
const moves = group("looping", "Move", "actor");
const looks = group("looping", "Turn and size", "actor");
const follows = group("looping", "React to Link", "actor");
const watches = group("looping", "Watch the stage", "stage");
const loops = group("looping", "Loops inside a flow", "actor");
const laters = group("scheduled", "Once, later", "any");
const laterHere = group("scheduled", "Once, later", "actor");
const rounds = group("scheduled", "Again and again", "actor");
const stageRounds = group("scheduled", "Again and again", "stage");
const orders = group("scheduled", "One after the other", "actor");
const shows = group("scheduled", "One after the other", "stage");
const helpers = group("called", "Helpers with settings", "any");
const answers = group("called", "Helpers that answer", "actor");
const switches = group("called", "On, off and flip", "actor");
const uses = group("triggered", "When an item is used", "use");

export const nearSpot = (title: string, spot: string): Example => ({
  kind: "looping",
  topic: "When Link comes near",
  title,
  note: "",
  who: "stage",
  flows: {"tick(delta)": `if cameTo(${spot}, 300, self) then\nend`},
  components: [cameTo],
});

export const EXAMPLES: Example[] = [
  appears("Start twice as large", "Works for actors that use their size", {"create(actor, view)": "view.scale.x, view.scale.y, view.scale.z = 2, 2, 2"}),
  appears("Start at a random size", "Each one looks a little different", {"create(actor, view)": "local size = 0.8 + math.random() * 0.4\nview.scale.x, view.scale.y, view.scale.z = size, size, size"}),
  appears("Face a random way", "Good for rocks and plants", {"create(actor, view)": "view.shape_angle.y = Motion.angle(math.random() * 2 * math.pi)"}, {needs: [MOTION]}),
  appears("Start lower in the ground", "Set the depth in the Inspector", {"create(actor, view)": "view.current.pos.y = view.home.pos.y - self.depth"}, {properties: "depth = 50,"}),
  appears("Bring a friend", "Puts a pot beside it", {"create(actor, view)": 'local place = view.home.pos\nActors.spawn("carry00", place.x + 120, place.y, place.z)'}, {needs: [ACTORS]}),
  appears("Remember if it is open", "Looks at a switch of the room", {"create(actor, view)": "self.isOpen = Memory.isSwitch(self.switch, view.current.roomNo)"}, {needs: [MEMORY], properties: "switch = 1,"}),

  arrives("Heal Link on arrival", "Hearts are counted in quarters", {"enter()": "Player.set_hearts(Player.get_max_hearts())"}, {needs: [PLAYER]}),
  arrives("Welcome sound", "Plays once on arrival", {"enter()": "self:playSound(13)"}),
  arrives("Only on the first visit", "Counts while the game runs", {"enter()": "self.visits = (self.visits or 0) + 1\nif self.visits == 1 then\n\tself:playSound(13)\nend"}, {}),
  arrives("Start a mission on arrival", "Does nothing when it has started before", {"enter()": 'self:startMission("lost_cat")'}),
  arrives("A ring of pots around Link", "Eight pots in a circle", {"enter()": 'local x, y, z = Player.get_position()\nfor count = 1, 8 do\n\tlocal turn = count / 8 * 2 * math.pi\n\tActors.spawn("carry00", x + math.sin(turn) * 300, y, z + math.cos(turn) * 300)\nend'}, {needs: [PLAYER, ACTORS]}),
  arrives("Dark when he arrives, bright when he leaves", "Dims the lamps and flames", {"enter()": "self:setFires(0.2, 3)", "leave()": "self:setFires(1, 1)"}),
  arrives("Say which stage it is", "Shows in the Console", {"enter()": 'print("Link is in " .. World.current_stage())'}, {needs: [WORLD]}),

  nears("Greet him once", "Plays a sound the first time he is near", {"execute(actor, view)": "if not self.hasGreeted and self:isNear(view, self.reach) then\n\tself.hasGreeted = true\n\tself:playSound(12)\nend"}, {components: [isNear], properties: "reach = 300,"}),
  nears("Every time he comes and goes", "Tells other objects both times", {"execute(actor, view)": 'local isHere = self:isNear(view, self.reach)\nif isHere ~= self.wasHere then\n\tself.wasHere = isHere\n\tself:emit(if isHere then "arrived" else "left")\nend'}, {components: [isNear], properties: "reach = 300,", events: '"arrived", "left"'}),
  nears("Rise out of the ground", "Waits below until Link comes", {"create(actor, view)": "view.current.pos.y -= 300\nself:start(function()\n\tself:waitForLink(view, 600)\n\tself:shake(view, 4, 0.6)\n\tself:moveUp(view, 300, 1.5)\nend)"}, {components: [waitForLink, shake, moveUp]}),
  nears("Shy: sinks when he is near", "Comes back up when he is gone", {"execute(actor, view)": "local depth = if self:isNear(view, self.reach) then 200 else 0\nlocal wanted = view.home.pos.y - depth\nview.current.pos.y += (wanted - view.current.pos.y) * 0.1"}, {components: [isNear], properties: "reach = 350,"}),
  nears("Give rupees, not too often", "Ten rupees, then a rest of five seconds", {"execute(actor, view)": "if self:isNear(view, 150) and self:cooledDown(5) then\n\tself:giveRupees(10)\n\tself:playSound(112)\nend"}, {components: [isNear, cooledDown, giveRupees]}),
  nears("Hurt him when he touches it", "Half a heart, once a second", {"execute(actor, view)": "if self:isNear(view, 90) and self:cooledDown(1) then\n\tself:hurtLink(2)\nend"}, {components: [isNear, cooledDown, hurtLink]}),

  told("Open when told", "Link another object to open", {"create(actor, view)": "self.lift = 0", "open()": "self.lift = 300", "close()": "self.lift = 0", "execute(actor, view)": "local wanted = view.home.pos.y + self.lift\nview.current.pos.y += (wanted - view.current.pos.y) * 0.08"}),
  told("Open after three", "Three switches, three foes, three of anything", {"create(actor, view)": "self.count = 0", "add()": 'self.count += 1\nif self.count == self.needed then\n\tself:playSound(13)\n\tself:emit("reached")\nend'}, {properties: "needed = 3,", events: '"reached"'}),
  told("Pass it on after a moment", "Hears one object and tells the next", {"hear()": 'self:after(self.seconds, function()\n\tself:emit("passedOn")\nend)'}, {properties: "seconds = 1,", events: '"passedOn"'}),
  told("Turn a switch on and off", "Opens doors and gates of the game", {"create(actor, view)": "self.room = view.current.roomNo", "turnOn()": "Memory.setSwitch(self.switch, self.room, true)", "turnOff()": "Memory.setSwitch(self.switch, self.room, false)"}, {needs: [MEMORY], properties: "switch = 1,"}),
  told("Only in the right order", "Tell it with first, second and third", {"create(actor, view)": "self.step = 1", "try(number)": 'if number ~= self.step then\n\tself.step = 1\n\tself:playSound(74)\n\treturn\nend\nself.step += 1\nif self.step == 4 then\n\tself:playSound(13)\n\tself:emit("solved")\nend', "first()": "self:try(1)", "second()": "self:try(2)", "third()": "self:try(3)"}, {events: '"solved"'}),
  told("Play a cutscene when told", "By its number in this stage", {"show()": "self:playScene(self.scene)"}, {properties: "scene = 1,"}),

  items("When Link finds an item", "Asks which one it is", {"itemFound(key)": 'if key == "star_seed" then\n\tself:playSound(13)\nend'}),
  items("When he has both items", "Whichever he finds last", {"itemFound(key)": 'if self:hasItem("star_seed") and self:hasItem("moon_pearl") then\n\tself:playSound(13)\n\tself:startMission("lost_cat")\nend'}),
  items("When a mission is over", "Gives a full heart bar", {"missionMoved(key, step)": 'if key == "lost_cat" and self:missionDone(key) then\n\tself:healLink(80)\nend'}, {components: [healLink]}),
  items("Something new for each step", "One way for each step of a mission", {"missionMoved(key, step)": 'if step == 1 then\n\tprint("It has begun")\nelseif step == 2 then\n\tself:playSound(12)\nelse\n\tself:playSound(13)\nend'}),
  gifts("Trade an item for rupees", "When Link gives it to this one", {"given(key)": 'if key == "star_seed" then\n\tself:takeItem(key)\n\tself:giveRupees(100)\n\tself:playSound(114)\nend'}, {components: [giveRupees]}),
  gifts("Thank him, or shake its head", "Two answers to a gift", {"given(key)": "if key == self.wants then\n\tself:playSound(13)\nelse\n\tself:playSound(74)\nend"}, {properties: 'wants = "star_seed",'}),
  gifts("Finish a step with a gift", "Moves the mission on", {"given(key)": 'if key == "star_seed" then\n\tself:takeItem(key)\n\tself:finishStep("lost_cat")\nend'}),

  menus("A button of the menu", "By the name you gave it", {"pressed(name)": 'if name == "hello" then\n\tself:giveRupees(1)\nend'}, {components: [giveRupees]}),
  menus("A setting was changed", "Follows the menu at once", {"settingChanged(key, value)": 'if key == "hard" then\n\tself.speed = if value then 2 else 1\nend'}),
  buttons("Rupees on a button", "Up on the D-pad", {"tick(delta)": "if bit32.btest(Input.pad_trigger(0), Input.BUTTON.UP) then\n\tself:giveRupees(10)\nend"}, {needs: [INPUT], components: [giveRupees]}),
  buttons("Open the menu on a button", "Down on the D-pad", {"tick(delta)": "if bit32.btest(Input.pad_trigger(0), Input.BUTTON.DOWN) then\n\tself:openMenu()\nend"}, {needs: [INPUT]}),
  buttons("Lights on a button", "Left on the D-pad turns them down and up", {"tick(delta)": "if bit32.btest(Input.pad_trigger(0), Input.BUTTON.LEFT) then\n\tself.isDark = not self.isDark\n\tself:setFires(if self.isDark then 0.1 else 1, 1)\nend"}, {needs: [INPUT]}),

  uses("Drink it", "Shows it, drinks and uses it up", {"use()": 'self:hold()\nself:play("drink", 1.5)\nself:effect()\nself:take()'}),
  uses("Show it to someone near", "Calls given in the script of that person", {"use()": 'self:hold()\nself:play("show")\nlocal person = self:nearestFor("given", 300)\nif person then\n\tself:tell(person, "given")\nend'}),
  uses("Grow it in his hand", "A size for each moment", {"use()": 'self:hold()\nfor count = 1, 10 do\n\tself:resize(1 + count / 10)\n\tself:wait(0.05)\nend\nself:play("show")'}),

  moves("Float up and down", "Around the height it was placed at", {"create(actor, view)": "self.time = 0", "execute(actor, view)": "self.time += 1 / 30\nview.current.pos.y = view.home.pos.y + self.height * math.sin(self.time * self.speed)"}, {properties: "height = 40,\nspeed = 1.5,"}),
  moves("Go around in a circle", "Around the place it was put", {"create(actor, view)": "self.time = 0\nself.x, self.z = view.home.pos.x, view.home.pos.z", "execute(actor, view)": "self.time += 1 / 30\nview.current.pos.x = self.x + math.sin(self.time) * self.radius\nview.current.pos.z = self.z + math.cos(self.time) * self.radius"}, {properties: "radius = 200,"}),
  moves("Back and forth", "Like a guard, or a moving floor", {"create(actor, view)": "self.time = 0\nself.x = view.home.pos.x", "execute(actor, view)": "self.time += 1 / 30\nview.current.pos.x = self.x + math.sin(self.time * self.speed) * self.reach"}, {properties: "reach = 300,\nspeed = 1,"}),
  moves("Bounce", "Always above the ground it stands on", {"create(actor, view)": "self.time = 0", "execute(actor, view)": "self.time += 1 / 30\nview.current.pos.y = view.home.pos.y + math.abs(math.sin(self.time * 4)) * self.height"}, {properties: "height = 80,"}),
  moves("Tremble", "A little, all the time", {"execute(actor, view)": "view.current.pos.x = view.home.pos.x + (math.random() * 2 - 1) * self.reach\nview.current.pos.z = view.home.pos.z + (math.random() * 2 - 1) * self.reach"}, {properties: "reach = 2,"}),
  moves("Sink slowly while it is on", "Stops at a depth", {"execute(actor, view)": "if self.isSinking and view.current.pos.y > view.home.pos.y - 400 then\n\tview.current.pos.y -= 3\nend", "sink()": "self.isSinking = true"}),

  looks("Turn all the time", "One turn in some seconds", {"create(actor, view)": "self.time = 0", "execute(actor, view)": "self.time += 1 / 30\nview.shape_angle.y = Motion.angle(self.time / self.seconds * 2 * math.pi)"}, {needs: [MOTION], properties: "seconds = 4,"}),
  looks("Breathe", "Grows and shrinks a little", {"create(actor, view)": "self.time = 0", "execute(actor, view)": "self.time += 1 / 30\nlocal size = 1 + math.sin(self.time * 2) * 0.05\nview.scale.x, view.scale.y, view.scale.z = size, size, size"}),
  looks("Swing like a sign", "Turns left and right", {"create(actor, view)": "self.time = 0\nself.turn = view.home.angle.y / 32768 * math.pi", "execute(actor, view)": "self.time += 1 / 30\nview.shape_angle.y = Motion.angle(self.turn + math.sin(self.time * 2) * 0.4)"}, {needs: [MOTION]}),
  looks("Beat like a heart", "Quick growth, slow rest", {"create(actor, view)": "self.time = 0", "execute(actor, view)": "self.time += 1 / 30\nlocal beat = math.max(0, math.sin(self.time * 6)) ^ 4\nlocal size = 1 + beat * 0.15\nview.scale.x, view.scale.y, view.scale.z = size, size, size"}),

  follows("Look at Link", "Turns to him while he is near", {"execute(actor, view)": "if self:isNear(view, self.reach) then\n\tself:faceLink(view, 0.1)\nend"}, {components: [isNear, faceLink], properties: "reach = 600,"}),
  follows("Follow Link", "Walks on the ground and keeps some room", {"execute(actor, view)": "local way, distance = self:wayToLink(view)\nif distance > self.room and distance < self.reach then\n\tMotion.walk(view, vector.normalize(Motion.flat(way)), self.speed)\nend"}, {components: [wayToLink], needs: [MOTION], properties: "room = 150,\nreach = 1200,\nspeed = 6,"}),
  follows("Run from Link", "Stops when he is far enough", {"execute(actor, view)": "local way, distance = self:wayToLink(view)\nif distance < self.reach then\n\tMotion.walk(view, -vector.normalize(Motion.flat(way)), self.speed)\nend"}, {components: [wayToLink], needs: [MOTION], properties: "reach = 400,\nspeed = 8,"}),
  follows("Grow as he comes closer", "Twice as large right beside him", {"execute(actor, view)": "local _, distance = self:wayToLink(view)\nlocal size = 2 - math.clamp(distance / self.reach, 0, 1)\nview.scale.x, view.scale.y, view.scale.z = size, size, size"}, {components: [wayToLink], properties: "reach = 500,"}),
  follows("Float over his head", "Like a fairy", {"create(actor, view)": "self.time = 0", "execute(actor, view)": "self.time += 1 / 30\nlocal x, y, z = Player.get_position()\nif x then\n\tlocal place = view.current.pos\n\tplace.x += (x - place.x) * 0.1\n\tplace.y += (y + 220 + math.sin(self.time * 3) * 15 - place.y) * 0.1\n\tplace.z += (z - place.z) * 0.1\nend"}, {needs: [PLAYER]}),
  follows("Show how far it sees", "A ball in the game while the editor is connected", {"execute(actor, view)": 'local color = if self:isNear(view, self.reach) then "red" else "green"\nself:showBall(view.current.pos, self.reach, color)'}, {components: [isNear], properties: "reach = 300,"}),

  watches("Warn when hearts are low", "Once, until he is well again", {"tick(delta)": "local isLow = Player.get_hearts() <= 4\nif isLow and not self.wasLow then\n\tself:playSound(74)\nend\nself.wasLow = isLow"}, {needs: [PLAYER]}),
  watches("Count the time in this stage", "Shows it when Link leaves", {"enter()": "self.seconds = 0", "tick(delta)": "self.seconds += delta", "leave()": 'print("Stayed for " .. math.floor(self.seconds) .. " seconds")'}),
  watches("Catch him when he falls", "Heals him below a height", {"tick(delta)": "local x, y, z = Player.get_position()\nif x and y < -2000 and not self.hasFallen then\n\tself.hasFallen = true\n\tself:healLink(4)\nend"}, {needs: [PLAYER], components: [healLink]}),
  watches("When he changes rooms", "Sees the old and the new one", {"tick(delta)": 'local room = World.current_room()\nif self.room and room ~= self.room then\n\tprint("From room " .. self.room .. " to " .. room)\nend\nself.room = room'}, {needs: [WORLD]}),

  loops("Do it three times", "A loop that counts", {"create(actor, view)": "self:start(function()\n\tfor count = 1, 3 do\n\t\tself:playSound(12)\n\t\tself:wait(0.5)\n\tend\nend)"}),
  loops("Until Link comes", "A loop that waits for something", {"create(actor, view)": "self:start(function()\n\trepeat\n\t\tself:spin(view, 1, 2)\n\tuntil self:isNear(view, 300)\n\tself:playSound(13)\nend)"}, {components: [spin, isNear]}),
  loops("As long as it is awake", "Can be told to sleep", {"create(actor, view)": "self.isAwake = true\nself:start(function()\n\twhile self.isAwake do\n\t\tself:moveUp(view, 40, 0.5)\n\t\tself:moveUp(view, -40, 0.5)\n\tend\nend)", "sleep()": "self.isAwake = false"}, {components: [moveUp]}),
  loops("Walk through a list", "Visits one place after the other", {"create(actor, view)": "self:start(function()\n\tfor index, way in ipairs({ { 300, 0 }, { 0, 300 }, { -300, 0 }, { 0, -300 } }) do\n\t\tself:moveBy(view, way[1], way[2], 1)\n\t\tself:wait(0.5)\n\tend\nend)"}, {components: [moveBy]}),
  loops("Give up after ten tries", "Leaves the loop early when it works", {"create(actor, view)": "self:start(function()\n\tfor count = 1, 10 do\n\t\tself:wait(1)\n\t\tif self:isNear(view, 200) then\n\t\t\tself:playSound(13)\n\t\t\tbreak\n\t\tend\n\tend\nend)"}, {components: [isNear]}),

  laters("Two seconds later", "The rest of the flow does not wait", {"celebrate()": "self:after(2, function()\n\tself:playSound(13)\nend)"}),
  laterHere("Close again by itself", "Opens, waits and closes", {"open()": 'self:emit("opened")\nself:after(self.seconds, function()\n\tself:emit("closed")\nend)'}, {events: '"opened", "closed"', properties: "seconds = 5,"}),
  laterHere("Crumble after a step", "Falls a moment after Link stands on it", {"execute(actor, view)": "if not self.isLoose and self:isNear(view, 120) then\n\tself.isLoose = true\n\tself:start(function()\n\t\tself:shake(view, 5, 0.8)\n\t\tself:moveUp(view, -1500, 1.2)\n\t\tself:wait(3)\n\t\tview.current.pos.y = view.home.pos.y\n\t\tself.isLoose = false\n\tend)\nend"}, {components: [isNear, shake, moveUp]}),
  laterHere("Too late", "Ends the timer when he is quick enough", {"startClock()": 'self.timer = self:after(self.seconds, function()\n\tself:playSound(74)\n\tself:emit("tooLate")\nend)', "stopClock()": 'if self.timer then\n\tself:stop(self.timer)\n\tself:playSound(13)\n\tself:emit("inTime")\nend'}, {events: '"inTime", "tooLate"', properties: "seconds = 20,"}),

  rounds("Ring every few seconds", "Tells others each time", {"create(actor, view)": 'self:every(self.seconds, function()\n\tself:emit("rang")\nend)'}, {events: '"rang"', properties: "seconds = 5,"}),
  rounds("Hop now and then", "One time out of three", {"create(actor, view)": "self:every(2, function()\n\tif self:chance(33) then\n\t\tself:moveUp(view, 60, 0.2)\n\t\tself:moveUp(view, -60, 0.2)\n\tend\nend)"}, {components: [chance, moveUp]}),
  rounds("Tick faster and faster", "Ends with a bang", {"create(actor, view)": 'self:start(function()\n\tlocal pause = 1\n\twhile pause > 0.08 do\n\t\tself:playSound(138)\n\t\tself:wait(pause)\n\t\tpause *= 0.85\n\tend\n\tself:emit("ended")\nend)'}, {events: '"ended"'}),
  rounds("Heal him while he rests near", "A quarter each second", {"create(actor, view)": "self:every(1, function()\n\tif self:isNear(view, self.reach) then\n\t\tself:healLink(1)\n\tend\nend)"}, {components: [isNear, healLink], properties: "reach = 200,"}),
  rounds("Appear and vanish", "Two seconds each", {"create(actor, view)": "self:every(4, function()\n\tself:growTo(view, 0.01, 0.3)\n\tself:wait(2)\n\tself:growTo(view, 1, 0.3)\nend)"}, {components: [growTo]}),
  stageRounds("Lights that flicker", "Dim for a moment, at random times", {"enter()": "self:start(function()\n\twhile true do\n\t\tself:wait(2 + math.random() * 5)\n\t\tself:setFires(0.3, 0.1)\n\t\tself:wait(0.15)\n\t\tself:setFires(1, 0.1)\n\tend\nend)"}),
  stageRounds("A pot falls every ten seconds", "Above Link", {"enter()": 'self:every(10, function()\n\tlocal x, y, z = Player.get_position()\n\tif x then\n\t\tActors.spawn("carry00", x, y + 600, z)\n\tend\nend)'}, {needs: [PLAYER, ACTORS]}),
  stageRounds("Poison air", "Takes a quarter every three seconds", {"enter()": "self:every(3, function()\n\tself:hurtLink(1)\nend)"}, {components: [hurtLink]}),

  orders("Up, wait, down", "A lift that starts by itself", {"create(actor, view)": "self:start(function()\n\tself:moveUp(view, self.height, 2)\n\tself:wait(self.pause)\n\tself:moveUp(view, -self.height, 2)\nend)"}, {components: [moveUp], properties: "height = 400,\npause = 2,"}),
  orders("A lift that never stops", "Up and down with rests", {"create(actor, view)": "self:start(function()\n\twhile true do\n\t\tself:moveUp(view, self.height, 2)\n\t\tself:wait(self.pause)\n\t\tself:moveUp(view, -self.height, 2)\n\t\tself:wait(self.pause)\n\tend\nend)"}, {components: [moveUp], properties: "height = 400,\npause = 1,"}),
  orders("A door with weight", "Shakes, rises, and makes a sound", {"open(actor)": "self:start(function()\n\tself:shake(self.view, 3, 0.4)\n\tself:moveUp(self.view, 350, 2)\n\tself:playSound(13)\nend)", "create(actor, view)": "self.view = view"}, {components: [shake, moveUp]}),
  orders("Walk in a square", "Four sides, again and again", {"create(actor, view)": "self:start(function()\n\twhile true do\n\t\tself:moveBy(view, 400, 0, 2)\n\t\tself:moveBy(view, 0, 400, 2)\n\t\tself:moveBy(view, -400, 0, 2)\n\t\tself:moveBy(view, 0, -400, 2)\n\tend\nend)"}, {components: [moveBy]}),
  orders("Magic entrance", "Spins up from nothing", {"create(actor, view)": "view.scale.x, view.scale.y, view.scale.z = 0.01, 0.01, 0.01\nself:start(function()\n\tself:waitForLink(view, 500)\n\tself:growTo(view, 1.2, 0.4)\n\tself:growTo(view, 1, 0.15)\n\tself:spin(view, 2, 1)\n\tself:playSound(13)\nend)"}, {components: [waitForLink, growTo, spin]}),
  shows("Lights out, then a sound, then light", "A small show on arrival", {"enter()": "self:start(function()\n\tself:setFires(0, 1)\n\tself:wait(1.5)\n\tself:playSound(12)\n\tself:wait(1)\n\tself:setFires(1, 2)\nend)"}),
  shows("Three waves", "Each larger than the last", {"enter()": 'self:start(function()\n\tfor wave = 1, 3 do\n\t\tself:wait(5)\n\t\tlocal x, y, z = Player.get_position()\n\t\tfor count = 1, wave * 2 do\n\t\t\tActors.spawn("carry00", x + math.random(-400, 400), y, z + math.random(-400, 400))\n\t\tend\n\tend\n\tself:playSound(13)\nend)'}, {needs: [PLAYER, ACTORS]}),

  helpers("Your own block", "A name, settings and steps. It shows up under In this script", {"celebrate(times)": "self:start(function()\n\tfor count = 1, times do\n\t\tself:playSound(12)\n\t\tself:wait(0.4)\n\tend\nend)"}),
  helpers("Give a reward", "One block for hearts, rupees and a sound", {"reward(hearts, rupees)": "self:healLink(hearts * 4)\nself:giveRupees(rupees)\nself:playSound(13)"}, {components: [healLink, giveRupees]}),
  helpers("Say it only while testing", "A switch for messages", {"note(text)": "if self.isTesting then\n\tprint(text)\nend"}),
  helpers("Ask the price", "Takes rupees and says if there were enough", {"pay(price)": "if Player.get_rupees() < price then\n\tself:playSound(74)\n\treturn false\nend\nPlayer.set_rupees(Player.get_rupees() - price)\nreturn true"}, {needs: [PLAYER]}),
  answers("How far from home", "Gives a number", {"fromHome(view)": "local home = vector.create(view.home.pos.x, view.home.pos.y, view.home.pos.z)\nreturn vector.magnitude(Motion.spotOf(view) - home)"}, {needs: [MOTION]}),
  answers("Is Link above it", "Gives true or false", {"isBelowLink(view)": "local x, y, z = Player.get_position()\nreturn x ~= nil and y > view.current.pos.y + 50"}, {needs: [PLAYER]}),
  answers("Can it see Link", "False behind a wall", {"seesLink(actor, view)": "local way, distance = self:wayToLink(view)\nlocal from = Motion.spotOf(view) + vector.create(0, 100, 0)\nreturn distance < 1000 and Motion.isClear(from, from + way, actor)"}, {needs: [MOTION], components: [wayToLink]}),
  switches("On, off and flip", "Other objects can call all three", {"turnOn()": 'self.isOn = true\nself:emit("turnedOn")', "turnOff()": 'self.isOn = false\nself:emit("turnedOff")', "flip()": "if self.isOn then\n\tself:turnOff()\nelse\n\tself:turnOn()\nend"}, {events: '"turnedOn", "turnedOff"'}),
  switches("Only one time", "Forgets nothing until reset", {"pull()": "if self.isPulled then\n\treturn\nend\nself.isPulled = true\nself:playSound(13)", "reset()": "self.isPulled = false"}),
  switches("Turn a switch of the room", "With the block for switches", {"create(actor, view)": "self.view = view", "press()": "self:setSwitch(self.view, 1, true)"}, {components: [setSwitch]}),
];
