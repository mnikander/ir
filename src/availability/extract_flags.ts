// Copyright (c) 2026 Marco Nikander

import { assert } from "@std/assert/assert";
import { Op } from "./dsl_grammar.ts";
import { translate } from "./dsl_translate.ts";
import * as MIR from "../middle/middle_grammar.ts";
import { VariableState } from "./lattices.ts";
import { fail, ok, Result } from "./result.ts";

export type BlockFlags = [defined: boolean, dropped: boolean][];

export function extract_flags(
  block: MIR.Block,
  variable_count: number,
): Result<BlockFlags> {
  const instructions: MIR.Instructions = block[2];
  const [, ...lines] = instructions;

  // initialize results array, ensuring that each array entry is it's own javascript object
  const result: BlockFlags = [...Array(variable_count)].map(
    () => [false, false],
  );

  // construct an empty points-to set and state, since we don't need them for this extraction
  const points_to_set: MIR.ResourceId[][] = [...Array(variable_count)].map(
    () => [],
  );
  const state: VariableState[] = [...Array(variable_count)].map(
    () => "Undefined",
  );

  // flag all defines via block parameter bindings
  const [, ...bindings] = block[1];
  const binding_indices: number[] = bindings.map(MIR.to_index);
  binding_indices.forEach((v) => {
    result[v][0] = true;
  });

  for (let line_number: number = 0; line_number < lines.length; ++line_number) {
    const line: MIR.Line = lines[line_number];
    const ops: Op[] = translate(line, points_to_set, state, line_number); // re-use translate() from the line-by-line analysis
    for (const o of ops) {
      const id: MIR.ResourceId = o[1];
      const index: number = MIR.to_index(id);
      assert(
        result[index] !== undefined,
        `Expected variable index '${index}' to be in range: 0 to ${
          variable_count - 1
        } inclusive`,
      );
      if (o[0] === "define") {
        // when we encounter a define, check if we've already dropped that variable in this block:
        if (result[index][1] === true) {
          return fail(`Line ${o[2]}, ${o[1]}: drop-before-define`);
        }
        result[index][0] = true;
      } else if (o[0] === "drop") {
        result[index][1] = true;
      }
    }
  }

  return ok(result);
}
