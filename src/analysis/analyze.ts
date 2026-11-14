// Copyright (c) 2026 Marco Nikander

import { assert } from "@std/assert";
import * as MIR from "../middle/middle_grammar.ts";
import { BlockState, Known, VariableState } from "../availability/lattices.ts";
import { fail, is_failure, is_ok, ok, Result } from "../availability/result.ts";
import { Graph, make_cfg } from "./control_flow_graph.ts";
import { BlockFlags, extract_flags } from "../availability/extract_flags.ts";
import { cfg_availability } from "../availability/cfg_availability.ts";
import { linewise_availability } from "../availability/linewise_availability.ts";
import { points_to_set } from "./points_to_set.ts";

export function analyze(fun: MIR.Function): Result<undefined> {
  const [, p, l, , ...blocks] = fun;
  const [, ...parameters] = p;
  const [, ...locals] = l;
  const block_count: number = blocks.length;
  const variable_count: number = parameters.length + locals.length;
  const pt: MIR.ResourceId[][] = points_to_set(fun);
  const cfg: Graph = make_cfg(fun);

  const flags: BlockFlags[] = [...Array(block_count)].map((_) =>
    [...Array(variable_count)].map((_) => [false, false])
  );
  for (let b = 0; b < blocks.length; b++) {
    const tr: Result<BlockFlags> = extract_flags(
      blocks[b],
      variable_count,
    );
    if (is_ok(tr)) {
      flags[b] = tr[1];
    } else {
      return fail(`Block ${b}, ${tr[1]}`);
    }
  }

  const entry_state: BlockState = construct_entry_state(
    parameters.length,
    locals.length,
  );

  const cfg_states: BlockState[] = cfg_availability(cfg, flags, entry_state);
  const blockwise_result: Result<undefined> = blockwise_availability(
    blocks,
    cfg_states,
    pt,
  );
  return blockwise_result;
}

function construct_entry_state(
  parameter_count: number,
  local_count: number,
): BlockState {
  const parameter_states: VariableState[] = [...Array(parameter_count)].map(
    (_) => "Available",
  );
  const local_states: VariableState[] = [...Array(local_count)].map(
    (_) => "Undefined",
  );
  return ["Known", [...parameter_states, ...local_states]];
}

function blockwise_availability(
  blocks: MIR.Block[],
  cfg_states: BlockState[],
  pt_set: MIR.ResourceId[][],
): Result<undefined> {
  for (let b = 0; b < blocks.length; b++) {
    const state: BlockState = cfg_states[b];
    if (state[0] === "Known") {
      const linewise: Result<VariableState[]> = linewise_availability(
        blocks[b],
        pt_set,
        structuredClone(state[1]),
      );
      if (is_failure(linewise)) {
        return fail(`Block ${b}, ${linewise[1]}`);
      }
    }
  }
  return ok(undefined);
}
