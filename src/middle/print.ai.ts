// Copyright (c) 2026 Marco Nikander

import * as MIR from "./middle_grammar.ts";
import type { Type } from "./types.ts";

export function print(program: MIR.Program): string {
  return `\n${print_program(program)}\n`;
}

function print_program([, ...functions]: MIR.Program): string {
  if (functions.length === 0) return "(program)";
  return `(program\n${
    functions.map((fun) => indent(print_function(fun))).join("\n")
  })`;
}

function print_function(
  [, parameters, locals, result, ...blocks]: MIR.Function,
): string {
  return [
    "(function",
    indent(print_parameters(parameters)),
    indent(print_locals(locals)),
    indent(print_result(result)),
    ...blocks.map((block) => indent(print_block(block))),
  ].join("\n") + ")";
}

function print_parameters([, ...types]: MIR.Parameters): string {
  return print_list("parameters", types.map(print_type));
}

function print_result([, type]: MIR.Result): string {
  return `(result ${print_type(type)})`;
}

function print_locals([, ...types]: MIR.Locals): string {
  return print_list("locals", types.map(print_type));
}

function print_block([, [, ...bindings], [, ...lines]]: MIR.Block): string {
  const instructions = lines.length === 0
    ? "(instructions)"
    : `(instructions\n${
      lines.map((line) => indent(print_line(line))).join("\n")
    })`;
  return [
    "(block",
    indent(print_list("bindings", bindings)),
    indent(instructions),
  ].join("\n") + ")";
}

function print_line(line: MIR.Line): string {
  switch (line[0]) {
    case "let":
      return print_let(line);
    case "drop":
      return print_list("drop", [line[1]]);
    case "return":
      return print_list("return", [line[1]]);
    case "branch":
      return print_list("branch", [
        print_input(line[1]),
        print_list("target", [line[2][1], print_arguments(line[2][2])]),
        print_list("target", [line[3][1], print_arguments(line[3][2])]),
      ]);
    case "goto":
      return print_list("goto", [
        print_list("target", [line[1][1], print_arguments(line[1][2])]),
      ]);
    default:
      return assert_never(line);
  }
}

function print_value(value: MIR.Operation): string {
  switch (value[0]) {
    case "call":
      return print_list("call", [
        value[1],
        print_arguments(value[2]),
      ]);
    case "borrow":
      return print_list("borrow", [value[1]]);
    case "identity":
    case "load":
      return print_list(value[0], [print_input(value[1])]);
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
      return print_list(value[0], [
        print_input(value[1]),
        print_input(value[2]),
      ]);
    case "negate":
      return print_list("negate", [print_input(value[1])]);
    default:
      return assert_never(value);
  }
}

function print_arguments([, ...arguments_]: MIR.Arguments): string {
  return print_list("arguments", arguments_.map(print_input));
}

function print_input(input: MIR.Copy | MIR.Move | MIR.Constant): string {
  switch (input[0]) {
    case "copy":
      return print_access(input);
    case "move":
      return print_consume(input);
    case "constant":
      return print_literal(input);
    default:
      return assert_never(input);
  }
}

function print_let([, variable, value]: MIR.Let): string {
  return print_list("let", [variable, print_value(value)]);
}

function print_access([, variable]: MIR.Copy): string {
  return `(copy ${variable})`;
}

function print_consume([, variable]: MIR.Move): string {
  return `(move ${variable})`;
}

function print_literal([, value]: MIR.Constant): string {
  return `(constant ${value})`;
}

function print_type(type: Type): string {
  switch (type[0]) {
    case "Int":
      return "Int";
    case "Borrowed":
      return `(Borrowed ${print_type(type[1])})`;
    default:
      return assert_never(type);
  }
}

function print_list(tag: string, values: string[]): string {
  return values.length === 0 ? `(${tag})` : `(${tag} ${values.join(" ")})`;
}

function indent(text: string): string {
  return text.split("\n").map((line) => `  ${line}`).join("\n");
}

function assert_never(value: never): never {
  throw new Error(`Unhandled MIR variant: ${JSON.stringify(value)}`);
}
