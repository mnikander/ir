// Copyright (c) 2026 Marco Nikander

import * as MIR from "../middle/middle_grammar.ts";
import type {
  IndexedBlock,
  IndexedFunction,
  IndexedProgram,
} from "./types.ai.ts";

export function validate_and_index(program: MIR.Program): IndexedProgram {
  if (program[0] !== "program" || program.length < 2) {
    throw Error("Cannot lower an empty MIR program");
  }
  const functions = program.slice(1) as MIR.Function[];
  const parameter_counts = functions.map((func) => func[1].length - 1);
  return functions.map((func, id) =>
    validate_function(func, id, parameter_counts)
  );
}

function validate_function(
  func: MIR.Function,
  id: number,
  parameter_counts: number[],
): IndexedFunction {
  const parameter_count = func[1].length - 1;
  const variable_count = parameter_count + func[2].length - 1;
  const [, , , , ...source_blocks] = func;
  if (source_blocks.length === 0) {
    throw Error(`Function ${id} has no entry block`);
  }

  const defined = new Set<MIR.VariableId>();
  const blocks: IndexedBlock[] = source_blocks.map((block, id) => ({
    id,
    bindings: block[1].slice(1) as MIR.VariableId[],
    lines: block[2].slice(1) as MIR.Line[],
  }));

  const entry_bindings = blocks[0].bindings;
  if (
    entry_bindings.length !== parameter_count ||
    entry_bindings.some((binding, index) => binding !== MIR.variable_id(index))
  ) {
    throw Error(
      `Function ${id} must bind its entry parameters in canonical order`,
    );
  }

  function define(variable: MIR.VariableId): void {
    check_variable(variable, variable_count, `destination in function ${id}`);
    if (defined.has(variable)) {
      throw Error(
        `Variable ${variable} is defined more than once in function ${id}`,
      );
    }
    defined.add(variable);
  }

  for (const block of blocks) {
    for (const binding of block.bindings) define(binding);
    for (const line of block.lines) {
      if (line[0] === "let") {
        define(line[1]);
        validate_operation(
          line[2],
          variable_count,
          parameter_counts,
        );
      } else if (line[0] === "drop") {
        check_variable(line[1], variable_count, `drop in function ${id}`);
      } else {
        validate_terminator(line, variable_count, blocks);
      }
    }
  }
  return { id, parameter_count, variable_count, blocks };
}

function validate_operation(
  op: MIR.Operation,
  variables: number,
  parameter_counts: number[],
): void {
  if (op[0] === "call") {
    check_function(op[1], parameter_counts.length);
    const arguments_ = op[2].slice(1) as MIR.Operand[];
    if (arguments_.length !== parameter_counts[MIR.to_index(op[1])]) {
      throw Error(`Argument count does not match function ${op[1]}`);
    }
    for (const operand of arguments_) {
      validate_operand(operand, variables);
    }
  } else if (op[0] === "borrow") {
    check_variable(op[1], variables, "operand");
  } else {
    for (const value of op.slice(1)) {
      validate_operand(value as MIR.Operand, variables);
    }
  }
}

function validate_terminator(
  line: MIR.Terminator,
  variables: number,
  blocks: IndexedBlock[],
): void {
  if (line[0] === "goto") validate_edge(line[1], line[2], variables, blocks);
  else if (line[0] === "branch") {
    validate_operand(line[1], variables);
    // A branch passes no arguments, so its targets must not have bindings.
    validate_edge(line[2], ["arguments"], variables, blocks);
    validate_edge(line[3], ["arguments"], variables, blocks);
  } else check_variable(line[1], variables, "return");
}

function validate_edge(
  block: MIR.BlockId,
  arguments_: MIR.Arguments,
  variables: number,
  blocks: IndexedBlock[],
): void {
  check_block(block, blocks.length);
  const operands = arguments_.slice(1) as MIR.Operand[];
  if (operands.length !== blocks[MIR.to_index(block)].bindings.length) {
    throw Error(`Argument count does not match bindings of block ${block}`);
  }
  for (const operand of operands) validate_operand(operand, variables);
}

function validate_operand(operand: MIR.Operand, variables: number): void {
  if (operand[0] !== "constant") {
    check_variable(operand[1], variables, "operand");
  }
}

function check_variable(
  variable: MIR.VariableId,
  count: number,
  context: string,
): void {
  const index = MIR.to_index(variable);
  if (!Number.isInteger(index) || index < 0 || index >= count) {
    throw Error(`Invalid variable ${variable} in ${context}`);
  }
}
function check_block(block: MIR.BlockId, count: number): void {
  const index = MIR.to_index(block);
  if (!Number.isInteger(index) || index < 0 || index >= count) {
    throw Error(`Invalid block id ${block}`);
  }
}
function check_function(function_: MIR.FunctionId, count: number): void {
  const index = MIR.to_index(function_);
  if (!Number.isInteger(index) || index < 0 || index >= count) {
    throw Error(`Invalid function id ${function_}`);
  }
}
