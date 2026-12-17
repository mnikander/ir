# Agents

- Any change that affects structure, modules, or responsibilities must update
  README.md in the same commit.
- The doc/instructions.md is a concise tabular overview of the available
  instructions. It should not contain any lengthy explanations.
- Any change that affects the middle (MIR) grammar's instruction set, type
  signatures, or printed surface syntax must update doc/instructions.md in the
  same commit. Changes to instructions.md, if any, should be the minimum needed
  to stay consistent with the grammar and codebase.
- Files which are completely AI-generated use the `*.ai.ts` or `*.ai.test.ts`
  suffix.
- Never use `git commit`
- Never use `git push`
- Never use `git pull`
- Never use `git rebase`

## Suggested Workflow

- For MIR syntax or semantics, start with
  [middle_grammar.ts](src/middle/middle_grammar.ts), then consult the MIR tests
  in `test/middle/` and `doc/`.
- For lowering behavior, start with
  [lower.ai.ts](src/middle_to_low/lower.ai.ts), then inspect the micro-passes
  described in the readme.
- For execution behavior, start with [low_grammar.ts](src/low/low_grammar.ts),
  [stack.ts](src/low/stack.ts), and [machine.ts](src/low/machine.ts).

## Commands

- Run all tests: `deno test`
- Run MIR end-to-end tests: `deno test test/middle`
- Run MIR-to-LIR pass tests: `deno test test/middle_to_low`
- Run direct runtime tests: `deno test test/low/runtime.test.ts`
- Run linter: `deno lint`
- Run formatter: `deno fmt`
