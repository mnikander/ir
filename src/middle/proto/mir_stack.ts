// Copyright (c) 2026 Marco Nikander

import { valid } from "../../utility.ts";
import * as MIR from "../middle_grammar.ts";
import { is_borrowed, is_integer, Type } from "../types.ts";

export type Stack = Frame[];

export type Frame = {
  return_address: MIR.VariableId;
  cursor: MIR.Cursor;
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
  return valid(stack[stack.length - 1]);
}

export function peek(stack: Stack): Frame {
  return valid(stack[stack.length - 2]);
}
