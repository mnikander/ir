// Copyright (c) 2026 Marco Nikander

import * as MIR from "../middle/middle_grammar.ts";

export type Op = Use | Define | Drop;
export type Define = ["define", MIR.ResourceId, position: number];
export type Use = ["use", MIR.ResourceId, position: number];
export type Drop = ["drop", MIR.ResourceId, position: number];
