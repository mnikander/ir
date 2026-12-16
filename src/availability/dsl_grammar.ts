// Copyright (c) 2026 Marco Nikander

import * as MIR from "../middle/middle_grammar.ts";

export type Op = Use | Define | Drop;
export type Define = ["define", MIR.VariableId, position: number];
export type Use = ["use", MIR.VariableId, position: number];
export type Drop = ["drop", MIR.VariableId, position: number];
