// Copyright (c) 2026 Marco Nikander

import * as MIR from "../middle/middle_grammar.ts";
import { address_taken } from "./address_taken.ts";

// TODO: needs tests
export function points_to_set(fun: MIR.Function): MIR.ResourceId[][] {
  const [, p, l, ,] = fun;
  const [, ...parameters] = p;
  const [, ...locals] = l;
  const variable_count: number = parameters.length + locals.length;
  const pt: MIR.ResourceId[][] = [...Array(variable_count)].map((_) => []);
  const pointees: MIR.ResourceId[] = address_taken(fun);
  for (let r = 0; r < variable_count; ++r) {
    if (
      r < parameters.length && parameters[r][0] === "Borrowed" ||
      r >= parameters.length && locals[r - parameters.length][0] === "Borrowed"
    ) {
      pt[r] = pointees;
    }
  }
  return pt;
}
