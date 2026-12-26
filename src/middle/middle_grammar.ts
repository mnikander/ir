// Copyright (c) 2026 Marco Nikander

// A middle intermediate representation (MIR) with MLIR-inspired block parameters.

import { valid } from "../utility.ts";
import { Type } from "./types.ts";
export type { Type } from "./types.ts";

export type Program      = [ tag: "program", ...Function[] ];
export type Function     = [ tag: "function", Parameters, Locals, Result, ...Block[] ];

export type Parameters   = [ tag: "parameters", ...Type[]];
export type Locals       = [ tag: "locals", ...Type[]];
export type Result       = [ tag: "result", Type ];
export type Block        = [ tag: "block", Bindings, ...Line[] ];
export type Bindings     = [ tag: "bindings", ...VariableId[] ];

export type Line         = Let | Drop | Return | Goto | Branch;
export type Operation    = Call | Load | Identity | Arithmetic | Comparison;
export type Arithmetic   = Add | Subtract | Multiply | Divide | Remainder | Minimum | Maximum | Negative;
export type Comparison   = Equal | Unequal | Less | LessEqual | Greater | GreaterEqual;
export type Operand      = Copy | Move | Borrow | Literal;

export type Let          = [ tag: "let",           VariableId, value: Operation ]; // define a variable
export type Drop         = [ tag: "drop",          VariableId ];
export type Return       = [ tag: "return",        VariableId ];
export type Goto         = [ tag: "goto",          BlockId, ...Operand[] ];
export type Branch       = [ tag: "branch",        condition: Operand, thenBlock: BlockId, elseBlock: BlockId ]; // passing arguments needs an explicit edge block using 'goto'
export type Call         = [ tag: "call",          function: FunctionId, ...Operand[] ];
export type Load         = [ tag: "load",          Operand ]; // dereference a pointer and load the value
export type Identity     = [ tag: "identity",      Operand ];

export type Add          = [ tag: "add",           Operand, Operand ];
export type Subtract     = [ tag: "subtract",      Operand, Operand ];
export type Multiply     = [ tag: "multiply",      Operand, Operand ];
export type Divide       = [ tag: "divide",        Operand, Operand ];
export type Remainder    = [ tag: "remainder",     Operand, Operand ];
export type Minimum      = [ tag: "minimum",       Operand, Operand ];
export type Maximum      = [ tag: "maximum",       Operand, Operand ];
export type Negative     = [ tag: "negate",        Operand ];
export type Equal        = [ tag: "equal",         Operand, Operand ];
export type Unequal      = [ tag: "unequal",       Operand, Operand ];
export type Less         = [ tag: "less",          Operand, Operand ];
export type LessEqual    = [ tag: "less_equal",    Operand, Operand ];
export type Greater      = [ tag: "greater",       Operand, Operand ];
export type GreaterEqual = [ tag: "greater_equal", Operand, Operand ];

export type Copy         = [ tag: "copy",          VariableId ]; // create temporary value from a variable
export type Move         = [ tag: "move",          VariableId ]; // create temporary value from a variable and then destroy the variable
export type Borrow       = [ tag: "borrow",        VariableId ]; // create temporary read-only pointer to a variable
export type Literal      = [ tag: "literal",       value: number ]; // create temporary value from a constant
export type VariableId   = `%${number}`;
export type FunctionId   = `@${number}`;
export type BlockId      = `^${number}`;

export enum Get {
    Tag       = 0,
    First     = 1, // alias to first value argument
    Second    = 2, // alias to second value argument
}

export function is_borrow(operand: Operand): operand is Borrow {
    return operand[Get.Tag] == "borrow";
}

export function variable_id(index: number): VariableId {
    return `%${index}`;
}

export function block_id(index: number): BlockId {
    return `^${index}`;
}

export function function_id(index: number): FunctionId {
    return `@${index}`;
}

export function to_index(id: VariableId | FunctionId | BlockId): number {
    return Number(id.slice(1));
}

export type Cursor = [
  func:  FunctionId,
  block: BlockId,
  line:  number,
];

export function get_function(program: Program, cursor: Cursor): Function {
  const function_id: FunctionId = cursor[0];
  const [,...functions] = program;
  const index: number = to_index(function_id);
  if (index < 0 || functions.length < index) {
    throw Error(`FunctionId '${function_id}' is out of bounds`);
  }
  return valid(functions)[index];
}

export function get_block(program: Program, cursor: Cursor): Block {
  const func: Function = get_function(program, cursor);
  const [, block_id, _] = cursor;
  const [,,,,...blocks] = func;
  const index: number = to_index(block_id);
  if (index < 0 || blocks.length < index) {
    throw Error(`BlockId '${block_id}' is out of bounds`);
  }
  return valid(blocks[ to_index(block_id)]);
}

export function get_line(program: Program, cursor: Cursor): Line {
  const block: Block = get_block(program, cursor);
  const [,,...lines] = block;
  const index: number = cursor[2]; // no 'to_index' conversion needed
  if (index < 0 || lines.length < index) {
    throw Error(`Line number '${index}' is out of bounds`);
  }
  const line: Line = valid(lines[index]);
  return line;
}
