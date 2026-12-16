import { describe, it } from "@std/testing/bdd";
import { expect } from "@std/expect";
import * as MIR from "../../src/middle/middle_grammar.ts";
import { print } from "../../src/middle/print.ai.ts";
import { lower } from "../../src/middle_to_low/lower.ai.ts";
import { evaluate } from "../../src/low/machine.ts";
import { analyze } from "../../src/analysis/analyze.ts";
import { is_ok, Result } from "../../src/availability/result.ts";

describe("MIR: goto", () => {
  it("must execute the correct line of code after an unconditional goto", () => {
    // line CFG
    const text: string = `
(program
  (function
    (parameters)
    (locals Int Int)
    (result Int)
    (block
      (bindings)
      (instructions
        (goto (target ^2 (arguments)))))
    (block
      (bindings)
      (instructions
        (let %0 (identity (constant 11)))
        (return %0)))
    (block
      (bindings)
      (instructions
        (let %1 (identity (constant 13)))
        (return %1)))))
`;
    const input: MIR.Program = [
      "program",
      [
        "function",
        ["parameters"],
        ["locals", ["Int"], ["Int"]],
        ["result", ["Int"]],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["goto", ["target", "^2", ["arguments"]]],
          ],
        ],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["let", "%0", ["identity", ["constant", 11]]],
            ["return", "%0"],
          ],
        ],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["let", "%1", ["identity", ["constant", 13]]],
            ["return", "%1"],
          ],
        ],
      ],
    ];
    expect(input).toBeDefined();
    expect(print(input)).toEqual(text);
    const analysis: Result<undefined> = analyze(input[1]);
    expect(is_ok(analysis)).toBe(true);
    expect(evaluate(lower(input))).toBe(13);
  });
});

describe("MIR: branch", () => {
  it("must execute first branch if the condition is true", () => {
    // split CFG
    const text: string = `
(program
  (function
    (parameters)
    (locals Int Int)
    (result Int)
    (block
      (bindings)
      (instructions
        (branch (constant 1) (target ^1 (arguments)) (target ^2 (arguments)))))
    (block
      (bindings)
      (instructions
        (let %0 (identity (constant 11)))
        (return %0)))
    (block
      (bindings)
      (instructions
        (let %1 (identity (constant 13)))
        (return %1)))))
`;
    const input: MIR.Program = [
      "program",
      [
        "function",
        ["parameters"],
        ["locals", ["Int"], ["Int"]],
        ["result", ["Int"]],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            [
              "branch",
              ["constant", 1],
              ["target", "^1", ["arguments"]],
              ["target", "^2", ["arguments"]],
            ],
          ],
        ],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["let", "%0", ["identity", ["constant", 11]]],
            ["return", "%0"],
          ],
        ],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["let", "%1", ["identity", ["constant", 13]]],
            ["return", "%1"],
          ],
        ],
      ],
    ];
    expect(input).toBeDefined();
    expect(print(input)).toEqual(text);
    const analysis: Result<undefined> = analyze(input[1]);
    expect(is_ok(analysis)).toBe(true);
    expect(evaluate(lower(input))).toBe(11);
  });

  it("must execute second branch if the condition is false", () => {
    // split CFG
    const text: string = `
(program
  (function
    (parameters)
    (locals Int Int)
    (result Int)
    (block
      (bindings)
      (instructions
        (branch (constant 0) (target ^1 (arguments)) (target ^2 (arguments)))))
    (block
      (bindings)
      (instructions
        (let %0 (identity (constant 11)))
        (return %0)))
    (block
      (bindings)
      (instructions
        (let %1 (identity (constant 13)))
        (return %1)))))
`;
    const input: MIR.Program = [
      "program",
      [
        "function",
        ["parameters"],
        ["locals", ["Int"], ["Int"]],
        ["result", ["Int"]],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            [
              "branch",
              ["constant", 0],
              ["target", "^1", ["arguments"]],
              ["target", "^2", ["arguments"]],
            ],
          ],
        ],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["let", "%0", ["identity", ["constant", 11]]],
            ["return", "%0"],
          ],
        ],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["let", "%1", ["identity", ["constant", 13]]],
            ["return", "%1"],
          ],
        ],
      ],
    ];
    expect(input).toBeDefined();
    expect(print(input)).toEqual(text);
    const analysis: Result<undefined> = analyze(input[1]);
    expect(is_ok(analysis)).toBe(true);
    expect(evaluate(lower(input))).toBe(13);
  });

  it("must perform computations inside of branches", () => {
    // diamond CFG
    const text: string = `
(program
  (function
    (parameters)
    (locals Int Int Int Int Int Int)
    (result Int)
    (block
      (bindings)
      (instructions
        (let %0 (identity (constant 11)))
        (let %1 (identity (constant 13)))
        (let %2 (identity (constant 281)))
        (branch (constant 0) (target ^1 (arguments)) (target ^2 (arguments)))))
    (block
      (bindings)
      (instructions
        (let %3 (add (copy %0) (copy %1)))
        (goto (target ^3 (arguments (copy %3))))))
    (block
      (bindings)
      (instructions
        (let %4 (add (copy %1) (copy %2)))
        (goto (target ^3 (arguments (copy %4))))))
    (block
      (bindings %5)
      (instructions
        (return %5)))))
`;
    const input: MIR.Program = [
      "program",
      [
        "function",
        ["parameters"],
        ["locals", ["Int"], ["Int"], ["Int"], ["Int"], ["Int"], ["Int"]],
        ["result", ["Int"]],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["let", "%0", ["identity", ["constant", 11]]],
            ["let", "%1", ["identity", ["constant", 13]]],
            ["let", "%2", ["identity", ["constant", 281]]],
            [
              "branch",
              ["constant", 0],
              ["target", "^1", ["arguments"]],
              ["target", "^2", ["arguments"]],
            ],
          ],
        ],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["let", "%3", ["add", ["copy", "%0"], ["copy", "%1"]]],
            ["goto", ["target", "^3", ["arguments", ["copy", "%3"]]]],
          ],
        ],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["let", "%4", ["add", ["copy", "%1"], ["copy", "%2"]]],
            ["goto", ["target", "^3", ["arguments", ["copy", "%4"]]]],
          ],
        ],
        [
          "block",
          ["bindings", "%5"],
          [
            "instructions",
            ["return", "%5"],
          ],
        ],
      ],
    ];
    expect(input).toBeDefined();
    expect(print(input)).toEqual(text);
    const analysis: Result<undefined> = analyze(input[1]);
    expect(is_ok(analysis)).toBe(true);
    expect(evaluate(lower(input))).toBe(13 + 281);
  });

  it("must throw an error when condition is not a boolean", () => {
    // split
    const text: string = `
(program
  (function
    (parameters)
    (locals Int Int)
    (result Int)
    (block
      (bindings)
      (instructions
        (branch (constant 2) (target ^1 (arguments)) (target ^2 (arguments)))))
    (block
      (bindings)
      (instructions
        (let %0 (identity (constant 11)))
        (return %0)))
    (block
      (bindings)
      (instructions
        (let %1 (identity (constant 13)))
        (return %1)))))
`;
    const input: MIR.Program = [
      "program",
      [
        "function",
        ["parameters"],
        ["locals", ["Int"], ["Int"]],
        ["result", ["Int"]],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            [
              "branch",
              ["constant", 2],
              ["target", "^1", ["arguments"]],
              ["target", "^2", ["arguments"]],
            ],
          ],
        ],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["let", "%0", ["identity", ["constant", 11]]],
            ["return", "%0"],
          ],
        ],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["let", "%1", ["identity", ["constant", 13]]],
            ["return", "%1"],
          ],
        ],
      ],
    ];
    expect(input).toBeDefined();
    expect(print(input)).toEqual(text);
    const analysis: Result<undefined> = analyze(input[1]);
    expect(is_ok(analysis)).toBe(true);
    expect(() => evaluate(lower(input))).toThrow();
  });
});

describe("MIR: block parameters (control flow join)", () => {
  it("block bindings must assign from the correct register after an unconditional goto", () => {
    const text: string = `
(program
  (function
    (parameters)
    (locals Int Int Int)
    (result Int)
    (block
      (bindings)
      (instructions
        (goto (target ^2 (arguments)))))
    (block
      (bindings)
      (instructions
        (let %0 (identity (constant 11)))
        (goto (target ^3 (arguments (copy %0))))))
    (block
      (bindings)
      (instructions
        (let %1 (identity (constant 13)))
        (goto (target ^3 (arguments (copy %1))))))
    (block
      (bindings %2)
      (instructions
        (return %2)))))
`;
    const input: MIR.Program = [
      "program",
      [
        "function",
        ["parameters"],
        ["locals", ["Int"], ["Int"], ["Int"]],
        ["result", ["Int"]],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["goto", ["target", "^2", ["arguments"]]],
          ],
        ],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["let", "%0", ["identity", ["constant", 11]]],
            ["goto", ["target", "^3", ["arguments", ["copy", "%0"]]]],
          ],
        ],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["let", "%1", ["identity", ["constant", 13]]],
            ["goto", ["target", "^3", ["arguments", ["copy", "%1"]]]],
          ],
        ],
        [
          "block",
          ["bindings", "%2"],
          [
            "instructions",
            ["return", "%2"],
          ],
        ],
      ],
    ];
    expect(input).toBeDefined();
    expect(print(input)).toEqual(text);
    const analysis: Result<undefined> = analyze(input[1]);
    expect(is_ok(analysis)).toBe(true);
    expect(evaluate(lower(input))).toBe(13);
  });

  it("block bindings must assign from the correct register when executing a loop", () => {
    // TODO: fix issues to reactivate this test.
    //       Note that all basic blocks in this test are reachable.
    //       The analysis of this test fails for some other reason.

    // C-style:
    //
    // int i = 0;
    // while (i != 3) {
    //     i++;
    // }
    // return i;
    //
    //
    // IR-code:
    //
    const text: string = `
(program
  (function
    (parameters)
    (locals Int Int Int Int Int Int)
    (result Int)
    (block
      (bindings)
      (instructions
        (let %0 (identity (constant 0)))
        (let %1 (identity (constant 1)))
        (let %2 (identity (constant 3)))
        (goto (target ^1 (arguments (copy %0))))))
    (block
      (bindings %3)
      (instructions
        (let %4 (add (copy %1) (copy %3)))
        (let %5 (unequal (copy %3) (copy %2)))
        (branch (copy %5) (target ^1 (arguments (copy %4))) (target ^2 (arguments)))))
    (block
      (bindings)
      (instructions
        (return %3)))))
`;
    const input: MIR.Program = [
      "program",
      [
        "function",
        ["parameters"],
        ["locals", ["Int"], ["Int"], ["Int"], ["Int"], ["Int"], ["Int"]],
        ["result", ["Int"]],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["let", "%0", ["identity", ["constant", 0]]],
            ["let", "%1", ["identity", ["constant", 1]]],
            ["let", "%2", ["identity", ["constant", 3]]],
            ["goto", ["target", "^1", ["arguments", ["copy", "%0"]]]],
          ],
        ],
        [
          "block",
          ["bindings", "%3"],
          [
            "instructions",
            ["let", "%4", ["add", ["copy", "%1"], ["copy", "%3"]]],
            ["let", "%5", ["unequal", ["copy", "%3"], ["copy", "%2"]]],
            [
              "branch",
              ["copy", "%5"],
              ["target", "^1", ["arguments", ["copy", "%4"]]],
              ["target", "^2", ["arguments"]],
            ],
          ],
        ],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["return", "%3"],
          ],
        ],
      ],
    ];
    expect(input).toBeDefined();
    expect(print(input)).toEqual(text);
    const analysis: Result<undefined> = analyze(input[1]);
    expect(is_ok(analysis)).toBe(true);
    expect(evaluate(lower(input))).toBe(3);
  });

  it("block bindings must allow assignment from dominator blocks which are not the immediate dominator", () => {
    // Control flow graph with a split in the Entry node and a Join in node D
    //
    //      Entry
    //      /   \
    //     A     B
    //      \    |
    //       \   C
    //        \ /
    //         D
    //
    //
    const text: string = `
(program
  (function
    (parameters)
    (locals Int Int Int Int Int Int Int)
    (result Int)
    (block
      (bindings)
      (instructions
        (let %0 (identity (constant 0)))
        (branch (copy %0) (target ^1 (arguments)) (target ^2 (arguments)))))
    (block
      (bindings)
      (instructions
        (let %1 (identity (constant 11)))
        (goto (target ^4 (arguments (copy %1) (copy %1))))))
    (block
      (bindings)
      (instructions
        (let %2 (identity (constant 13)))
        (goto (target ^3 (arguments)))))
    (block
      (bindings)
      (instructions
        (let %3 (identity (constant 281)))
        (goto (target ^4 (arguments (copy %2) (copy %3))))))
    (block
      (bindings %4 %5)
      (instructions
        (let %6 (add (copy %4) (copy %5)))
        (return %6)))))
`;

    const input: MIR.Program = [
      "program",
      [
        "function",
        ["parameters"],
        ["locals", ["Int"], ["Int"], ["Int"], ["Int"], ["Int"], ["Int"], [
          "Int",
        ]],
        ["result", ["Int"]],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["let", "%0", ["identity", ["constant", 0]]],
            [
              "branch",
              ["copy", "%0"],
              ["target", "^1", ["arguments"]],
              ["target", "^2", ["arguments"]],
            ],
          ],
        ],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["let", "%1", ["identity", ["constant", 11]]],
            ["goto", ["target", "^4", ["arguments", ["copy", "%1"], [
              "copy",
              "%1",
            ]]]],
          ],
        ],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["let", "%2", ["identity", ["constant", 13]]],
            ["goto", ["target", "^3", ["arguments"]]],
          ],
        ],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["let", "%3", ["identity", ["constant", 281]]],
            ["goto", ["target", "^4", ["arguments", ["copy", "%2"], [
              "copy",
              "%3",
            ]]]],
          ],
        ],
        [
          "block",
          ["bindings", "%4", "%5"],
          [
            "instructions",
            ["let", "%6", ["add", ["copy", "%4"], ["copy", "%5"]]],
            ["return", "%6"],
          ],
        ],
      ],
    ];
    expect(input).toBeDefined();
    expect(print(input)).toEqual(text);
    const analysis: Result<undefined> = analyze(input[1]);
    expect(is_ok(analysis)).toBe(true);
    expect(evaluate(lower(input))).toBe(13 + 281);
  });

  it("block bindings must allow assignment when both inputs are available", () => {
    //
    //      Entry
    //        |
    //        A
    //      / |
    //     B  |
    //      \ |
    //        C
    //
    //
    const text: string = `
(program
  (function
    (parameters)
    (locals Int Int Int Int)
    (result Int)
    (block
      (bindings)
      (instructions
        (goto (target ^1 (arguments)))))
    (block
      (bindings)
      (instructions
        (let %0 (identity (constant 11)))
        (let %1 (identity (constant 1)))
        (branch (copy %1) (target ^2 (arguments)) (target ^3 (arguments (copy %0))))))
    (block
      (bindings)
      (instructions
        (let %2 (identity (constant 13)))
        (goto (target ^3 (arguments (copy %2))))))
    (block
      (bindings %3)
      (instructions
        (return %3)))))
`;
    const input: MIR.Program = [
      "program",
      [
        "function",
        ["parameters"],
        ["locals", ["Int"], ["Int"], ["Int"], ["Int"]],
        ["result", ["Int"]],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["goto", ["target", "^1", ["arguments"]]],
          ],
        ],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["let", "%0", ["identity", ["constant", 11]]],
            ["let", "%1", ["identity", ["constant", 1]]],
            [
              "branch",
              ["copy", "%1"],
              ["target", "^2", ["arguments"]],
              ["target", "^3", ["arguments", ["copy", "%0"]]],
            ],
          ],
        ],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["let", "%2", ["identity", ["constant", 13]]],
            ["goto", ["target", "^3", ["arguments", ["copy", "%2"]]]],
          ],
        ],
        [
          "block",
          ["bindings", "%3"],
          [
            "instructions",
            ["return", "%3"],
          ],
        ],
      ],
    ];
    expect(input).toBeDefined();
    expect(print(input)).toEqual(text);
    const analysis: Result<undefined> = analyze(input[1]);
    expect(is_ok(analysis)).toBe(true);
    expect(evaluate(lower(input))).toBe(13);
  });

  it("must move a variable in an explicit edge block", () => {
    const text: string = `
(program
  (function
    (parameters)
    (locals Int Int)
    (result Int)
    (block
      (bindings)
      (instructions
        (let %0 (identity (constant 11)))
        (branch (constant 1) (target ^1 (arguments)) (target ^2 (arguments (constant 13))))))
    (block
      (bindings)
      (instructions
        (goto (target ^2 (arguments (move %0))))))
    (block
      (bindings %1)
      (instructions
        (return %1)))))
`;
    const input: MIR.Program = [
      "program",
      [
        "function",
        ["parameters"],
        ["locals", ["Int"], ["Int"]],
        ["result", ["Int"]],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["let", "%0", ["identity", ["constant", 11]]],
            [
              "branch",
              ["constant", 1],
              ["target", "^1", ["arguments"]],
              ["target", "^2", ["arguments", ["constant", 13]]],
            ],
          ],
        ],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["goto", ["target", "^2", ["arguments", ["move", "%0"]]]],
          ],
        ],
        [
          "block",
          ["bindings", "%1"],
          [
            "instructions",
            ["return", "%1"],
          ],
        ],
      ],
    ];
    expect(input).toBeDefined();
    expect(print(input)).toEqual(text);
    const analysis: Result<undefined> = analyze(input[1]);
    expect(is_ok(analysis)).toBe(true);
    expect(evaluate(lower(input))).toBe(11);
  });

  it("must not move a variable when the edge block is not taken", () => {
    const text: string = `
(program
  (function
    (parameters)
    (locals Int Int)
    (result Int)
    (block
      (bindings)
      (instructions
        (let %0 (identity (constant 11)))
        (branch (constant 0) (target ^1 (arguments)) (target ^2 (arguments (constant 13))))))
    (block
      (bindings)
      (instructions
        (goto (target ^2 (arguments (move %0))))))
    (block
      (bindings %1)
      (instructions
        (return %1)))))
`;
    const input: MIR.Program = [
      "program",
      [
        "function",
        ["parameters"],
        ["locals", ["Int"], ["Int"]],
        ["result", ["Int"]],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["let", "%0", ["identity", ["constant", 11]]],
            [
              "branch",
              ["constant", 0],
              ["target", "^1", ["arguments"]],
              ["target", "^2", ["arguments", ["constant", 13]]],
            ],
          ],
        ],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["goto", ["target", "^2", ["arguments", ["move", "%0"]]]],
          ],
        ],
        [
          "block",
          ["bindings", "%1"],
          [
            "instructions",
            ["return", "%1"],
          ],
        ],
      ],
    ];
    expect(input).toBeDefined();
    expect(print(input)).toEqual(text);
    const analysis: Result<undefined> = analyze(input[1]);
    expect(is_ok(analysis)).toBe(true);
    expect(evaluate(lower(input))).toBe(13);
  });

  it("must allow assignment when three inputs are available", () => {
    //
    //        Entry
    //        |   |
    //        A   |
    //      / |   |
    //     B  |  /
    //      \ | /
    //        C
    //
    //
    const text: string = `
(program
  (function
    (parameters)
    (locals Int Int Int Int)
    (result Int)
    (block
      (bindings)
      (instructions
        (let %0 (identity (constant 0)))
        (branch (copy %0) (target ^1 (arguments)) (target ^3 (arguments (copy %0))))))
    (block
      (bindings)
      (instructions
        (let %1 (identity (constant 1)))
        (branch (copy %1) (target ^2 (arguments)) (target ^3 (arguments (copy %1))))))
    (block
      (bindings)
      (instructions
        (let %2 (identity (constant 1)))
        (goto (target ^3 (arguments (copy %2))))))
    (block
      (bindings %3)
      (instructions
        (return %3)))))
`;
    const input: MIR.Program = [
      "program",
      [
        "function",
        ["parameters"],
        ["locals", ["Int"], ["Int"], ["Int"], ["Int"]],
        ["result", ["Int"]],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["let", "%0", ["identity", ["constant", 0]]],
            [
              "branch",
              ["copy", "%0"],
              ["target", "^1", ["arguments"]],
              ["target", "^3", ["arguments", ["copy", "%0"]]],
            ],
          ],
        ],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["let", "%1", ["identity", ["constant", 1]]],
            [
              "branch",
              ["copy", "%1"],
              ["target", "^2", ["arguments"]],
              ["target", "^3", ["arguments", ["copy", "%1"]]],
            ],
          ],
        ],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["let", "%2", ["identity", ["constant", 1]]],
            ["goto", ["target", "^3", ["arguments", ["copy", "%2"]]]],
          ],
        ],
        [
          "block",
          ["bindings", "%3"],
          [
            "instructions",
            ["return", "%3"],
          ],
        ],
      ],
    ];
    expect(input).toBeDefined();
    expect(print(input)).toEqual(text);
    const analysis: Result<undefined> = analyze(input[1]);
    expect(is_ok(analysis)).toBe(true);
    expect(evaluate(lower(input))).toBe(0);
  });

  it("must throw when a block argument is missing", () => {
    //
    //        Entry
    //        |   |
    //        A   |
    //      / |   |
    //     B  |  /
    //      \ | /
    //        C
    //
    //
    const text: string = `
(program
  (function
    (parameters)
    (locals Int Int Int Int)
    (result Int)
    (block
      (bindings)
      (instructions
        (let %0 (identity (constant 0)))
        (branch (copy %0) (target ^1 (arguments)) (target ^3 (arguments)))))
    (block
      (bindings)
      (instructions
        (let %1 (identity (constant 1)))
        (branch (copy %1) (target ^2 (arguments)) (target ^3 (arguments (copy %1))))))
    (block
      (bindings)
      (instructions
        (let %2 (identity (constant 1)))
        (goto (target ^3 (arguments (copy %2))))))
    (block
      (bindings %3)
      (instructions
        (return %3)))))
`;
    const input: MIR.Program = [
      "program",
      [
        "function",
        ["parameters"],
        ["locals", ["Int"], ["Int"], ["Int"], ["Int"]],
        ["result", ["Int"]],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["let", "%0", ["identity", ["constant", 0]]],
            [
              "branch",
              ["copy", "%0"],
              ["target", "^1", ["arguments"]],
              ["target", "^3", ["arguments"]], // error: missing argument
            ],
          ],
        ],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["let", "%1", ["identity", ["constant", 1]]],
            [
              "branch",
              ["copy", "%1"],
              ["target", "^2", ["arguments"]],
              ["target", "^3", ["arguments", ["copy", "%1"]]],
            ],
          ],
        ],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["let", "%2", ["identity", ["constant", 1]]],
            ["goto", ["target", "^3", ["arguments", ["copy", "%2"]]]],
          ],
        ],
        [
          "block",
          ["bindings", "%3"],
          [
            "instructions",
            ["return", "%3"],
          ],
        ],
      ],
    ];
    expect(input).toBeDefined();
    expect(print(input)).toEqual(text);
    const analysis: Result<undefined> = analyze(input[1]);
    expect(is_ok(analysis)).toBe(true);
    expect(() => evaluate(lower(input))).toThrow(); // runtime must flag this as an error
  });
});
