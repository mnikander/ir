import { describe, it } from "@std/testing/bdd";
import { expect } from "@std/expect";
import * as MIR from "../../src/middle/middle_grammar.ts";
import { print } from "../../src/middle/print.ai.ts";

describe("MIR printer", () => {
  it("prints empty and typed structural nodes", () => {
    const empty: MIR.Program = ["program"];
    expect(print(empty)).toBe("\n(program)\n");

    const input: MIR.Program = [
      "program",
      [
        "function",
        ["parameters", ["Int"], ["Borrowed", ["Borrowed", ["Int"]]]],
        ["locals"],
        ["result", ["Borrowed", ["Int"]]],
      ],
    ];
    expect(print(input)).toBe(`
(program
  (function
    (parameters Int (Borrowed (Borrowed Int)))
    (locals)
    (result (Borrowed Int))))
`);

    const empty_blocks: MIR.Program = [
      "program",
      [
        "function",
        ["parameters"],
        ["locals", ["Int"], ["Int"]],
        ["result", ["Int"]],
        ["block", ["bindings"], ["instructions"]],
        ["block", ["bindings", "%0", "%1"], ["instructions"]],
      ],
    ];
    expect(print(empty_blocks)).toBe(`
(program
  (function
    (parameters)
    (locals Int Int)
    (result Int)
    (block
      (bindings)
      (instructions))
    (block
      (bindings %0 %1)
      (instructions))))
`);
  });

  it("prints bindings, calls, memory operations, and multiple functions", () => {
    const input: MIR.Program = [
      "program",
      [
        "function",
        ["parameters", ["Int"]],
        ["locals", ["Int"], ["Int"], ["Int"], ["Int"], ["Borrowed", ["Int"]], [
          "Borrowed",
          ["Borrowed", ["Int"]],
        ], ["Borrowed", ["Int"]]],
        ["result", ["Borrowed", ["Int"]]],
        [
          "block",
          ["bindings", "%0"],
          [
            "instructions",
            ["let", "%1", ["call", "@0", ["copy", "%0"], [
              "move",
              "%2",
            ]]],
            ["let", "%2", ["call", "@1"]],
            ["let", "%3", ["identity", ["literal", 42]]],
            ["let", "%4", ["identity", ["copy", "%3"]]],
            ["let", "%5", ["identity", ["borrow", "%4"]]],
            ["let", "%6", ["identity", ["borrow", "%5"]]],
            ["let", "%7", ["load", ["move", "%6"]]],
            ["drop", "%5"],
            ["return", "%7"],
          ],
        ],
        ["block", ["bindings"], ["instructions"]],
      ],
      [
        "function",
        ["parameters", ["Int"]],
        ["locals"],
        ["result", ["Int"]],
        ["block", ["bindings", "%0"], ["instructions", ["return", "%0"]]],
      ],
    ];
    expect(print(input)).toBe(`
(program
  (function
    (parameters Int)
    (locals Int Int Int Int (Borrowed Int) (Borrowed (Borrowed Int)) (Borrowed Int))
    (result (Borrowed Int))
    (block
      (bindings %0)
      (instructions
        (let %1 (call @0 (copy %0) (move %2)))
        (let %2 (call @1))
        (let %3 (identity (constant 42)))
        (let %4 (identity (copy %3)))
        (let %5 (identity (borrow %4)))
        (let %6 (identity (borrow %5)))
        (let %7 (load (move %6)))
        (drop %5)
        (return %7)))
    (block
      (bindings)
      (instructions)))
  (function
    (parameters Int)
    (locals)
    (result Int)
    (block
      (bindings %0)
      (instructions
        (return %0)))))
`);
  });

  it("prints every arithmetic, comparison, and control-flow instruction", () => {
    const binary_tags = [
      "add",
      "subtract",
      "multiply",
      "divide",
      "remainder",
      "minimum",
      "maximum",
      "equal",
      "unequal",
      "less",
      "less_equal",
      "greater",
      "greater_equal",
    ] as const;
    const lines: MIR.Line[] = binary_tags.map((tag, index) => [
      "let",
      MIR.variable_id(index),
      [tag, ["copy", "%0"], ["move", "%1"]],
    ]);
    lines.push(
      ["let", "%13", ["negate", ["copy", "%2"]]],
      ["branch", ["literal", 0], "^1", "^2"],
      ["return", "%13"],
    );
    const input: MIR.Program = [
      "program",
      ["function", ["parameters"], ["locals"], ["result", ["Int"]], ["block", [
        "bindings",
      ], ["instructions", ...lines]]],
    ];
    const expected_lines = binary_tags.map((tag, index) =>
      `        (let %${index} (${tag} (copy %0) (move %1)))`
    );
    expect(print(input)).toBe(`
(program
  (function
    (parameters)
    (locals)
    (result Int)
    (block
      (bindings)
      (instructions
${expected_lines.join("\n")}
        (let %13 (negate (copy %2)))
        (branch (constant 0) ^1 ^2)
        (return %13)))))
`);
  });

  it("prints a goto without arguments", () => {
    const input: MIR.Program = [
      "program",
      ["function", ["parameters"], ["locals"], ["result", ["Int"]], ["block", [
        "bindings",
      ], ["instructions", ["goto", "^42"]]]],
    ];
    expect(print(input)).toBe(`
(program
  (function
    (parameters)
    (locals)
    (result Int)
    (block
      (bindings)
      (instructions
        (goto ^42)))))
`);
  });

  it("prints ordered bindings, edge arguments, and branch targets", () => {
    const input: MIR.Program = [
      "program",
      [
        "function",
        ["parameters", ["Int"], ["Int"]],
        ["locals", ["Int"], ["Int"], ["Int"], ["Int"], ["Int"], ["Int"]],
        ["result", ["Int"]],
        [
          "block",
          ["bindings", "%0", "%1"],
          ["instructions", ["goto", "^1", ["copy", "%0"], ["move", "%1"], [
            "literal",
            42,
          ]]],
        ],
        [
          "block",
          ["bindings", "%2", "%3", "%4"],
          ["instructions", [
            "branch",
            ["copy", "%3"],
            "^4",
            "^5",
          ]],
        ],
        ["block", ["bindings", "%5", "%6"], ["instructions", ["return", "%5"]]],
        ["block", ["bindings", "%7"], ["instructions", ["return", "%7"]]],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["goto", "^2", ["copy", "%4"], ["literal", 7]],
          ],
        ],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["goto", "^3", ["copy", "%2"]],
          ],
        ],
      ],
    ];
    expect(print(input)).toBe(`
(program
  (function
    (parameters Int Int)
    (locals Int Int Int Int Int Int)
    (result Int)
    (block
      (bindings %0 %1)
      (instructions
        (goto ^1 (copy %0) (move %1) (constant 42))))
    (block
      (bindings %2 %3 %4)
      (instructions
        (branch (copy %3) ^4 ^5)))
    (block
      (bindings %5 %6)
      (instructions
        (return %5)))
    (block
      (bindings %7)
      (instructions
        (return %7)))
    (block
      (bindings)
      (instructions
        (goto ^2 (copy %4) (constant 7))))
    (block
      (bindings)
      (instructions
        (goto ^3 (copy %2))))))
`);
  });

  it("prints borrows as operands of calls, loads, and gotos", () => {
    const input: MIR.Program = [
      "program",
      ["function", ["parameters"], ["locals"], ["result", ["Int"]], ["block", [
        "bindings",
      ], [
        "instructions",
        ["let", "%1", ["call", "@1", ["borrow", "%0"], ["literal", 7]]],
        ["let", "%2", ["load", ["borrow", "%0"]]],
        ["goto", "^1", ["copy", "%1"], ["borrow", "%2"]],
      ]]],
    ];
    expect(print(input)).toBe(`
(program
  (function
    (parameters)
    (locals)
    (result Int)
    (block
      (bindings)
      (instructions
        (let %1 (call @1 (borrow %0) (constant 7)))
        (let %2 (load (borrow %0)))
        (goto ^1 (copy %1) (borrow %2))))))
`);
  });
});
