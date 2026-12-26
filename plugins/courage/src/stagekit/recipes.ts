import {giveItem, giveRupees, firstTime, hasItem, heal, isNight, keep, kept, makeNearLink, pay, playSound, say, setHour, setStory, takeTo} from "../game/components";
import {ARRIVAL, CREATURE, ITEM, MISSION, OWN_ITEM, SOUND, STORY, wholeHearts} from "../game/holes";
import {amount, chance, type Component, type Example, type Hole, words} from "../plugin";
import {setSwitch, waitUntilBeaten} from "./components";

type Asks = Record<string, Hole>;

const recipe = (who: string, topic: string, subject: string, moment: string) => (title: string, note: string, asks: Asks, code: string, components: Component[] = []): Example => ({kind: "triggered", who, topic, subject, title, note, asks, flows: {[moment]: code}, components});

const talks = recipe("actor", "Talking", "people", "spokenTo()");
const sells = recipe("actor", "Shops and services", "items", "spokenTo()");
const gifts = recipe("actor", "Gifts and rewards", "items", "spokenTo()");
const quests = recipe("actor", "Quests", "story", "spokenTo()");
const games = recipe("actor", "Games and dares", "enemies", "spokenTo()");
const nears = recipe("actor", "When Link comes near", "link", "linkNear()");
const comes = recipe("actor", "Coming and going", "time", "create(actor, view)");
const falls = recipe("actor", "Enemies", "enemies", "beaten(damage)");
const isHit = recipe("actor", "Enemies", "enemies", "hit(damage)");
const arrives = recipe("stage", "When Link arrives", "places", "enter()");

const text = (title: string, start: string) => words(title, start);
const GIVEN: Hole = {...ITEM, start: "33", about: "Drinks need an empty bottle, bombs a bag and arrows a bow"};
const PRICE = amount("Price in rupees", "20");
const REWARD = amount("Rupees he gets", "50");
const THANKS = text("What to say when he pays", "Thank you! Come again.");
const POOR = text("What to say when he has too few rupees", "You do not have enough rupees.");

const once = (inside: string) => `if firstTime("$me") then\n${inside}\nend`;

export const RECIPES: Example[] = [
  talks("Say something new", "After the words the game gives them", {words: text("What to say", "What a fine day in Hyrule.")}, "self:speak($words)"),
  talks("Say two things in a row", "Link presses A to go on", {first: text("First", "Have you heard?"), second: text("Then", "Something moves in the woods at night.")}, "self:speak($first)\nself:speak($second)"),
  talks("One thing by day, another by night", "Looks at the clock of the game", {day: text("By day", "Enjoy the sun!"), night: text("By night", "You should be in bed.")}, "if isNight() then\n\tself:speak($night)\nelse\n\tself:speak($day)\nend", [isNight]),
  talks("Something else the second time", "Remembers it for the whole save", {first: text("The first time", "I have not seen you before."), later: text("After that", "Good to see you again.")}, 'if firstTime("$me") then\n\tself:speak($first)\nelse\n\tself:speak($later)\nend', [firstTime]),
  talks("Say one of two things by chance", "Half of the time each", {one: text("One", "I like the spring."), other: text("The other", "I like the lake.")}, "if chance(50) then\n\tself:speak($one)\nelse\n\tself:speak($other)\nend", [chance]),
  talks("Ask Link a question", "Says something else for yes and for no", {question: text("The question", "Do you like fishing?"), yes: text("When he says yes", "Then we are friends!"), no: text("When he says no", "What a pity.")}, "if self:ask($question) then\n\tself:speak($yes)\nelse\n\tself:speak($no)\nend"),
  talks("Say something to a hero with an item", "And something else to everyone without it", {item: {...ITEM, title: "Which item"}, has: text("When he has it", "Where did you find that?"), without: text("When he does not", "Hello there.")}, "if hasItem($item) then\n\tself:speak($has)\nelse\n\tself:speak($without)\nend", [hasItem]),

  sells("Sell something", "Asks first, takes the rupees, gives the item", {item: {...GIVEN, title: "What is for sale"}, price: PRICE, question: text("The question", "Would you like to buy this?"), thanks: THANKS, poor: POOR}, "if self:ask($question) then\n\tif pay($price) then\n\t\tgiveItem($item)\n\t\tself:speak($thanks)\n\telse\n\t\tself:speak($poor)\n\tend\nend", [pay, giveItem]),
  sells("Sell one of two things", "Asks about the first, then about the second", {first: {...GIVEN, title: "The first thing"}, firstPrice: {...PRICE, title: "Its price"}, askFirst: text("Ask about it", "A piece of heart for 20 rupees?"), second: {...GIVEN, title: "The second thing", start: "44"}, secondPrice: {...PRICE, title: "Its price"}, askSecond: text("Ask about it", "Then maybe a shield for 20?"), poor: POOR}, "if self:ask($askFirst) then\n\tif pay($firstPrice) then\n\t\tgiveItem($first)\n\telse\n\t\tself:speak($poor)\n\tend\nelseif self:ask($askSecond) then\n\tif pay($secondPrice) then\n\t\tgiveItem($second)\n\telse\n\t\tself:speak($poor)\n\tend\nend", [pay, giveItem]),
  sells("Sell an item of the mod", "One you made on the Items page", {item: {...OWN_ITEM, title: "What is for sale"}, price: PRICE, question: text("The question", "Only here, only today. Do you want it?"), poor: POOR}, "if self:ask($question) then\n\tif pay($price) then\n\t\tself:giveItem($item)\n\telse\n\t\tself:speak($poor)\n\tend\nend", [pay]),
  sells("Heal Link for rupees", "A healer", {hearts: wholeHearts("How many hearts", "3"), price: PRICE, question: text("The question", "Shall I look at your wounds?"), poor: POOR}, "if self:ask($question) then\n\tif pay($price) then\n\t\theal($hearts)\n\telse\n\t\tself:speak($poor)\n\tend\nend", [pay, heal]),
  sells("A bed for the night", "He wakes up healed at this hour", {price: PRICE, hour: amount("The hour he wakes up", "7"), question: text("The question", "Do you need a bed?"), morning: text("In the morning", "Did you sleep well?"), poor: POOR}, "if self:ask($question) then\n\tif pay($price) then\n\t\tsetHour($hour)\n\t\theal(20)\n\t\tself:speak($morning)\n\telse\n\t\tself:speak($poor)\n\tend\nend", [pay, setHour, heal]),
  sells("Take Link somewhere", "A ferry, a guide or a bit of magic", {arrival: ARRIVAL, price: PRICE, question: text("The question", "Shall I take you there?"), poor: POOR}, "if self:ask($question) then\n\tif pay($price) then\n\t\ttakeTo($arrival)\n\telse\n\t\tself:speak($poor)\n\tend\nend", [pay, takeTo]),
  sells("Open a gate for rupees", "Turns a switch of the room", {number: amount("Number of the switch", "1"), price: PRICE, question: text("The question", "Do you want to pass?"), poor: POOR}, "if self:ask($question) then\n\tif pay($price) then\n\t\tself:setSwitch(self:body(), $number, true)\n\telse\n\t\tself:speak($poor)\n\tend\nend", [pay, setSwitch]),
  sells("Change the time for Link", "Asks, then moves the sun", {hour: amount("The hour", "20"), question: text("The question", "Shall we wait for the evening?")}, "if self:ask($question) then\n\tsetHour($hour)\nend", [setHour]),

  gifts("Give something one time", "Remembers it for the whole save", {item: {...GIVEN, title: "The gift"}, words: text("What to say", "Please take this with you.")}, once("\tself:speak($words)\n\tgiveItem($item)"), [firstTime, giveItem]),
  gifts("Give rupees one time", "Remembers it for the whole save", {count: REWARD, words: text("What to say", "You look like you need this.")}, once("\tself:speak($words)\n\tgiveRupees($count)"), [firstTime, giveRupees]),
  gifts("Give something at each visit", "Again when he comes back to the place", {item: {...GIVEN, title: "The gift", start: "31"}, words: text("What to say", "Fresh today!")}, "if not self.gave then\n\tself:speak($words)\n\tgiveItem($item)\n\tself.gave = true\nend", [giveItem]),
  gifts("Heal Link for free", "Each time he asks", {hearts: wholeHearts("How many hearts", "3"), words: text("What to say", "Rest a while.")}, "self:speak($words)\nheal($hearts)", [heal]),
  gifts("Beg for rupees", "And give luck in return", {price: PRICE, question: text("The question", "Could you spare some rupees?"), thanks: text("When he gives", "Bless you!"), item: {...GIVEN, title: "What he gets", start: "31"}}, "if self:ask($question) and pay($price) then\n\tself:speak($thanks)\n\tgiveItem($item)\nend", [pay, giveItem]),

  quests("Ask for an item, then reward him", "He keeps the item. The reward comes one time", {item: {...ITEM, title: "What they want to see"}, wish: text("Before he has it", "I would love to see one just once."), thanks: text("When he has it", "You found it! Take this."), count: REWARD}, 'if not hasItem($item) then\n\tself:speak($wish)\nelseif firstTime("$me") then\n\tself:speak($thanks)\n\tgiveRupees($count)\nend', [hasItem, firstTime, giveRupees]),
  quests("Trade for an item of the mod", "Takes it and gives something of the game", {item: {...OWN_ITEM, title: "What they want"}, gift: {...GIVEN, title: "What he gets"}, wish: text("When he does not have it", "Do you know where I can find one?"), question: text("When he has it", "Will you trade it?")}, "if not self:hasItem($item) then\n\tself:speak($wish)\nelseif self:ask($question) then\n\tself:takeItem($item)\n\tgiveItem($gift)\nend", [giveItem]),
  quests("Offer a mission", "One you made on the Missions page", {mission: MISSION, question: text("The question", "Will you help me?"), no: text("When he says no", "Come back when you change your mind.")}, "if self:ask($question) then\n\tself:startMission($mission)\nelse\n\tself:speak($no)\nend"),
  quests("Finish a step of a mission", "As soon as he speaks with them", {mission: MISSION, words: text("What to say", "So it was you who came to help!")}, "self:speak($words)\nself:finishStep($mission)"),
  quests("Make a story event happen", "Asks first", {event: STORY, question: text("The question", "Are you ready?")}, "if self:ask($question) then\n\tsetStory($event)\nend", [setStory]),
  quests("Give a secret for rupees", "He pays one time and can hear it again", {price: PRICE, question: text("The question", "I know a secret. Do you want to hear it?"), secret: text("The secret", "There is a cave behind the waterfall."), poor: POOR}, 'if kept("$me") == 1 then\n\tself:speak($secret)\nelseif self:ask($question) then\n\tif pay($price) then\n\t\tkeep("$me", 1)\n\t\tself:speak($secret)\n\telse\n\t\tself:speak($poor)\n\tend\nend', [kept, keep, pay]),

  games("Bet rupees", "Double or nothing", {bet: amount("The bet", "10"), prize: amount("What he wins", "20"), percent: amount("How often he wins, out of 100", "50"), question: text("The question", "Heads or tails for 10 rupees?"), won: text("When he wins", "You win!"), lost: text("When he loses", "Better luck next time."), poor: POOR}, "if self:ask($question) then\n\tif not pay($bet) then\n\t\tself:speak($poor)\n\telseif chance($percent) then\n\t\tgiveRupees($prize)\n\t\tself:speak($won)\n\telse\n\t\tself:speak($lost)\n\tend\nend", [pay, chance, giveRupees]),
  games("A riddle where yes is right", "Pays for the right answer, one time", {question: text("The riddle", "Does a Goron eat rocks?"), count: REWARD, right: text("When he is right", "Right! Here you go."), wrong: text("When he is wrong", "Wrong! Think again.")}, 'if self:ask($question) then\n\tself:speak($right)\n\tif firstTime("$me") then\n\t\tgiveRupees($count)\n\tend\nelse\n\tself:speak($wrong)\nend', [firstTime, giveRupees]),
  games("A riddle where no is right", "Pays for the right answer, one time", {question: text("The riddle", "Can a Cucco be beaten?"), count: REWARD, right: text("When he is right", "Right! Here you go."), wrong: text("When he is wrong", "Wrong! Think again.")}, 'if self:ask($question) then\n\tself:speak($wrong)\nelse\n\tself:speak($right)\n\tif firstTime("$me") then\n\t\tgiveRupees($count)\n\tend\nend', [firstTime, giveRupees]),
  games("Dare Link to fight", "Enemies appear around him. He is paid when all are beaten", {name: {...CREATURE, title: "Who he fights", start: '"E_oc"'}, count: amount("How many", "3"), question: text("The question", "Are you brave enough?"), won: text("When he wins", "What a fight!"), reward: REWARD}, "if self:ask($question) then\n\tmakeNearLink($name, $count)\n\tself:waitUntilBeaten($name)\n\tgiveRupees($reward)\n\tself:speak($won)\nend", [makeNearLink, waitUntilBeaten, giveRupees]),

  nears("Call out to Link", "A note in the corner, he can walk on", {who: text("Who calls", "Shopkeeper"), words: text("What they call", "Come in, come in!")}, "say($who, $words)", [say]),
  nears("Stop Link for a word", "He listens one time in each visit", {words: text("What to say", "Wait! It is dangerous out there.")}, "if not self.told then\n\tself.told = true\n\tself:speak($words)\nend"),
  nears("Play a sound", "Each time he comes near", {sound: SOUND}, "playSound($sound)", [playSound]),
  nears("Heal Link when he comes near", "One time in each visit", {hearts: wholeHearts("How many hearts", "1")}, "if not self.healed then\n\tself.healed = true\n\theal($hearts)\nend", [heal]),
  nears("Ambush", "Enemies appear around Link, one time in each visit", {name: {...CREATURE, title: "Who appears", start: '"E_oc"'}, count: amount("How many", "2")}, "if not self.sprung then\n\tself.sprung = true\n\tmakeNearLink($name, $count)\nend", [makeNearLink]),

  comes("Only here by day", "Gone when Link arrives at night", {}, "if isNight() then\n\tself:vanish()\nend", [isNight]),
  comes("Only here by night", "Gone when Link arrives by day", {}, "if not isNight() then\n\tself:vanish()\nend", [isNight]),
  comes("Here now and then", "By chance at each visit", {percent: amount("How often, out of 100", "50")}, "if not chance($percent) then\n\tself:vanish()\nend", [chance]),
  comes("Only here for a hero with an item", "Gone until Link has it", {item: ITEM}, "if not hasItem($item) then\n\tself:vanish()\nend", [hasItem]),

  falls("Pay for beating it", "Rupees go straight to the wallet", {count: amount("Rupees", "10")}, "giveRupees($count)", [giveRupees]),
  falls("Heal Link for beating it", "Never above his full hearts", {hearts: wholeHearts("How many hearts", "1")}, "heal($hearts)", [heal]),
  falls("Now and then it leaves an item", "By chance", {item: {...GIVEN, start: "31"}, percent: amount("How often, out of 100", "25")}, "if chance($percent) then\n\tgiveItem($item)\nend", [chance, giveItem]),
  falls("Another one appears", "Beat one and more come", {name: {...CREATURE, title: "Who appears", start: '"E_oc"'}, count: amount("How many", "2"), percent: amount("How often, out of 100", "50")}, "if chance($percent) then\n\tmakeNearLink($name, $count)\nend", [chance, makeNearLink]),
  falls("Beating it opens something", "Turns a switch of the room", {number: amount("Number of the switch", "1"), sound: SOUND}, "self:setSwitch(self:body(), $number, true)\nplaySound($sound)", [setSwitch, playSound]),
  isHit("Call for help when hit", "One time for each enemy", {name: {...CREATURE, title: "Who comes", start: '"E_oc"'}, count: amount("How many", "1")}, "if not self.called then\n\tself.called = true\n\tmakeNearLink($name, $count)\nend", [makeNearLink]),

  arrives("Say welcome", "A note in the corner at each visit", {title: text("Title", "Welcome"), detail: text("Text", "Stay as long as you like.")}, "say($title, $detail)", [say]),
  arrives("Tell a story the first time", "Link presses A to go on", {first: text("First", "Long ago, this place was full of life."), second: text("Then", "Now only the wind is left.")}, once("\tself:speak($first)\n\tself:speak($second)"), [firstTime]),
  arrives("Always this hour here", "The sun moves when Link arrives", {hour: amount("The hour", "20")}, "setHour($hour)", [setHour]),
  arrives("Enemies wait at night", "None by day", {name: {...CREATURE, title: "Who waits", start: '"E_oc"'}, count: amount("How many", "3")}, "if isNight() then\n\tmakeNearLink($name, $count)\nend", [isNight, makeNearLink]),
  arrives("A gift for finding this place", "One time", {item: GIVEN, words: text("What to say", "You found a secret place!")}, once("\tself:speak($words)\n\tgiveItem($item)"), [firstTime, giveItem]),
  arrives("Ask for a toll", "Sends him back when he does not pay", {price: PRICE, question: text("The question", "Pay to enter?"), arrival: {...ARRIVAL, title: "Where he goes when he does not pay"}}, "if not self:ask($question) or not pay($price) then\n\ttakeTo($arrival)\nend", [pay, takeTo]),
];
