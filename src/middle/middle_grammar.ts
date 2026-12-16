// Copyright (c) 2026 Marco Nikander

// A middle intermediate representation (MIR) with MLIR-inspired block parameters.

import { Type } from "./types.ts";
export type { Type } from "./types.ts";

export type Program      = [ tag: "program", ...Function[] ];
export type Function     = [ tag: "function", Parameters, Locals, Result, ...Block[] ];

export type Parameters   = [ tag: "parameters", ...Type[]];
export type Result       = [ tag: "result", Type ];
export type Locals       = [ tag: "locals", ...Type[]];
export type Block        = [ tag: "block", Bindings, Instructions];
export type Bindings     = [ tag: "bindings",     ...VariableId[]];
export type Instructions = [ tag: "instructions", ...Line[] ];

export type Line         = Let | Drop | Terminator;
export type Operation    = Call | Borrow | Load | Identity | Arithmetic | Comparison;
export type Arithmetic   = Add | Subtract | Multiply | Divide | Remainder | Minimum | Maximum | Negative;
export type Comparison   = Equal | Unequal | Less | LessEqual | Greater | GreaterEqual;
export type Terminator   = Return | Goto | Branch;
export type Operand      = Copy | Move | Constant;

export type Let          = [ tag: "let",           VariableId, value: Operation ]; // define a variable
export type Drop         = [ tag: "drop",          VariableId ];
export type Return       = [ tag: "return",        VariableId ];
export type Goto         = [ tag: "goto",          target: Target ];
export type Branch       = [ tag: "branch",        condition: Operand, thenBlock: BranchTarget, elseBlock: BranchTarget ];
export type Call         = [ tag: "call",          function: FunctionId, arguments: Arguments ];
export type Borrow       = [ tag: "borrow",        VariableId ]; // take the address of a variable and create a read-only pointer
export type Load         = [ tag: "load",          Copy | Move ]; // dereference a pointer and load the value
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

export type Copy         = [ tag: "copy",          VariableId ]; // access a variable
export type Move         = [ tag: "move",          VariableId ]; // access and destroy a variable
export type Constant     = [ tag: "constant",      value: number ];
export type Target       = [ tag: "target",        block: BlockId, Arguments ];
export type Arguments    = [ tag: "arguments",     ...Operand[]];
export type BranchTarget    = [ tag: "target",    block: BlockId, BranchArguments ];
export type BranchArguments = [ tag: "arguments", ...(Copy | Constant)[]]; // a 'move' needs an explicit edge block
export type VariableId   = `%${number}`;
export type FunctionId   = `@${number}`;
export type BlockId      = `^${number}`;

export enum Get {
    Tag       = 0,
    First     = 1, // alias to first value argument
    Second    = 2, // alias to second value argument
}

export function is_let(line: Line): line is Let {
    return line[Get.Tag] == "let";
}

export function is_borrow(op: Operation): op is Borrow {
    return op[Get.Tag] == "borrow";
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
