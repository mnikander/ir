import { describe, it } from "@std/testing/bdd";
import { expect } from "@std/expect";
import * as MIR from "../../src/middle/middle_grammar.ts";
import { analyze } from "../../src/analysis/analyze.ts";
import { is_ok } from "../../src/availability/result.ts";

describe("availability must not depend on block numbering", () => {
  it("must accept blocks numbered in order", () => {
    // control flow: ^0 -> ^1 -> ^2 -> ^3
    const fun: MIR.Function = [
      "function",
      ["parameters"],
      ["locals", ["Int"], ["Int"]],
      ["result", ["Int"]],
      [
        "block",
        ["bindings"],
        ["let", "%0", ["identity", ["literal", 42]]],
        ["goto", "^1"],
      ],
      ["block", ["bindings"], ["goto", "^2"]],
      ["block", ["bindings"], ["goto", "^3"]],
      [
        "block",
        ["bindings"],
        ["let", "%1", ["identity", ["copy", "%0"]]],
        ["return", "%1"],
      ],
    ];
    expect(is_ok(analyze(fun))).toBe(true);
  });

  it("must accept a block which is numbered before its predecessor", () => {
    // control flow: ^0 -> ^2 -> ^1 -> ^3
    const fun: MIR.Function = [
      "function",
      ["parameters"],
      ["locals", ["Int"], ["Int"]],
      ["result", ["Int"]],
      [
        "block",
        ["bindings"],
        ["let", "%0", ["identity", ["literal", 42]]],
        ["goto", "^2"],
      ],
      ["block", ["bindings"], ["goto", "^3"]],
      ["block", ["bindings"], ["goto", "^1"]],
      [
        "block",
        ["bindings"],
        ["let", "%1", ["identity", ["copy", "%0"]]],
        ["return", "%1"],
      ],
    ];
    expect(is_ok(analyze(fun))).toBe(true);
  });

  it("must ignore an unreachable predecessor", () => {
    // control flow: ^0 -> ^2, and ^1 -> ^2 where ^1 is unreachable
    const fun: MIR.Function = [
      "function",
      ["parameters"],
      ["locals", ["Int"], ["Int"]],
      ["result", ["Int"]],
      [
        "block",
        ["bindings"],
        ["let", "%0", ["identity", ["literal", 42]]],
        ["goto", "^2"],
      ],
      ["block", ["bindings"], ["goto", "^2"]],
      [
        "block",
        ["bindings"],
        ["let", "%1", ["identity", ["copy", "%0"]]],
        ["return", "%1"],
      ],
    ];
    expect(is_ok(analyze(fun))).toBe(true);
  });
});
