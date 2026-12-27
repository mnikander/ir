// Copyright (c) 2026 Marco Nikander

import { assert } from "@std/assert";
import * as MIR from "../middle_grammar.ts";
import {
  available,
  AvailableVariable,
  create_frame,
  define,
  drop,
  ExitFrame,
  Frame,
  initialize_stack,
  is_executable,
  is_exit_frame,
  next_line,
  PointerValue,
  ScalarValue,
  Stack,
  top,
  unavailable,
  UnavailableVariable,
  update_cursor,
  Value,
  Variable,
} from "./mir_stack.ts";
import { valid } from "../../utility.ts";

export function evaluate(program: MIR.Program): number {
  let stack: Stack = initialize_stack();
  stack = create_frame(program, "%0", "@0", stack); // frame for main function

  try {
    while (is_executable(program, stack)) {
      stack = eval_line(program, stack);
    }
  } catch (error) {
    const frame: ExitFrame | Frame = top(stack);
    if (is_exit_frame(frame)) {
      throw Error(`exit frame:` + (error as Error).message);
    } else {
      throw Error(
        `${frame.cursor}: ` + (error as Error).message, // prepend line-number to errors
      );
    }
  }
  return valid_exit(stack);
}

function eval_line(program: MIR.Program, stack: Stack): Stack {
  const frame: ExitFrame | Frame = top(stack);
  if (is_exit_frame(frame)) {
    throw Error(`Expected non-exit frame`); // TODO: a linked-list as a call stack would be much better here, the type would encode it's not an exit frame
  }

  const line: MIR.Line = MIR.get_line(program, frame.cursor);
  switch (line[0]) {
    case "let": {
      stack = eval_let(line, program, stack);
      break;
    }
    case "drop": {
      stack = eval_drop(line, program, stack);
      break;
    }
    case "return": {
      stack = eval_return(line, program, stack);
      break;
    }
    case "goto": {
      stack = eval_goto(line, program, stack);
      break;
    }
    case "branch": {
      stack = eval_branch(line, program, stack);
      break;
    }
    default: {
      const _: never = line[0];
      throw Error(`unhandled case`);
    }
  }
  return stack;
}

function eval_let(line: MIR.Let, program: MIR.Program, stack: Stack): Stack {
  // TODO: runtime type-checking in each of the eval_RHS functions
  const id: MIR.VariableId = line[1];
  const _: UnavailableVariable = unavailable(id, stack);
  const op: MIR.Operation = line[2];
  switch (op[0]) {
    case "call": {
      throw Error(`'${op[0]}' not yet implemented`);
      // TODO
      // break;
    }
    case "load": {
      throw Error(`'${op[0]}' not yet implemented`);
      // TODO
      // break;
    }
    case "identity": {
      stack = eval_let_identity(op, line, program, stack);
      break;
    }
    case "add":
    case "subtract":
    case "multiply":
    case "divide":
    case "remainder":
    case "minimum":
    case "maximum":
    case "negate":
    case "equal":
    case "unequal":
    case "less":
    case "less_equal":
    case "greater":
    case "greater_equal": {
      throw Error(`'${op[0]}' not yet implemented`);
      // TODO
      // break;
    }
    default: {
      const _: never = op;
      throw Error(`unhandled case`);
    }
  }
  stack = next_line(stack);
  return stack;
}

function eval_drop(line: MIR.Drop, _program: MIR.Program, stack: Stack): Stack {
  const id: MIR.VariableId = line[1];
  stack = drop(id, stack);
  stack = next_line(stack);
  return stack;
}

function eval_return(
  line: MIR.Return,
  _program: MIR.Program,
  stack: Stack,
): Stack {
  // store information from the current frame
  const id: MIR.VariableId = line[1];
  const value: Value = available(id, stack).value;
  const frame: ExitFrame | Frame = top(stack);

  // verify all other variables are Unavailable
  const other_variables: Variable[] = frame.variables.filter((s) =>
    s.id !== id
  );
  other_variables.forEach((s) => {
    unavailable(s.id, stack);
  });

  if (is_exit_frame(frame)) {
    throw Error(`Expected non-exit frame`);
  } else {
    const dest: MIR.VariableId = frame.return_address;
    // return to the caller's frame
    stack.pop();
    stack = define(dest, value, stack);
    return stack;
  }
}

function eval_goto(
  line: MIR.Goto,
  program: MIR.Program,
  stack: Stack,
): Stack {
  const frame: ExitFrame | Frame = top(stack);
  if (is_exit_frame(frame)) {
    throw Error(`Expected non-exit frame`);
  } else {
    const [, new_block_id, ...args] = line;
    const new_cursor: MIR.Cursor = [frame.cursor[0], new_block_id, 0];
    const [, [, ...bindings]]: MIR.Block = MIR.get_block(program, new_cursor);

    if (bindings.length !== args.length) {
      throw Error(
        `Block '${new_block_id}' expects ${bindings.length} arguments, but goto only passed ${args.length}`,
      );
    }

    args.forEach((o, i) => {
      let value: Value = ["scalar", ["Int"], 0];
      [value, stack] = eval_operand(o, program, stack);
      stack = define(bindings[i], value, stack);
    });
    stack = update_cursor(new_cursor, stack, program);
  }
  return stack;
}

function eval_branch(
  line: MIR.Branch,
  program: MIR.Program,
  stack: Stack,
): Stack {
  const frame: ExitFrame | Frame = top(stack);
  if (is_exit_frame(frame)) {
    throw Error(`Expected non-exit frame`);
  } else {
    const [, operand, left_block_id, right_block_id] = line;
    let value: Value = ["scalar", ["Int"], 0];
    [value, stack] = eval_operand(operand, program, stack);

    if (
      value[0] !== "scalar" || value[1][0] !== "Int" || value[2] < 0 ||
      1 < value[2]
    ) {
      throw Error(`Branch expected boolean argument, but got ${value} instead`);
    }

    const new_block_id: MIR.BlockId = value[2] === 1
      ? left_block_id
      : right_block_id;
    const new_cursor: MIR.Cursor = [frame.cursor[0], new_block_id, 0];
    const [, [, ...bindings]]: MIR.Block = MIR.get_block(program, new_cursor);

    if (bindings.length !== 0) {
      throw Error(
        `Block '${new_block_id}' expects ${bindings.length} arguments, but branch cannot pass any arguments`,
      );
    }
    stack = update_cursor(new_cursor, stack, program);
    return stack;
  }
}
function eval_let_identity(
  op: MIR.Identity,
  line: MIR.Let,
  program: MIR.Program,
  stack: Stack,
): Stack {
  const id: MIR.VariableId = line[1];
  let value: undefined | Value = undefined;
  [value, stack] = eval_operand(op[1], program, stack);
  stack = define(id, value, stack);
  return stack;
}

// evaluates the Operand and returns a Value
function eval_operand(
  operand: MIR.Operand,
  _program: MIR.Program,
  stack: Stack,
): [(ScalarValue | PointerValue), Stack] {
  switch (operand[0]) {
    case "copy": {
      const id: MIR.VariableId = operand[1];
      const s: AvailableVariable = available(id, stack);
      return [s.value, stack];
    }
    case "move": {
      const id: MIR.VariableId = operand[1];
      const s: AvailableVariable = available(id, stack);
      stack = drop(id, stack);
      return [s.value, stack];
    }
    case "borrow": {
      const id: MIR.VariableId = operand[1];
      const s: AvailableVariable = available(id, stack);
      const pointee_type: MIR.Type = valid(s.value)[1];
      return [["pointer", ["Borrowed", pointee_type], s, s.lock], stack];
    }
    case "literal": {
      return [["scalar", ["Int"], operand[1]], stack];
    }
    default: {
      const _: never = operand;
      throw Error(`unhandled case`);
    }
  }
}

function valid_exit(stack: Stack): number {
  assert(
    stack.length === 1,
    "Expect only the main return value to be on the stack.",
  );
  const s: Variable = available("%0", stack);
  if (s.value[0] !== "scalar") {
    throw Error(`Expected a scalar exit value, got '${s.value[0]}' instead.`);
  } else {
    return s.value[2];
  }
}
