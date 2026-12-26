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
  slots: Slot[];
  // caller: Frame | ExitFrame;
  note?: string;
};

// non-executable frame which only holds the program exit value
export type ExitFrame = {
  tag: "exit_frame";
  lock_counter: number;
  slots: Slot[];
  note?: string;
};

export type Value = ScalarValue | PointerValue;
export type PointerValue = [
  tag: "pointer",
  type: Borrowed,
  target: Slot, // a borrowed variable may lie in another stack frame, so a borrow must literally hold onto the slot, not just the ID
  key: number,
];
export type ScalarValue = [tag: "scalar", type: Int, value: number];

export type Slot = UnavailableSlot | AvailableSlot | InvalidSlot;

export type InvalidSlot = {
  tag: "invalid_slot";
  id: MIR.VariableId;
  type: Type;
  state:
    | [false, false, false]
    // | [false, false, true] // Destroyed
    // [false, true, false] // Available
    | [false, true, true]
    // | [true, false, false] // Undefined
    // | [true, false, true] // Undefined OR Destroyed
    | [true, true, false]
    | [true, true, true];
  lock: number;
  note?: string;
};

export type UnavailableSlot = {
  tag: "unavailable_slot";
  id: MIR.VariableId;
  type: Type;
  state:
    // | [false, false, false]
    | [false, false, true] // Destroyed
    // [false, true, false] // Available
    // | [false, true, true]
    | [true, false, false] // Undefined
    | [true, false, true]; // Undefined OR Destroyed
  // | [true, true, false]
  // | [true, true, true];
  lock: number;
  note?: string;
};

export type AvailableSlot = {
  tag: "available_slot";
  id: MIR.VariableId;
  type: Type;
  state: [false, true, false]; // Available
  lock: number;
  value: Value;
  note?: string;
};

export type PowerState = [
  undefined: boolean,
  available: boolean,
  destroyed: boolean,
];

export function top(stack: Stack): ExitFrame | Frame {
  return valid(stack[stack.length - 1]);
}

export function peek(stack: Stack): ExitFrame | Frame {
  return valid(stack[stack.length - 2]);
}

export function slot(id: MIR.VariableId, stack: Stack): Slot {
  return top(stack).slots[MIR.to_index(id)];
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
    slots: [],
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
  const slot_count: number = ps.length + ls.length;
  const slots: UnavailableSlot[] = [];
  const base_lock: number = top(stack).lock_counter;
  const frame: Frame = {
    tag: "frame",
    return_address: return_address,
    cursor: [functionId, "^0", 0],
    lock_counter: base_lock + slot_count,
    slots: slots,
  };
  stack.push(frame);
  ps.forEach((p, i) => stack = declare(`%${i}`, p, base_lock, stack));
  ls.forEach((l, i) =>
    stack = declare(`%${ps.length + i}`, l, base_lock, stack)
  );
  return stack;
}

export function available(id: MIR.VariableId, stack: Stack): AvailableSlot {
  const s: Slot = slot(id, stack);
  if (s.tag === "available_slot") {
    return s;
  } else {
    throw Error(`Expected '${id}' to be Available, got ${s.state}`);
  }
}

export function unavailable(id: MIR.VariableId, stack: Stack): UnavailableSlot {
  const s: Slot = slot(id, stack);
  if (s.tag === "unavailable_slot") {
    return s;
  } else {
    throw Error(`Expected '${id}' to be Unavailable, got ${s.state}`);
  }
}

export function declare(
  id: MIR.VariableId,
  type: Type,
  base_lock: number,
  stack: Stack,
): Stack {
  const fresh: UnavailableSlot = {
    tag: "unavailable_slot",
    id: id,
    type: type,
    state: [true, false, false],
    lock: base_lock + MIR.to_index(id),
  };
  assert(
    top(stack).slots.length === MIR.to_index(id),
    "Expected variables to be declared in order",
  );
  top(stack).slots.push(fresh);
  return stack;
}

export function define(
  id: MIR.VariableId,
  value: Value,
  stack: Stack,
): Stack {
  const s: UnavailableSlot = unavailable(id, stack);
  if (!type_equal(s.type, value[1])) {
    throw Error(
      `type error: expected '${s.type}', but got '${value[1]}' `,
    );
  } else {
    const fresh: AvailableSlot = {
      tag: "available_slot",
      id: s.id,
      type: s.type,
      state: [false, true, false],
      lock: s.lock,
      value: value,
      note: s.note,
    };
    top(stack).slots[MIR.to_index(id)] = fresh;
    return stack;
  }
}

export function drop(id: MIR.VariableId, stack: Stack): Stack {
  const s: AvailableSlot = available(id, stack);
  const fresh: UnavailableSlot = {
    tag: "unavailable_slot",
    id: s.id,
    type: s.type,
    state: [false, false, true],
    lock: s.lock,
    note: s.note,
  };
  top(stack).slots[MIR.to_index(id)] = fresh;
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
