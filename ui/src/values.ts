import {valueLook} from "./looks";
import type {Group, Piece} from "./pack";

const value = (kind: string, title: string, note: string, code: string): Piece => ({title, note, code, icon: valueLook(kind).icon, color: valueLook(kind).color});

export const VALUE_GROUPS: Group<Piece>[] = [
  {
    title: "Replace it with",
    items: [
      value("number", "A number", "Such as 1, 0.5 or 0xFF", "1"),
      value("text", "Text", "In quotes", '"text"'),
      value("filled text", "Text with values", "Put values between { and }", "`text {1}`"),
      value("yes or no", "Yes", "true", "true"),
      value("yes or no", "No", "false", "false"),
      value("nothing", "Nothing", "nil", "nil"),
      value("name", "A named value", "Any name the flow knows", "value"),
      value("table", "A list", "Things in order", "{ 1, 2, 3 }"),
      value("table", "A table with names", "Each thing has a name", '{ name = "text" }'),
      value("call", "The answer of a block", "Calls it and uses what it gives", "answer()"),
      value("function", "A flow", "Steps that something else runs", "function()\nend"),
      value("rest", "All other settings", "Only in a flow that takes any number", "..."),
    ],
  },
  {
    title: "Calculate with it",
    items: [
      value("binary", "Add", "", "$ + 1"),
      value("binary", "Take away", "", "$ - 1"),
      value("binary", "Multiply", "", "$ * 2"),
      value("binary", "Divide", "", "$ / 2"),
      value("binary", "Divide, whole number", "", "$ // 2"),
      value("binary", "What is left after dividing", "", "$ % 2"),
      value("binary", "To the power of", "", "$ ^ 2"),
      value("unary", "Negative", "", "-$"),
      value("binary", "Join texts", "", '$ .. "text"'),
      value("unary", "How many", "Length of a list or text", "#$"),
    ],
  },
  {
    title: "Compare it",
    items: [
      value("binary", "Is the same as", "", "$ == 1"),
      value("binary", "Is not", "", "$ ~= 1"),
      value("binary", "Is less than", "", "$ < 1"),
      value("binary", "Is at most", "", "$ <= 1"),
      value("binary", "Is more than", "", "$ > 1"),
      value("binary", "Is at least", "", "$ >= 1"),
      value("binary", "And", "Both must be true", "$ and true"),
      value("binary", "Or", "One is enough", "$ or false"),
      value("unary", "Not", "The opposite", "not $"),
      value("choice", "One or the other", "Decides between two values", "if true then $ else nil"),
    ],
  },
  {
    title: "Take a part of it",
    items: [
      value("field", "A field", "By its name", "$.name"),
      value("item", "An item", "By its number or key", "$[1]"),
      value("call", "Ask it", "Calls one of its own blocks", "$:name()"),
      value("group", "Put it in brackets", "Happens first", "($)"),
      value("cast", "Treat it as a type", "For the type checker", "($ :: any)"),
    ],
  },
];
