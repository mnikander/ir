// Copyright (c) 2026 Marco Nikander

import { assert } from "node:console";
import { valid } from "../../utility.ts";
import * as MIR from "../middle_grammar.ts";
import { Borrowed, Int, Type, type_equal } from "../types.ts";

export type Stack = [ExitFrame, ...Frame[]];

// TODO: I could change the stack to a linked list, with the exit-frame as its
// terminating 'nil'. Type narrowing and getting the top frame would be trivial
// It would make sense to rename the type from 'Frame' to 'CallStack' then.
export type Frame = {
  tag: "frame";
  return_address: MIR.VariableId;
  cursor: MIR.Cursor;
  lock_counter: number;
  variables: Variable[];
  // caller: Frame | ExitFrame;
  height: number;
  parent: ExitFrame | Frame;
  note?: string;
};

// non-executable frame which only holds the program exit value
export type ExitFrame = {
  tag: "exit_frame";
  lock_counter: number;
  variables: Variable[];
  height: 0;
  note?: string;
};

export type Value = ScalarValue | PointerValue;
export type PointerValue = [
  tag: "pointer",
  type: Borrowed,
  target: Variable, // a borrowed variable may lie in another stack frame, so a borrow must literally hold onto the variable, not just the ID
  key: number,
];
export type ScalarValue = [tag: "scalar", type: Int, value: number];

export type Variable = UnavailableVariable | AvailableVariable;

export type UnavailableVariable = {
  tag: "unavailable_variable";
  id: MIR.VariableId;
  type: Type;
  state: "Declared" | "Destroyed";
  lock: number;
  note?: string;
};

export type AvailableVariable = {
  tag: "available_variable";
  id: MIR.VariableId;
  type: Type;
  state: "Defined";
  lock: number;
  value: Value;
  note?: string;
};

export function top(stack: Stack): ExitFrame | Frame {
  return valid(stack[stack.length - 1]);
}

export function peek(stack: Stack): ExitFrame | Frame {
  return valid(stack[stack.length - 2]);
}

export function variable(id: MIR.VariableId, stack: Stack): Variable {
  return top(stack).variables[MIR.to_index(id)];
}

export function is_executable(program: MIR.Program, stack: Stack): boolean {
  const f: Frame | ExitFrame = top(stack);
  return is_frame(f) && (undefined !== MIR.get_line(program, f.cursor));
}

export function is_exit_frame(frame: ExitFrame | Frame): frame is ExitFrame {
  return frame.tag === "exit_frame";
}

export function is_frame(frame: ExitFrame | Frame): frame is Frame {
  return frame.tag === "frame";
}

export function initialize_stack(): Stack {
  const frame: ExitFrame = {
    tag: "exit_frame",
    lock_counter: 0,
    height: 0,
    variables: [],
  };
  let stack: Stack = [frame];
  stack = declare("%0", ["Int"], -1, stack);
  return stack;
}

export function create_frame(
  program: MIR.Program,
  return_address: MIR.VariableId,
  functionId: MIR.FunctionId,
  stack: Stack,
): Stack {
  const [, ...functions] = program;
  const [, parameters, locals, _]: MIR.Function = valid(
    functions[MIR.to_index(functionId)],
  );
  const [, ...ps] = parameters;
  const [, ...ls] = locals;
  const variable_count: number = ps.length + ls.length;
  const variables: UnavailableVariable[] = [];
  const base_lock: number = top(stack).lock_counter;
  const frame: Frame = {
    tag: "frame",
    return_address: return_address,
    cursor: [functionId, "^0", 0],
    lock_counter: base_lock + variable_count,
    variables: variables,
    height: top(stack).height + 1,
    parent: top(stack),
  };
  stack.push(frame);
  ps.forEach((p, i) => stack = declare(`%${i}`, p, base_lock, stack));
  ls.forEach((l, i) =>
    stack = declare(`%${ps.length + i}`, l, base_lock, stack)
  );
  return stack;
}

export function available(id: MIR.VariableId, stack: Stack): AvailableVariable {
  const s: Variable = variable(id, stack);
  if (s.tag === "available_variable") {
    return s;
  } else {
    throw Error(`Expected '${id}' to be Defined, got ${s.state}`);
  }
}

export function unavailable(
  id: MIR.VariableId,
  stack: Stack,
): UnavailableVariable {
  const s: Variable = variable(id, stack);
  if (s.tag === "unavailable_variable") {
    return s;
  } else {
    throw Error(`Expected '${id}' to be Declared or Destroyed, got ${s.state}`);
  }
}

export function declare(
  id: MIR.VariableId,
  type: Type,
  base_lock: number,
  stack: Stack,
): Stack {
  const fresh: UnavailableVariable = {
    tag: "unavailable_variable",
    id: id,
    type: type,
    state: "Declared",
    lock: base_lock + MIR.to_index(id),
  };
  assert(
    top(stack).variables.length === MIR.to_index(id),
    "Expected variables to be declared in order",
  );
  top(stack).variables.push(fresh);
  return stack;
}

export function define(
  id: MIR.VariableId,
  value: Value,
  stack: Stack,
): Stack {
  const s: UnavailableVariable = unavailable(id, stack);
  if (!type_equal(s.type, value[1])) {
    throw Error(
      `type error: expected '${s.type}', but got '${value[1]}' `,
    );
  } else {
    const fresh: AvailableVariable = {
      tag: "available_variable",
      id: s.id,
      type: s.type,
      state: "Defined",
      lock: s.lock,
      value: value,
      note: s.note,
    };
    top(stack).variables[MIR.to_index(id)] = fresh;
    return stack;
  }
}

export function drop(id: MIR.VariableId, stack: Stack): Stack {
  const s: AvailableVariable = available(id, stack);
  const fresh: UnavailableVariable = {
    tag: "unavailable_variable",
    id: s.id,
    type: s.type,
    state: "Destroyed",
    lock: s.lock,
    note: s.note,
  };
  top(stack).variables[MIR.to_index(id)] = fresh;
  return stack;
}

export function next_line(stack: Stack): Stack {
  const frame: ExitFrame | Frame = top(stack);
  if (is_exit_frame(frame)) {
    throw Error(`Expected non-exit frame`);
  }

  frame.cursor[2]++;
  return stack;
}

export function update_cursor(
  cursor: MIR.Cursor,
  stack: Stack,
  program: MIR.Program,
): Stack {
  const frame: ExitFrame | Frame = top(stack);
  if (is_exit_frame(frame)) {
    throw Error(`Expected non-exit frame`);
  } else {
    const _func: MIR.Function = MIR.get_function(program, cursor);
    const _block: MIR.Block = MIR.get_block(program, cursor);
    const _line: MIR.Line = MIR.get_line(program, cursor);
    frame.cursor = cursor;
    return stack;
  }
}
