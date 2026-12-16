// Copyright (c) 2026 Marco Nikander

import * as MIR from "../middle/middle_grammar.ts";

// TODO: A function argument which is a Borrowed type, needs a placeholder for
// the unknown points-to set. One placeholder is required per argument which is
// or contains a borrow.

export function address_taken(fun: MIR.Function): MIR.VariableId[] {
  const blocks: MIR.Block[] = fun.slice(4) as MIR.Block[];
  const intermediate_results: MIR.VariableId[][] = blocks.map(
    address_taken_in_block,
  );
  return intermediate_results.flat(1);
}

function address_taken_in_block(block: MIR.Block): MIR.VariableId[] {
  const [, ...lines] = block[2];
  const operands: MIR.Operand[] = lines.flatMap(operands_of);
  const borrows: MIR.Borrow[] = operands.filter(MIR.is_borrow);
  const borrowed_variable_ids: MIR.VariableId[] = borrows.map((b) => b[1]);
  return borrowed_variable_ids;
}

// A borrow can occur in any operand position, including in terminators
function operands_of(line: MIR.Line): MIR.Operand[] {
  switch (line[0]) {
    case "let":
      return operands_of_operation(line[2]);
    case "goto": {
      const [, , ...operands] = line;
      return operands;
    }
    case "branch":
      return [line[1]];
    case "drop":
    case "return":
      return [];
    default: {
      const _l: never = line;
      return [];
    }
  }
}

function operands_of_operation(op: MIR.Operation): MIR.Operand[] {
  if (op[0] === "call") {
    const [, , ...operands] = op;
    return operands;
  } else {
    const [, ...operands] = op;
    return operands;
  }
}
