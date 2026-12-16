// Copyright (c) 2026 Marco Nikander

import * as MIR from "../middle/middle_grammar.ts";
import * as LIR from "../low/low_grammar.ts";
import type {
  BlockTarget,
  IndexedBlock,
  IndexedProgram,
  UnresolvedInstruction,
  UnresolvedProgram,
} from "./types.ai.ts";

export function lower_operations(
  program: IndexedProgram,
): UnresolvedProgram {
  const output: UnresolvedInstruction[] = [];
  for (const func of program) {
    let next_temporary = func.variable_count;
    const context: Context = {
      function_id: func.id,
      blocks: func.blocks,
    };
    output.push([null, "noop", `fun ${func.id} [${func.parameter_count}]`]);
    for (const block of func.blocks) {
      output.push([null, "noop", `block ${block.id}`]);
      for (const line of block.lines) {
        const lowered = lower_line(line, context, next_temporary);
        output.push(...lowered.instructions);
        next_temporary = lowered.next_temporary;
      }
    }
  }
  return output;
}

type Context = {
  function_id: number;
  blocks: IndexedBlock[];
};

type Result = { instructions: UnresolvedInstruction[]; next_temporary: number };

function lower_line(line: MIR.Line, context: Context, next: number): Result {
  if (line[0] === "drop") {
    return {
      instructions: [[MIR.to_index(line[1]), "drop"]],
      next_temporary: next,
    };
  }
  if (line[0] === "goto") {
    const [, block, ...operands] = line;
    return lower_transfer(block, operands, context, next);
  }
  if (line[0] === "branch") {
    const prepared = prepare_operands([line[1]], next, "moves");
    const target = (block: MIR.BlockId): BlockTarget => ({
      function_id: context.function_id,
      block_id: MIR.to_index(block),
    });
    return {
      instructions: [...prepared.before, ...prepared.after, [
        null,
        "branch",
        prepared.offsets[0],
        [target(line[2]), target(line[3])],
      ]],
      next_temporary: prepared.next,
    };
  }
  if (line[0] === "return") {
    return {
      instructions: [[null, "return", MIR.to_index(line[1])]],
      next_temporary: next,
    };
  }
  return lower_let(line, next);
}

function lower_transfer(
  block: MIR.BlockId,
  operands: MIR.Operand[],
  context: Context,
  next: number,
): Result {
  const block_id = MIR.to_index(block);
  const bindings = context.blocks[block_id].bindings;
  // Snapshot all arguments before consuming sources or writing bindings.
  const prepared = prepare_operands(
    operands,
    next,
    "all",
  );
  const writes: UnresolvedInstruction[] = bindings.map((
    binding,
    index,
  ) => [MIR.to_index(binding), "copy", prepared.offsets[index]]);
  return {
    instructions: [...prepared.before, ...prepared.after, ...writes, [
      null,
      "goto",
      {
        function_id: context.function_id,
        block_id,
      },
    ]],
    next_temporary: prepared.next,
  };
}

function lower_let(line: MIR.Let, next: number): Result {
  const destination = MIR.to_index(line[1]);
  const op = line[2];
  if (op[0] === "call") {
    const [, , ...operands] = op;
    const prepared = prepare_operands(operands, next);
    return {
      instructions: [...prepared.before, [
        destination,
        "call",
        { function_id: MIR.to_index(op[1]) },
        prepared.offsets,
        `fun ${MIR.to_index(op[1])}`,
      ], ...prepared.after],
      next_temporary: prepared.next,
    };
  }
  // 'borrow' takes a variable id, not an operand, so it has nothing to prepare.
  const operands = op[0] === "borrow" ? [] : op.slice(1) as MIR.Operand[];
  const prepared = prepare_operands(operands, next);
  let instruction: UnresolvedInstruction;
  switch (op[0]) {
    case "identity":
      instruction = [destination, "copy", prepared.offsets[0]];
      break;
    case "borrow":
      instruction = [destination, "address_of", MIR.to_index(op[1])];
      break;
    case "load":
      instruction = [destination, "load", prepared.offsets[0]];
      break;
    case "negate":
      instruction = [destination, "negate", prepared.offsets[0]];
      break;
    case "add":
    case "subtract":
    case "multiply":
    case "divide":
    case "remainder":
    case "minimum":
    case "maximum":
    case "equal":
    case "unequal":
    case "less":
    case "less_equal":
    case "greater":
    case "greater_equal":
      instruction = [
        destination,
        op[0],
        prepared.offsets[0],
        prepared.offsets[1],
      ] as Exclude<LIR.Instruction, LIR.Goto | LIR.Branch | LIR.Call>;
      break;
  }
  return {
    instructions: [...prepared.before, instruction!, ...prepared.after],
    next_temporary: prepared.next,
  };
}

function prepare_operands(
  operands: MIR.Operand[],
  next: number,
  capture?: "moves" | "all",
): {
  before: UnresolvedInstruction[];
  offsets: number[];
  after: UnresolvedInstruction[];
  next: number;
} {
  const before: UnresolvedInstruction[] = [];
  const after: UnresolvedInstruction[] = [];
  const offsets = operands.map((operand) => {
    if (operand[0] === "literal") {
      const temporary = next++;
      before.push([temporary, "literal", { value: operand[1] }]);
      return temporary;
    }
    const source = MIR.to_index(operand[1]);
    if (operand[0] === "move") after.push([source, "drop"]);
    if (capture === "all" || (capture === "moves" && operand[0] === "move")) {
      const temporary = next++;
      before.push([temporary, "copy", source]);
      return temporary;
    }
    return source;
  });
  return { before, offsets, after, next };
}
