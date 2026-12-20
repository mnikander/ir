// Copyright (c) 2026 Marco Nikander

import { valid } from "../../utility.ts";
import * as MIR from "../middle_grammar.ts";
import { is_borrowed, is_integer, Type } from "../types.ts";

export type Stack = [ExitFrame, ...Frame[]];

export type Frame = {
  tag: "frame";
  return_address: MIR.VariableId;
  cursor: MIR.Cursor;
  lock_counter: number;
  slots: Slot[];
  note?: string;
};

// non-executable frame which only holds the program exit value
export type ExitFrame = {
  tag: "exit_frame";
  lock_counter: number;
  slots: Slot[];
  note?: string;
};

export type Slot = IntegerSlot | BorrowSlot;

export type IntegerSlot = {
  tag: "integer_slot";
  id: MIR.VariableId;
  state: PowerState;
  lock: number;
  value: undefined | number;
  note?: string;
};
export type BorrowSlot = {
  tag: "borrow_slot";
  id: MIR.VariableId;
  state: PowerState;
  lock: number;
  key: undefined | number;
  pointee: undefined | MIR.VariableId;
  note?: string;
};

export type PowerState = [
  undefined: boolean,
  available: boolean,
  destroyed: boolean,
];

export function top(stack: Stack): Frame {
  const result: ExitFrame | Frame = valid(stack[stack.length - 1]);
  if (is_exit_frame(result)) {
    throw Error(`Expected a non-exit frame at the top of the stack`);
  } else {
    return result;
  }
}

export function peek(stack: Stack): ExitFrame | Frame {
  return valid(stack[stack.length - 2]);
}

export function is_executable(stack: Stack): boolean {
  return is_exit_frame(valid(stack[stack.length - 1]));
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
    slots: [{
      tag: "integer_slot",
      id: `%0`,
      state: [true, false, false],
      lock: -1,
      value: undefined,
    }],
  };
  const stack: Stack = [frame];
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
  const slots: Slot[] = [];
  const base_lock: number = top(stack).lock_counter;
  ps.forEach((p, i) => slots.push(type_to_slot(p, i, base_lock)));
  ls.forEach((l, i) => slots.push(type_to_slot(l, ps.length + i, base_lock)));

  const frame: Frame = {
    tag: "frame",
    return_address: return_address,
    cursor: [functionId, "^0", 0],
    lock_counter: top(stack).lock_counter + slot_count,
    slots: slots,
  };
  stack.push(frame);
  return stack;
}

function type_to_slot(type: Type, offset: number, base_lock: number): Slot {
  if (is_integer(type)) {
    return {
      tag: "integer_slot",
      id: `%${offset}`,
      state: [true, false, false],
      lock: base_lock + offset,
      value: undefined,
    };
  } else if (is_borrowed(type)) {
    return {
      tag: "borrow_slot",
      id: `%${offset}`,
      state: [true, false, false],
      lock: base_lock + offset,
      key: undefined,
      pointee: undefined,
    };
  } else {
    throw Error(`type_to_slot(): expected an integer or borrow type`);
  }
}

export function is_undefined(variable_state: PowerState): boolean {
  return variable_state[0];
}

export function is_available(variable_state: PowerState): boolean {
  return variable_state[1];
}

export function is_destroyed(variable_state: PowerState): boolean {
  return variable_state[2];
}

export function is_exactly_available(variable_state: PowerState): boolean {
  return variable_state[1] && !variable_state[0] && !variable_state[2];
}

export function is_not_available(variable_state: PowerState): boolean {
  return !variable_state[1] && (variable_state[0] || variable_state[2]);
}

export function get_powerstate(id: MIR.VariableId, frame: ExitFrame | Frame) {
  return valid(frame.slots[MIR.to_index(id)]).state;
}
