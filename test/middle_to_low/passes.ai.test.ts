// Copyright (c) 2026 Marco Nikander

import { describe, it } from "@std/testing/bdd";
import { expect } from "@std/expect";
import * as MIR from "../../src/middle/middle_grammar.ts";
import { evaluate } from "../../src/low/machine.ts";
import { lower } from "../../src/middle_to_low/lower.ai.ts";
import {
  lower_operations,
  resolve_targets,
  validate_and_index,
} from "../../src/middle_to_low/mod.ai.ts";

function block(bindings: MIR.VariableId[], ...lines: MIR.Line[]): MIR.Block {
  return ["block", ["bindings", ...bindings], ["instructions", ...lines]];
}

function func(blocks: MIR.Block[], locals = 1, parameters = 0): MIR.Function {
  const integers = (count: number): MIR.Type[] =>
    Array.from({ length: count }, () => ["Int"]);
  return [
    "function",
    ["parameters", ...integers(parameters)],
    ["locals", ...integers(locals)],
    ["result", ["Int"]],
    ...blocks,
  ];
}

function program(lines: MIR.Line[], locals = 1): MIR.Program {
  return ["program", func([block([], ...lines)], locals)];
}

function with_blocks(blocks: MIR.Block[], locals = 1): MIR.Program {
  return ["program", func(blocks, locals)];
}

describe("MIR to LIR micro-passes", () => {
  it("indexes variables and rejects duplicate let definitions", () => {
    const indexed = validate_and_index(
      program([["let", "%0", ["identity", ["literal", 1]]], ["return", "%0"]]),
    );
    expect(indexed[0].variable_count).toBe(1);
    expect(indexed[0].blocks[0].bindings).toEqual([]);
    expect(() =>
      validate_and_index(
        program([
          ["let", "%0", ["identity", ["literal", 1]]],
          ["let", "%0", ["identity", ["literal", 2]]],
          ["return", "%0"],
        ]),
      )
    ).toThrow("defined more than once");
  });

  it("rejects duplicate bindings and binding/let collisions", () => {
    const invalid_blocks = [
      block(["%0", "%0"], ["return", "%0"]),
      block(["%0"], ["let", "%0", ["identity", ["literal", 2]]], [
        "return",
        "%0",
      ]),
    ];
    for (const invalid of invalid_blocks) {
      expect(() =>
        validate_and_index(with_blocks([
          block([], ["return", "%0"]),
          invalid,
        ]))
      ).toThrow("defined more than once");
    }
    expect(() =>
      validate_and_index(with_blocks([
        block([], ["return", "%0"]),
        block(["%0"], ["return", "%0"]),
        block(["%0"], ["return", "%0"]),
      ]))
    ).toThrow("defined more than once");
  });

  it("validates variables, block targets, and function references", () => {
    const invalid_programs: MIR.Program[] = [
      program([["let", "%1", ["identity", ["literal", 0]]], ["return", "%0"]]),
      program([["let", "%0", ["identity", ["copy", "%1"]]], ["return", "%0"]]),
      program([["let", "%0", ["identity", ["borrow", "%1"]]], [
        "return",
        "%0",
      ]]),
      program([["drop", "%1"], ["return", "%0"]]),
      program([["return", "%1"]]),
      program([["goto", "^1"]]),
      program([[
        "branch",
        ["literal", 1],
        "^0",
        "^1",
      ]]),
      program([["let", "%0", ["call", "@1"]], ["return", "%0"]]),
      with_blocks([
        block([], ["return", "%0"]),
        block(["%1"], ["return", "%0"]),
      ]),
      with_blocks([
        block([], ["goto", "^1", ["copy", "%1"]]),
        block(["%0"], ["return", "%0"]),
      ]),
      with_blocks([
        block([], ["goto", "^1", ["borrow", "%1"]]),
        block(["%0"], ["return", "%0"]),
      ]),
    ];
    for (const input of invalid_programs) {
      expect(() => validate_and_index(input)).toThrow("Invalid");
    }
  });

  it("requires canonical entry bindings and validates call arity", () => {
    const callee = func([block(["%0", "%1"], ["return", "%0"])], 1, 2);
    for (
      const bindings of [[], ["%0"], ["%1", "%0"], [
        "%0",
        "%2",
      ]] as MIR.VariableId[][]
    ) {
      const invalid: MIR.Function = [...callee];
      invalid[4] = block(bindings, ["return", "%0"]);
      expect(() => validate_and_index(["program", invalid])).toThrow(
        "canonical",
      );
    }
    expect(() => validate_and_index(["program", callee])).not.toThrow();
    for (const count of [1, 3]) {
      const args: MIR.Operand[] = Array.from(
        { length: count },
        () => ["literal", 1],
      );
      const caller = func([
        block([], ["let", "%0", ["call", "@1", ...args]], [
          "return",
          "%0",
        ]),
      ]);
      expect(() => validate_and_index(["program", caller, callee])).toThrow(
        "Argument count",
      );
    }
  });

  it("rejects missing and excess goto arguments", () => {
    for (
      const args of [[], [["literal", 1], [
        "literal",
        2,
      ]]] as MIR.Operand[][]
    ) {
      expect(() =>
        validate_and_index(with_blocks([
          block([], ["goto", "^1", ...args]),
          block(["%0"], ["return", "%0"]),
        ]))
      ).toThrow("Argument count");
    }
  });

  it("rejects branch targets with bindings on either arm", () => {
    for (const targets of [["^1", "^2"], ["^2", "^1"]] as MIR.BlockId[][]) {
      expect(() =>
        validate_and_index(with_blocks([
          block([], ["branch", ["literal", 1], targets[0], targets[1]]),
          block(["%0"], ["return", "%0"]),
          block([], ["goto", "^1", ["literal", 1]]),
        ]))
      ).toThrow("Argument count");
    }
  });

  it("materializes literals above declared variables", () => {
    const output = lower_operations(validate_and_index(program([
      ["let", "%0", ["add", ["literal", 2], ["literal", 3]]],
      ["return", "%0"],
    ])));
    expect(output).toContainEqual([1, "literal", { value: 2 }]);
    expect(output).toContainEqual([2, "literal", { value: 3 }]);
    expect(output).toContainEqual([0, "add", 1, 2]);
  });

  it("drops consumed operands but preserves accessed operands", () => {
    const output = lower_operations(validate_and_index(program([
      ["let", "%0", ["identity", ["literal", 7]]],
      ["let", "%1", ["add", ["move", "%0"], ["literal", 1]]],
      ["return", "%1"],
    ], 2)));
    expect(output).toContainEqual([0, "drop"]);
    expect(output).not.toContainEqual([1, "drop"]);
  });

  it("takes the address of the borrowed variable", () => {
    const output = lower_operations(validate_and_index(program([
      ["let", "%0", ["identity", ["literal", 7]]],
      ["let", "%1", ["identity", ["literal", 11]]],
      ["let", "%2", ["identity", ["borrow", "%1"]]],
      ["let", "%3", ["load", ["copy", "%2"]]],
      ["return", "%3"],
    ], 4)));
    expect(output).toContainEqual([6, "address_of", 1]);
    expect(output).toContainEqual([2, "copy", 6]);
    expect(evaluate(resolve_targets(output))).toBe(11);
  });

  it("passes the address of a borrowed argument without dropping it", () => {
    const output = lower_operations(validate_and_index([
      "program",
      func([
        block(
          [],
          ["let", "%0", ["identity", ["literal", 7]]],
          ["let", "%1", ["call", "@1", ["borrow", "%0"]]],
          ["return", "%1"],
        ),
      ], 2),
      func(
        [
          block(["%0"], ["let", "%1", ["load", ["copy", "%0"]]], [
            "return",
            "%1",
          ]),
        ],
        1,
        1,
      ),
    ]));
    expect(output).toContainEqual([3, "address_of", 0]);
    expect(output).toContainEqual([
      1,
      "call",
      { function_id: 1 },
      [3],
      "fun 1",
    ]);
    expect(output.filter((instruction) => instruction[1] === "drop")).toEqual(
      [],
    );
    expect(evaluate(resolve_targets(output))).toBe(7);
  });

  it("lowers goto bindings inline with constants and repeated sources", () => {
    const input = with_blocks([
      block([], ["let", "%0", ["identity", ["literal", 7]]], [
        "goto",
        "^1",
        ["copy", "%0"],
        ["copy", "%0"],
        ["literal", 3],
      ]),
      block(
        ["%1", "%2", "%3"],
        ["let", "%4", ["add", ["copy", "%1"], ["copy", "%2"]]],
        ["let", "%5", ["add", ["copy", "%4"], ["copy", "%3"]]],
        ["return", "%5"],
      ),
    ], 6);
    const output = lower_operations(validate_and_index(input));
    expect(
      output.filter((op) => op[1] === "noop" && op[2]?.startsWith("block "))
        .length,
    ).toBe(2);
    expect(evaluate(resolve_targets(output))).toBe(17);
  });

  it("lowers branches without generating extra blocks", () => {
    const input = with_blocks([
      block([], [
        "branch",
        ["literal", 1],
        "^1",
        "^2",
      ]),
      block([], ["let", "%0", ["identity", ["literal", 11]]], [
        "return",
        "%0",
      ]),
      block([], ["let", "%1", ["identity", ["literal", 13]]], [
        "return",
        "%1",
      ]),
    ], 2);
    const output = lower_operations(validate_and_index(input));
    expect(
      output.filter((op) => op[1] === "noop" && op[2]?.startsWith("block "))
        .length,
    ).toBe(3);
    expect(evaluate(resolve_targets(output))).toBe(11);
  });

  it("passes different arguments to the same block via edge blocks", () => {
    for (const condition of [0, 1]) {
      const input = with_blocks([
        block([], [
          "branch",
          ["literal", condition],
          "^2",
          "^3",
        ]),
        block(["%0"], ["return", "%0"]),
        block([], ["goto", "^1", ["literal", 11]]),
        block([], ["goto", "^1", ["literal", 13]]),
      ]);
      const output = lower_operations(validate_and_index(input));
      expect(evaluate(resolve_targets(output))).toBe(condition ? 11 : 13);
    }
  });

  it("does not read unavailable arguments in an untaken edge block", () => {
    for (const condition of [0, 1]) {
      const available: MIR.Operand[] = [["literal", 42]];
      const unavailable: MIR.Operand[] = [["copy", "%0"]];
      const input = with_blocks([
        block(
          [],
          ["let", "%0", ["identity", ["literal", 7]]],
          ["drop", "%0"],
          [
            "branch",
            ["literal", condition],
            "^2",
            "^3",
          ],
        ),
        block(["%1"], ["return", "%1"]),
        block([], ["goto", "^1", ...(condition ? available : unavailable)]),
        block([], ["goto", "^1", ...(condition ? unavailable : available)]),
      ], 2);
      expect(evaluate(lower(input))).toBe(42);
    }
  });

  it("selects the branch before a transfer overwrites its condition", () => {
    for (const initial of [0, 1]) {
      const input = with_blocks([
        block([], ["goto", "^1", ["literal", initial]]),
        block(["%0"], [
          "branch",
          ["copy", "%0"],
          "^3",
          "^2",
        ]),
        block([], ["return", "%0"]),
        block([], ["goto", "^1", ["literal", 0]]),
      ]);
      expect(evaluate(lower(input))).toBe(0);
    }
  });

  it("preserves a consumed branch condition until the branch executes", () => {
    const input = with_blocks([
      block([], ["let", "%0", ["identity", ["literal", 1]]], [
        "branch",
        ["move", "%0"],
        "^2",
        "^3",
      ]),
      block(["%1"], ["return", "%1"]),
      block([], ["goto", "^1", ["literal", 11]]),
      block([], ["goto", "^1", ["literal", 13]]),
    ], 2);
    expect(evaluate(lower(input))).toBe(11);
  });

  for (const width of [2, 3]) {
    it(`snapshots a ${width}-value cycle across repeated loop edges`, () => {
      const variables = Array.from(
        { length: width },
        (_, index) => MIR.variable_id(index),
      );
      const counter = MIR.variable_id(width);
      const next_counter = MIR.variable_id(width + 1);
      const condition = MIR.variable_id(width + 2);
      const result = MIR.variable_id(width + 3);
      const input = with_blocks([
        block([], [
          "goto",
          "^1",
          ...variables.map((
            _,
            index,
          ): MIR.Operand => ["literal", index + 1]),
          ["literal", 0],
        ]),
        block([...variables, counter], ["let", next_counter, ["add", [
          "copy",
          counter,
        ], ["literal", 1]]], ["let", condition, ["less", ["copy", counter], [
          "literal",
          5,
        ]]], [
          "branch",
          ["copy", condition],
          "^3",
          "^2",
        ]),
        block([], ["let", result, ["subtract", ["copy", variables[0]], [
          "copy",
          variables[width - 1],
        ]]], ["return", result]),
        block([], [
          "goto",
          "^1",
          ...variables.map((
            _,
            index,
          ): MIR.Operand => ["copy", variables[(index + 1) % width]]),
          ["copy", next_counter],
        ]),
      ], width + 4);
      expect(evaluate(lower(input))).toBe(1);
    });
  }

  it("resolves block labels within the correct function", () => {
    const branching = (value: number): MIR.Function =>
      func([
        block([], [
          "branch",
          ["literal", 1],
          "^2",
          "^3",
        ]),
        block(["%0"], ["return", "%0"]),
        block([], ["goto", "^1", ["literal", value]]),
        block([], ["goto", "^1", ["literal", 0]]),
      ]);
    const input: MIR.Program = [
      "program",
      func([
        block(
          [],
          ["let", "%0", ["call", "@1"]],
          ["let", "%1", ["call", "@2"]],
          ["let", "%2", ["add", ["copy", "%0"], ["copy", "%1"]]],
          ["return", "%2"],
        ),
      ], 3),
      branching(11),
      branching(13),
    ];
    expect(evaluate(lower(input))).toBe(24);
  });
});
