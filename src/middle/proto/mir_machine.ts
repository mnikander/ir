// Copyright (c) 2026 Marco Nikander

import { assert } from "@std/assert";
import * as MIR from "../middle_grammar.ts";
import {
  BorrowSlot,
  create_frame,
  initialize_stack,
  IntegerSlot,
  is_executable,
  Stack,
  top,
} from "./mir_stack.ts";
import { valid } from "../../utility.ts";

export function evaluate(program: MIR.Program): number {
  let stack: Stack = initialize_stack();
  stack = create_frame(program, "%0", "@0", stack); // frame for main function

  try {
    while (is_executable(stack)) {
      stack = eval_line(stack);
    }
  } catch (error) {
    throw Error(
      `${top(stack).cursor}: ` + (error as Error).message, // prepend line-number to errors
    );
  }

  return valid_exit(stack);
}

function eval_line(stack: Stack): Stack {
  return stack; // TODO
}

function valid_exit(stack: Stack): number {
  assert(
    stack.length === 1,
    "Expect only the main return value to be on the stack.",
  );
  const result: IntegerSlot | BorrowSlot = top(stack).slots[0];
  if (result.tag !== "integer_slot") {
    throw Error(`Expected integer exit value, got '${result.tag}' instead.`);
  } else {
    return valid(result.value);
  }
}
