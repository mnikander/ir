import { describe, it } from "@std/testing/bdd";
import { expect } from "@std/expect";
import * as MIR from "../../src/middle/middle_grammar.ts";
import { address_taken } from "../../src/analysis/address_taken.ts";
import { print } from "../../src/middle/print.ai.ts";

describe("analysis: address taken", () => {
  it("must identify when no variable is borrowed in a block", () => {
    const text: string = `
(program
  (function
    (parameters)
    (locals Int Int)
    (result Int)
    (block
      (bindings)
      (instructions
        (let %0 (identity (constant 0)))
        (let %1 (identity (constant 1)))
        (return %1)))))
`;
    const input: MIR.Program = ["program", [
      "function",
      ["parameters"],
      ["locals", ["Int"], ["Int"]],
      ["result", ["Int"]],
      [
        "block",
        ["bindings"],
        [
          "instructions",
          ["let", "%0", ["identity", ["literal", 0]]],
          ["let", "%1", ["identity", ["literal", 1]]],
          ["return", "%1"],
        ],
      ],
    ]];

    const borrows: MIR.VariableId[] = address_taken(input[1]);

    expect(input).toBeDefined();
    expect(print(input)).toEqual(text);
    expect(borrows.length).toBe(0);
  });

  it("must identify which variable is borrowed in a block", () => {
    const text: string = `
(program
  (function
    (parameters)
    (locals Int Int (Borrowed Int))
    (result Int)
    (block
      (bindings)
      (instructions
        (let %0 (identity (constant 0)))
        (let %1 (identity (constant 1)))
        (let %2 (identity (borrow %1)))
        (return %1)))))
`;
    const input: MIR.Program = ["program", [
      "function",
      ["parameters"],
      ["locals", ["Int"], ["Int"], ["Borrowed", ["Int"]]],
      ["result", ["Int"]],
      [
        "block",
        ["bindings"],
        [
          "instructions",
          ["let", "%0", ["identity", ["literal", 0]]],
          ["let", "%1", ["identity", ["literal", 1]]],
          ["let", "%2", ["identity", ["borrow", "%1"]]],
          ["return", "%1"],
        ],
      ],
    ]];

    const borrows: MIR.VariableId[] = address_taken(input[1]);

    expect(input).toBeDefined();
    expect(print(input)).toEqual(text);
    expect(borrows.length).toBe(1);
    expect(borrows[0]).toBe("%1");
  });

  it("must identify which variables are borrowed in multiple blocks", () => {
    const text: string = `
(program
  (function
    (parameters)
    (locals Int Int (Borrowed Int) Int Int (Borrowed Int))
    (result Int)
    (block
      (bindings)
      (instructions
        (let %0 (identity (constant 0)))
        (let %1 (identity (constant 1)))
        (let %2 (identity (borrow %0)))
        (goto ^1)))
    (block
      (bindings)
      (instructions
        (let %3 (identity (constant 3)))
        (let %4 (identity (constant 4)))
        (let %5 (identity (borrow %4)))
        (return %1)))))
`;
    const input: MIR.Program = ["program", [
      "function",
      ["parameters"],
      [
        "locals",
        ["Int"],
        ["Int"],
        ["Borrowed", ["Int"]],
        ["Int"],
        ["Int"],
        ["Borrowed", ["Int"]],
      ],
      ["result", ["Int"]],
      [
        "block",
        ["bindings"],
        [
          "instructions",
          ["let", "%0", ["identity", ["literal", 0]]],
          ["let", "%1", ["identity", ["literal", 1]]],
          ["let", "%2", ["identity", ["borrow", "%0"]]],
          ["goto", "^1"],
        ],
      ],
      [
        "block",
        ["bindings"],
        [
          "instructions",
          ["let", "%3", ["identity", ["literal", 3]]],
          ["let", "%4", ["identity", ["literal", 4]]],
          ["let", "%5", ["identity", ["borrow", "%4"]]],
          ["return", "%1"],
        ],
      ],
    ]];

    const borrows: MIR.VariableId[] = address_taken(input[1]);

    expect(input).toBeDefined();
    expect(print(input)).toEqual(text);
    expect(borrows.length).toBe(2);
    expect(borrows[0]).toBe("%0");
    expect(borrows[1]).toBe("%4");
  });
});
