// Copyright (c) 2026 Marco Nikander

import { assert } from "node:console";
import { valid } from "../../utility.ts";
import * as MIR from "../middle_grammar.ts";
import { Borrowed, Int, Type, type_equal } from "../types.ts";

export type Stack = {
  tag: "frame";
  return_address: MIR.VariableId;
  cursor: MIR.Cursor;
  lock_counter: number;
  variables: Variable[];
  height: number;
  parent: Exit | Stack;
  note?: string;
};

// non-executable frame which only holds the program exit value
export type Exit = {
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

export function variable(
  id: MIR.VariableId,
  stack: Stack | Exit,
): Variable {
  return stack.variables[MIR.to_index(id)];
}

export function is_exit_frame(frame: Exit | Stack): frame is Exit {
  return frame.tag === "exit_frame";
}

export function is_frame(frame: Exit | Stack): frame is Stack {
  return frame.tag === "frame";
}

export function create_exit_frame(): Exit {
  let frame: Exit = {
    tag: "exit_frame",
    lock_counter: 0,
    height: 0,
    variables: [],
  };
  frame = declare("%0", ["Int"], -1, frame);
  return frame;
}

// KNOWN ISSUE / TODO:
// Currently, locks are assigned to variables when the variables are declared.
// It would be safer to assign the lock when a variable is defined. Ideally,
// only the type for the defined (available) variable slot has a lock at all.
export function create_frame(
  program: MIR.Program,
  return_address: MIR.VariableId,
  function_id: MIR.FunctionId,
  stack: Stack | Exit,
): Stack {
  const [, ...functions] = program;
  const [, parameters, locals, _]: MIR.Function = valid(
    functions[MIR.to_index(function_id)],
  );
  const [, ...ps] = parameters;
  const [, ...ls] = locals;
  const variable_count: number = ps.length + ls.length;
  const variables: UnavailableVariable[] = [];
  const base_lock: number = stack.lock_counter;
  let updated: Stack = {
    tag: "frame",
    return_address: return_address,
    cursor: { function_id: function_id, block_id: "^0", line_number: 0 },
    lock_counter: base_lock + variable_count,
    variables: variables,
    height: stack.height + 1,
    parent: stack,
  };
  ps.forEach((p, i) => updated = declare(`%${i}`, p, base_lock, updated));
  ls.forEach((l, i) =>
    updated = declare(`%${ps.length + i}`, l, base_lock, updated)
  );
  return updated;
}

export function available(
  id: MIR.VariableId,
  stack: Stack | Exit,
): AvailableVariable {
  const s: Variable = variable(id, stack);
  if (s.tag === "available_variable") {
    return s;
  } else {
    throw Error(`Expected '${id}' to be Defined, got ${s.state}`);
  }
}

export function unavailable(
  id: MIR.VariableId,
  stack: Stack | Exit,
): UnavailableVariable {
  const s: Variable = variable(id, stack);
  if (s.tag === "unavailable_variable") {
    return s;
  } else {
    throw Error(`Expected '${id}' to be Declared or Destroyed, got ${s.state}`);
  }
}

export function declare<S extends Stack | Exit>(
  id: MIR.VariableId,
  type: Type,
  base_lock: number,
  stack: S,
): S {
  const fresh: UnavailableVariable = {
    tag: "unavailable_variable",
    id: id,
    type: type,
    state: "Declared",
    lock: base_lock + MIR.to_index(id),
  };
  assert(
    stack.variables.length === MIR.to_index(id),
    "Expected variables to be declared in order",
  );
  stack.variables.push(fresh);
  return stack;
}

export function define<S extends Stack | Exit>(
  id: MIR.VariableId,
  value: Value,
  stack: S,
): S {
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
    stack.variables[MIR.to_index(id)] = fresh;
    return stack;
  }
}

// KNOWN ISSUE / TODO:
// Currently, the lock is kept after dropping the variable. This is not good.
// When dropping the variable, the lock should be set to 'undefined', a magic
// value such as -1, or best of all would be if the Variable slot had separate
// types for Declared, Defined, and Dropped variables.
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
  stack.variables[MIR.to_index(id)] = fresh;
  return stack;
}

export function next_line(stack: Stack): Stack {
  stack.cursor.line_number++;
  return stack;
}

export function update_cursor(
  cursor: MIR.Cursor,
  stack: Stack,
  program: MIR.Program,
): Stack {
  const _func: MIR.Function = MIR.get_function(program, cursor);
  const _block: MIR.Block = MIR.get_block(program, cursor);
  const _line: MIR.Line = MIR.get_line(program, cursor);
  stack.cursor = cursor;
  return stack;
}
