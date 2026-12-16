import { describe, it } from "@std/testing/bdd";
import { expect } from "@std/expect";
import * as MIR from "../../src/middle/middle_grammar.ts";
import { print } from "../../src/middle/print.ai.ts";
import { lower } from "../../src/middle_to_low/lower.ai.ts";
import { evaluate } from "../../src/low/machine.ts";
import { is_ok, Result } from "../../src/availability/result.ts";
import { analyze } from "../../src/analysis/analyze.ts";

describe("MIR: function call", () => {
  it("must support calling the identity function", () => {
    const text: string = `
(program
  (function
    (parameters)
    (locals Int Int Int)
    (result Int)
    (block
      (bindings)
      (instructions
        (let %0 (identity (constant 11)))
        (let %1 (identity (constant 13)))
        (let %2 (call @1 (arguments (copy %1))))
        (return %2))))
  (function
    (parameters Int)
    (locals)
    (result Int)
    (block
      (bindings %0)
      (instructions
        (return %0)))))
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
            ["let", "%0", ["identity", ["constant", 11]]],
            ["let", "%1", ["identity", ["constant", 13]]],
            ["let", "%2", ["call", "@1", ["arguments", ["copy", "%1"]]]],
            ["return", "%2"],
          ],
        ],
      ],
      [
        "function",
        ["parameters", ["Int"]],
        ["locals"],
        ["result", ["Int"]],
        [
          "block",
          ["bindings", "%0"],
          [
            "instructions",
            ["return", "%0"],
          ],
        ],
      ],
    ];
    expect(input).toBeDefined();
    expect(print(input)).toEqual(text);
    const analysis_0: Result<undefined> = analyze(input[1]);
    expect(is_ok(analysis_0)).toBe(true);
    const analysis_1: Result<undefined> = analyze(input[2]);
    expect(is_ok(analysis_1)).toBe(true);
    expect(evaluate(lower(input))).toBe(13);
  });

  it("must support calling a binary function", () => {
    const text: string = `
(program
  (function
    (parameters)
    (locals Int Int Int)
    (result Int)
    (block
      (bindings)
      (instructions
        (let %0 (identity (constant 11)))
        (let %1 (identity (constant 13)))
        (let %2 (call @1 (arguments (copy %0) (copy %1))))
        (return %2))))
  (function
    (parameters Int Int)
    (locals)
    (result Int)
    (block
      (bindings %0 %1)
      (instructions
        (return %0)))))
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
            ["let", "%0", ["identity", ["constant", 11]]],
            ["let", "%1", ["identity", ["constant", 13]]],
            ["let", "%2", ["call", "@1", ["arguments", ["copy", "%0"], [
              "copy",
              "%1",
            ]]]],
            ["return", "%2"],
          ],
        ],
      ],
      [
        "function",
        ["parameters", ["Int"], ["Int"]],
        ["locals"],
        ["result", ["Int"]],
        [
          "block",
          ["bindings", "%0", "%1"],
          [
            "instructions",
            ["return", "%0"],
          ],
        ],
      ],
    ];
    expect(input).toBeDefined();
    expect(print(input)).toEqual(text);
    const analysis_0: Result<undefined> = analyze(input[1]);
    expect(is_ok(analysis_0)).toBe(true);
    const analysis_1: Result<undefined> = analyze(input[2]);
    expect(is_ok(analysis_1)).toBe(true);
    expect(evaluate(lower(input))).toBe(11);
  });

  it("must evaluate tail-recursive functions", () => {
    // C-style:
    //
    // return factorial(5)
    // function factorial(n, acc = 1):
    //     return n == 1 ? acc : factorial(n-1, n*acc);

    const text: string = `
(program
  (function
    (parameters)
    (locals Int Int Int)
    (result Int)
    (block
      (bindings)
      (instructions
        (let %0 (identity (constant 5)))
        (let %1 (identity (constant 1)))
        (let %2 (call @1 (arguments (copy %0) (copy %1))))
        (return %2))))
  (function
    (parameters Int Int)
    (locals Int Int Int Int Int Int)
    (result Int)
    (block
      (bindings %0 %1)
      (instructions
        (let %3 (equal (copy %0) (constant 1)))
        (branch (copy %3) ^3 ^1)))
    (block
      (bindings)
      (instructions
        (let %4 (subtract (copy %0) (constant 1)))
        (let %5 (multiply (copy %0) (copy %1)))
        (let %6 (call @1 (arguments (copy %4) (copy %5))))
        (goto ^2 (arguments (copy %6)))))
    (block
      (bindings %7)
      (instructions
        (return %7)))
    (block
      (bindings)
      (instructions
        (goto ^2 (arguments (copy %1)))))))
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
            ["let", "%0", ["identity", ["constant", 5]]],
            ["let", "%1", ["identity", ["constant", 1]]],
            ["let", "%2", ["call", "@1", ["arguments", ["copy", "%0"], [
              "copy",
              "%1",
            ]]]],
            ["return", "%2"],
          ],
        ],
      ],
      [
        "function",
        ["parameters", ["Int"], ["Int"]],
        ["locals", ["Int"], ["Int"], ["Int"], ["Int"], ["Int"], ["Int"]],
        ["result", ["Int"]],
        [
          "block",
          ["bindings", "%0", "%1"],
          [
            "instructions",
            ["let", "%3", ["equal", ["copy", "%0"], ["constant", 1]]],
            [
              "branch",
              ["copy", "%3"],
              "^3",
              "^1",
            ],
          ],
        ],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["let", "%4", ["subtract", ["copy", "%0"], ["constant", 1]]],
            ["let", "%5", ["multiply", ["copy", "%0"], ["copy", "%1"]]],
            ["let", "%6", ["call", "@1", ["arguments", ["copy", "%4"], [
              "copy",
              "%5",
            ]]]],
            ["goto", "^2", ["arguments", ["copy", "%6"]]],
          ],
        ],
        [
          "block",
          ["bindings", "%7"],
          [
            "instructions",
            ["return", "%7"],
          ],
        ],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["goto", "^2", ["arguments", ["copy", "%1"]]],
          ],
        ],
      ],
    ];
    expect(input).toBeDefined();
    expect(print(input)).toEqual(text);
    const analysis_0: Result<undefined> = analyze(input[1]);
    expect(is_ok(analysis_0)).toBe(true);
    const analysis_1: Result<undefined> = analyze(input[2]);
    expect(is_ok(analysis_1)).toBe(true);
    expect(evaluate(lower(input))).toBe(120);
  });
});
