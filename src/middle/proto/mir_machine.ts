// Copyright (c) 2026 Marco Nikander

import { assert } from "@std/assert";
import * as MIR from "../middle_grammar.ts";
import {
  create_frame,
  initialize_stack,
  is_executable,
  Slot,
  Stack,
  top,
  Value,
} from "./mir_stack.ts";
import { valid } from "../../utility.ts";

export function evaluate(program: MIR.Program): number {
  let stack: Stack = initialize_stack();
  stack = create_frame(program, "%0", "@0", stack); // frame for main function

  try {
    while (is_executable(stack)) {
      stack = eval_line(program, stack);
    }
  } catch (error) {
    throw Error(
      `${top(stack).cursor}: ` + (error as Error).message, // prepend line-number to errors
    );
  }
  return valid_exit(stack);
}

function eval_line(program: MIR.Program, stack: Stack): Stack {
  const line: MIR.Line = MIR.get_line(program, top(stack).cursor);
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
      throw Error(`'goto' instruction not yet implemented`);
      // TODO
      // break;
    }
    case "branch": {
      throw Error(`'branch' instruction not yet implemented`);
      // TODO
      // break;
    }
    default: {
      const _: never = line[0];
      throw Error(`unhandled case`);
    }
  }
  return stack; // TODO
}

function valid_exit(stack: Stack): number {
  assert(
    stack.length === 1,
    "Expect only the main return value to be on the stack.",
  );
  const result: Slot = valid(top(stack).slots[0]);
  const value: Value = valid(result.value);
  if (value[0] !== "integer") {
    throw Error(`Expected integer exit value, got '${value[0]}' instead.`);
  } else {
    return value[1];
  }
}
