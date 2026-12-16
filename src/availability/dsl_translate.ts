// Copyright (c) 2026 Marco Nikander

import * as MIR from "../middle/middle_grammar.ts";
import { VariableState } from "./lattices.ts";
import { Define, Drop, Op, Use } from "./dsl_grammar.ts";

export function translate(
  line: MIR.Line,
  points_to_set: MIR.VariableId[][],
  state: VariableState[],
  position: number,
): Op[] {
  switch (line[0]) {
    case "let":
      return sort_ops(translate_let(line, points_to_set, position));
    case "drop":
      return sort_ops(translate_drop(line, points_to_set, position));
    case "goto":
      return sort_ops(translate_jump(line, points_to_set, position));
    case "branch":
      return sort_ops(translate_branch(line, points_to_set, position));
    case "return":
      return sort_ops(translate_return(line, points_to_set, state, position));
    default: {
      const _l: never = line;
      return [];
    }
  }
}

function translate_let(
  line: MIR.Let,
  points_to_set: MIR.VariableId[][],
  position: number,
): Op[] {
  const lhs: Define[] = [["define", line[1], position]];
  const rhs: Op[] = translate_operation(line[2], points_to_set, position);
  return [...rhs, ...lhs]; // we evaluate the right hand side BEFORE we define the variable on the left hand side
}

function translate_drop(
  line: MIR.Drop,
  points_to_set: MIR.VariableId[][],
  position: number,
): Op[] {
  return [...use_pointees(line[1], points_to_set, position), [
    "drop",
    line[1],
    position,
  ]];
}

function translate_jump(
  line: MIR.Goto,
  points_to_set: MIR.VariableId[][],
  position: number,
): Op[] {
  const args: MIR.Arguments = line[1][2];
  return [
    ...translate_arguments(args, points_to_set, position),
  ];
}

function translate_branch(
  line: MIR.Branch,
  points_to_set: MIR.VariableId[][],
  position: number,
): Op[] {
  const cond: MIR.Operand = line[1];
  const left_args: MIR.Arguments = line[2][2];
  const right_args: MIR.Arguments = line[3][2];
  return [
    ...translate_operand(cond, points_to_set, position),
    // TODO: The following code is incorrect, since only one of the two argument translations is ever actually executed. These transfers do not happen as part of this CFG block, they happen along the edge to the successor block or upon entry into the successor block.
    ...translate_arguments(left_args, points_to_set, position),
    ...translate_arguments(right_args, points_to_set, position),
  ];
}

// Currently does not actually 'drop' the variables, because computing a valid
// destruction order is non-trivial. The state of the variables after a return
// is always 'dropped'. Since 'return' is always a leaf-node in the control flow
// graph, we don't need this information for our analyses. It is sufficient to
// 'use' the entire points-to set of any borrows which are still available.
function translate_return(
  line: MIR.Return,
  points_to_set: MIR.VariableId[][],
  state: VariableState[],
  position: number,
): Op[] {
  type Triplet = [number, VariableState, MIR.VariableId[]];
  const zipped: Triplet[] = state.map((
    _,
    i,
  ) => [i, state[i], points_to_set[i]]);
  const non_destroyed: Triplet[] = zipped.filter((t) =>
    t[1] === "Available" || t[1] === "Ambiguous"
  );

  // for all pointer-type variables which are not "Destroyed":
  // 'use' each variable in their points-to set
  // note that only pointer-type variables, have a non-empty points-to-set
  const use_available_borrows: Op[][] = non_destroyed.map((t) =>
    t[2].map((pointee) => ["use", pointee, position])
  );
  const borrow_ops: Op[] = use_available_borrows.flat(1);

  // for the return value's points-to-set: 'use'
  const result_triplet: Triplet = zipped[MIR.to_index(line[1])];
  const result_points_to_set_ops: Op[] = result_triplet[2].map(
    (pointee) => ["use", pointee, position],
  );

  // for the return value: 'use'
  const result_ops: Op = ["use", line[1], position];

  return [...borrow_ops, ...result_points_to_set_ops, result_ops];
}

function translate_operation(
  rhs: MIR.Operation,
  points_to_set: MIR.VariableId[][],
  position: number,
): Op[] {
  switch (rhs[0]) {
    case "call":
      return translate_call(rhs, points_to_set, position);
    case "borrow":
      return [...use_pointees(rhs[1], points_to_set, position), [
        "use",
        rhs[1],
        position,
      ]];
    case "load":
      return translate_load(rhs, points_to_set, position);
    case "identity":
    case "negate":
      return translate_operand(rhs[1], points_to_set, position);
    case "add":
    case "subtract":
    case "multiply":
    case "divide":
    case "remainder":
    case "minimum":
    case "maximum":
    case "equal":
    case "unequal":
    case "less":
    case "less_equal":
    case "greater":
    case "greater_equal":
      return [
        ...translate_operand(rhs[1], points_to_set, position),
        ...translate_operand(rhs[2], points_to_set, position),
      ];
    default: {
      const _n: never = rhs;
      return [];
    }
  }
}

function translate_call(
  call: MIR.Call,
  points_to_set: MIR.VariableId[][],
  position: number,
): Op[] {
  const [, ...o] = call[2];
  const operands: MIR.Operand[] = o; // type check
  const variables: (MIR.Copy | MIR.Move)[] = operands.filter((o) =>
    o[0] !== "constant"
  );
  const pointee_uses: Op[][] = variables.map((v) =>
    use_pointees(v[1], points_to_set, position)
  );

  return [
    ...pointee_uses.flat(1),
    ...translate_arguments(call[2], points_to_set, position),
  ];
}

function translate_arguments(
  args: MIR.Arguments,
  points_to_set: MIR.VariableId[][],
  position: number,
): Op[] {
  const os: MIR.Operand[] = [...args.slice(1)] as MIR.Operand[];
  const ops: Op[][] = os.map((x) =>
    translate_operand(x, points_to_set, position)
  );
  return ops.flat(1);
}

function translate_operand(
  o: MIR.Operand,
  points_to_set: MIR.VariableId[][],
  position: number,
): Op[] {
  switch (o[0]) {
    case "copy":
      return [...use_pointees(o[1], points_to_set, position), [
        "use",
        o[1],
        position,
      ]];
    case "move":
      return [...use_pointees(o[1], points_to_set, position), [
        "drop",
        o[1],
        position,
      ]];
    case "constant":
      return [];
    default: {
      const _o: never = o[0];
      return [];
    }
  }
}

function translate_load(
  load: MIR.Load,
  points_to_set: MIR.VariableId[][],
  position: number,
): Op[] {
  const pointer: MIR.Operand = load[1];
  const pointer_ops: Op[] = translate_operand(pointer, points_to_set, position);
  const pointee_ops: Op[] = use_pointees(pointer[1], points_to_set, position);
  return [...pointer_ops, ...pointee_ops];
}

// 'drop' of a variable MUST trigger a 'use' on the entire points-to set of that variable
function use_pointees(
  variable: MIR.VariableId,
  points_to_set: MIR.VariableId[][],
  position: number,
): Op[] {
  const index = MIR.to_index(variable);
  const pointee_uses: Use[] = points_to_set[index].map((
    p,
  ) => ["use", p, position]);
  return pointee_uses;
}

function sort_ops(ops: Op[]): Op[] {
  const o_define: Define[] = ops.filter((o) => (o[0] === "define"));
  const o_use: Use[] = ops.filter((o) => (o[0] === "use"));
  const o_drop: Drop[] = ops.filter((o) => (o[0] === "drop"));
  return [...o_drop, ...o_use, ...o_define];
}
