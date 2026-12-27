import { describe, it } from "@std/testing/bdd";
import { expect } from "@std/expect";
import * as MIR from "../../src/middle/middle_grammar.ts";
import { print } from "../../src/middle/print.ai.ts";
import { lower } from "../../src/middle_to_low/lower.ai.ts";
import { evaluate } from "../../src/low/machine.ts";
import { is_ok, Result } from "../../src/availability/result.ts";
import { analyze } from "../../src/analysis/analyze.ts";
import * as PROTO from "../../src/middle/proto/mir_machine.ts";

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
      (let %0 (identity (literal 11)))
      (let %1 (identity (literal 13)))
      (let %2 (call @1 (move %1)))
      (drop %0)
      (return %2)))
  (function
    (parameters Int)
    (locals)
    (result Int)
    (block
      (bindings %0)
      (return %0))))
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
          ["let", "%0", ["identity", ["literal", 11]]],
          ["let", "%1", ["identity", ["literal", 13]]],
          ["let", "%2", ["call", "@1", ["move", "%1"]]],
          ["drop", "%0"],
          ["return", "%2"],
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
          ["return", "%0"],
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
    expect(PROTO.evaluate(input)).toBe(13);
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
      (let %0 (identity (literal 11)))
      (let %1 (identity (literal 13)))
      (let %2 (call @1 (move %0) (move %1)))
      (return %2)))
  (function
    (parameters Int Int)
    (locals)
    (result Int)
    (block
      (bindings %0 %1)
      (drop %1)
      (return %0))))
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
          ["let", "%0", ["identity", ["literal", 11]]],
          ["let", "%1", ["identity", ["literal", 13]]],
          ["let", "%2", ["call", "@1", ["move", "%0"], ["move", "%1"]]],
          ["return", "%2"],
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
          ["drop", "%1"],
          ["return", "%0"],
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
    expect(PROTO.evaluate(input)).toBe(11);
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
      (let %0 (identity (literal 5)))
      (let %1 (identity (literal 1)))
      (let %2 (call @1 (copy %0) (copy %1)))
      (return %2)))
  (function
    (parameters Int Int)
    (locals Int Int Int Int Int Int)
    (result Int)
    (block
      (bindings %0 %1)
      (let %3 (equal (copy %0) (literal 1)))
      (branch (copy %3) ^3 ^1))
    (block
      (bindings)
      (let %4 (subtract (copy %0) (literal 1)))
      (let %5 (multiply (copy %0) (copy %1)))
      (let %6 (call @1 (copy %4) (copy %5)))
      (goto ^2 (copy %6)))
    (block
      (bindings %7)
      (return %7))
    (block
      (bindings)
      (goto ^2 (copy %1)))))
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
          ["let", "%0", ["identity", ["literal", 5]]],
          ["let", "%1", ["identity", ["literal", 1]]],
          ["let", "%2", ["call", "@1", ["copy", "%0"], ["copy", "%1"]]],
          ["return", "%2"],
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
          ["let", "%3", ["equal", ["copy", "%0"], ["literal", 1]]],
          ["branch", ["copy", "%3"], "^3", "^1"],
        ],
        [
          "block",
          ["bindings"],
          ["let", "%4", ["subtract", ["copy", "%0"], ["literal", 1]]],
          ["let", "%5", ["multiply", ["copy", "%0"], ["copy", "%1"]]],
          ["let", "%6", ["call", "@1", ["copy", "%4"], ["copy", "%5"]]],
          ["goto", "^2", ["copy", "%6"]],
        ],
        [
          "block",
          ["bindings", "%7"],
          ["return", "%7"],
        ],
        [
          "block",
          ["bindings"],
          ["goto", "^2", ["copy", "%1"]],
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
    // expect(PROTO.evaluate(input)).toBe(120);
  });
});
