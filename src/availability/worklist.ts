// Copyright (c) 2026 Marco Nikander

import { Graph } from "../analysis/control_flow_graph.ts";
import * as MIR from "../middle/middle_grammar.ts";
import { BlockState, is_equal, join_block } from "./lattices.ts";
import { block_transfer, BlockFlags } from "./transfer.ts";

export function fixed_point(
  cfg: Graph,
  ops: BlockFlags[],
  entry_state: BlockState = ["Unknown"],
): BlockState[] {
  if (cfg.length !== ops.length) {
    throw Error(
      `Control flow graph and block operations must have the same number of entries (${cfg.length} vs. ${ops.length}).`,
    );
  }

  const variable_count: number = ops[0].length;
  if (ops.find((o) => o.length !== variable_count) !== undefined) {
    throw Error(
      `Not all blocks contain ${variable_count} booleans to describe the operations on variables`,
    );
  }

  const states: BlockState[] = new Array(cfg.length);
  states.fill(["Unknown"]);
  if (cfg.length >= 1) {
    states[0] = entry_state;
  }
  const worklist: Array<MIR.BlockId> = Array.from(
    { length: cfg.length },
    (_, i) => MIR.block_id(i),
  );
  const workset: Set<MIR.BlockId> = new Set(worklist); // helps avoid enqueing stuff which is already in the worklist

  for (const w of worklist) {
    workset.delete(w);
    const current: number = MIR.to_index(w);
    const out_state_of_current: BlockState = block_transfer(
      states[current],
      ops[current],
    );
    for (const s of cfg[current].succ) {
      const successor: number = MIR.to_index(s);
      const in_state_of_successor: BlockState = join_block(
        states[successor],
        out_state_of_current,
      );
      if (!is_equal(states[successor], in_state_of_successor)) { // did the input-state of the successor-block change?
        states[successor] = in_state_of_successor;
        enqueue(s, worklist, workset);
      }
    }
  }
  return states;
}

// iff the worklist/workset do NOT contain the 'element', then add the element to the worklist and workset
function enqueue(
  element: MIR.BlockId,
  worklist: Array<MIR.BlockId>,
  workset: Set<MIR.BlockId>,
) {
  if (!workset.has(element)) {
    worklist.push(element);
    workset.add(element);
  }
}
