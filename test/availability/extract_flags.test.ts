import { describe, it } from "@std/testing/bdd";
import { expect } from "@std/expect";
import { is_ok, Result } from "../../src/availability/result.ts";
import { Block } from "../../src/middle/middle_grammar.ts";
import {
  BlockFlags,
  extract_flags,
} from "../../src/availability/extract_flags.ts";
import { is_failure } from "../../src/availability/result.ts";

const empty_block: Block = ["block", ["bindings"], ["instructions"]];

describe("extraction of block flags", () => {
  it("must accept empty input", () => {
    const result: Result<BlockFlags> = extract_flags(
      empty_block,
      0,
    );
    expect(is_ok(result)).toBe(true);
    expect(result[1].length).toEqual(0);
  });

  it("must throw when there are more variables than the specified variable count", () => {
    const code: Block = ["block", ["bindings"], [
      "instructions",
      ["let", "%0", ["identity", ["constant", 42]]],
      ["jump", ["target", "^1", ["arguments"]]],
    ]];
    expect(() =>
      extract_flags(
        code,
        0,
      )
    ).toThrow();
  });

  it("must extract define of a variable", () => {
    const code: Block = ["block", ["bindings"], [
      "instructions",
      ["let", "%0", ["identity", ["constant", 42]]],
      ["jump", ["target", "^1", ["arguments"]]],
    ]];
    const result: Result<BlockFlags> = extract_flags(
      code,
      1,
    );
    expect(is_ok(result)).toBe(true);
    expect(result[1].length).toEqual(1);
    expect(result[1][0]).toEqual([true, false]);
  });

  it("must extract binding of a block parameter", () => {
    const code: Block = ["block", ["bindings", "%0"], [
      "instructions",
      ["jump", ["target", "^1", ["arguments"]]],
    ]];
    const result: Result<BlockFlags> = extract_flags(
      code,
      1,
    );
    expect(is_ok(result)).toBe(true);
    expect(result[1].length).toEqual(1);
    expect(result[1][0]).toEqual([true, false]);
  });

  it("must extract define and drop of a variable", () => {
    const code: Block = ["block", ["bindings"], [
      "instructions",
      ["let", "%0", ["identity", ["constant", 42]]],
      ["drop", "%0"],
      ["jump", ["target", "^1", ["arguments"]]],
    ]];
    const result: Result<BlockFlags> = extract_flags(
      code,
      1,
    );
    expect(is_ok(result)).toBe(true);
    expect(result[1].length).toEqual(1);
    expect(result[1][0]).toEqual([true, true]);
  });

  it("must reject drop-before-define of a variable", () => {
    const code: Block = ["block", ["bindings"], [
      "instructions",
      ["drop", "%0"],
      ["let", "%0", ["identity", ["constant", 42]]],
      ["jump", ["target", "^1", ["arguments"]]],
    ]];
    const result: Result<BlockFlags> = extract_flags(
      code,
      1,
    );
    expect(is_failure(result)).toBe(true);
  });

  it("must extract define and drop of multiple variables", () => {
    const code: Block = ["block", ["bindings"], [
      "instructions",
      // %0 is neither defined nor dropped in this block
      // %1 is not defined, but is dropped in this block
      ["drop", "%1"],
      ["let", "%2", ["identity", ["constant", 2]]],
      ["let", "%3", ["identity", ["constant", 3]]],
      ["drop", "%3"],
      ["jump", ["target", "^1", ["arguments"]]],
    ]];
    const result: Result<BlockFlags> = extract_flags(
      code,
      4,
    );
    expect(is_ok(result)).toBe(true);
    expect(result[1].length).toEqual(4);
    expect(result[1][0]).toEqual([false, false]);
    expect(result[1][1]).toEqual([false, true]);
    expect(result[1][2]).toEqual([true, false]);
    expect(result[1][3]).toEqual([true, true]);
  });

  it("must extract move of arguments to unary instruction", () => {
    const code: Block = ["block", ["bindings"], [
      "instructions",
      ["let", "%0", ["identity", ["constant", 42]]],
      ["let", "%1", ["identity", ["move", "%0"]]],
      ["jump", ["target", "^1", ["arguments"]]],
    ]];
    const result: Result<BlockFlags> = extract_flags(
      code,
      2,
    );
    expect(result[1].length).toEqual(2);
    expect(result[1][0]).toEqual([true, true]);
    expect(result[1][1]).toEqual([true, false]);
  });

  it("must extract move of arguments to binary instruction", () => {
    const code: Block = ["block", ["bindings"], [
      "instructions",
      ["let", "%0", ["identity", ["constant", 0]]],
      ["let", "%1", ["identity", ["constant", 1]]],
      ["let", "%2", ["add", ["peek", "%0"], ["move", "%1"]]],
      ["jump", ["target", "^1", ["arguments"]]],
    ]];
    const result: Result<BlockFlags> = extract_flags(
      code,
      3,
    );
    expect(is_ok(result)).toBe(true);
    expect(result[1].length).toEqual(3);
    expect(result[1][0]).toEqual([true, false]);
    expect(result[1][1]).toEqual([true, true]);
    expect(result[1][2]).toEqual([true, false]);
  });
});
