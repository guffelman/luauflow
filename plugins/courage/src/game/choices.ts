import type {Choice, Kind} from "../plugin";
import names from "./choices.json";

const choicesOf = (rows: string[][]): Choice[] => rows.map(([code = "", title = "", group = "", note]) => ({code, title, group, note}));
const button = (code: string, title: string, group: string): Choice => ({code: `"${code}"`, title, group});

const sound = (code: string, title: string, group: string): Choice => ({code, title, group});

export const CHOICES: Partial<Record<Kind, Choice[]>> = {
  place: choicesOf(names.places),
  arrival: choicesOf(names.arrivals),
  creature: choicesOf(names.creatures),
  item: choicesOf(names.items),
  story: choicesOf(names.story),
  sound: [
    sound("13", "Puzzle solved", "Rewards"),
    sound("12", "Puzzle solved, the other tune", "Rewards"),
    sound("23", "Piece of heart", "Rewards"),
    sound("24", "Small item", "Rewards"),
    sound("112", "Green rupee", "Rewards"),
    sound("113", "Blue rupee", "Rewards"),
    sound("114", "Red rupee", "Rewards"),
    sound("59", "Wrong answer", "Menus"),
    sound("74", "Not allowed", "Menus"),
    sound("109", "Choose", "Menus"),
    sound("110", "Go back", "Menus"),
    sound("65537", "Link shouts", "Link"),
    sound("65561", "Link drinks", "Link"),
    sound("65621", "Link is hurt, the funny one", "Link"),
  ],
  button: [
    button("Z", "Z", "Buttons"),
    button("L", "L", "Buttons"),
    button("R", "R", "Buttons"),
    button("X", "X", "Buttons"),
    button("Y", "Y", "Buttons"),
    button("A", "A", "Buttons"),
    button("B", "B", "Buttons"),
    button("START", "Start", "Buttons"),
    button("UP", "Up", "D-pad"),
    button("DOWN", "Down", "D-pad"),
    button("LEFT", "Left", "D-pad"),
    button("RIGHT", "Right", "D-pad"),
  ],
};
