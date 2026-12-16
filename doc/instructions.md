# MIR Instructions and Type Signatures

MIR uses tagged symbolic expressions defined in
[middle_grammar.ts](../src/middle/middle_grammar.ts).
Variables are identified by `%` followed by their zero-based
position in their respective function.
Functions are identified by `@` followed by their zero-based position in the
program, and blocks by `^` followed by their zero-based position in their
containing `function` node.
A complete function has the following structure:

```text
(function
  (parameters Int)
  (locals Int (Borrowed Int))
  (result Int)
  (block
    (bindings %0)
    (instructions
      (let %1 (identity (constant 42)))
      (return %1))))
```

## Instructions

| Symbol   | Example                                    | Parameters                  | Comment                                                                |
| :------- | :----------------------------------        | :-------------------------- | :--------------------------------------------------------------------- |
| `let`    | `(let %0 (identity (constant 42)))`        | `Variable, Operation`       | Define variable %0 with the value 42                                   |
| `drop`   | `(drop %0)`                                | `Variable`                  | Destroy variable %0                                                    |
| `goto`   | `(goto ^1 (arguments (copy %0)))`          | `Block, Arguments`          | Unconditional branch to block #1, passing variable %0                  |
| `branch` | `(branch (copy %0) ^1 (arguments (constant 42)) ^2 (arguments))` | `Boolean, Block, Arguments, Block, Arguments` | Branch to block #1 with argument 42 when true, else block #2 with no arguments. Arguments can be `copy` or `constant`, not `move`.|
| `return` | `(return %0)`                              | `Variable`                         | Return the value of variable %0 from the function                      |

## Value-Producing Operations

Every value-producing operation is bound to a variable with:
`(let VARIABLE (OPERATION OPERANDS...))`
The right-hand side of a let-binding is always an operation.
The `identity` operation allows duplicating / copying a Value.

| Symbol          | Example                                                            | Input              | Output        | Comment                                |
| :-------------- | :----------------------------------------------------------------- | :----------------- | :------------ | :------------------------------------- |
| `call`          | `(let %0 (call @1 (arguments (copy %1) (move %2))))`               | `T...`             | `U`           | Function call                          |
| `borrow`        | `(let %0 (borrow %1))`                                             | `T`                | `Borrowed T`  | Create a read-only, non-owning pointer |
| `load`          | `(let %0 (load (copy %1)))`                                        | `Borrowed T`       | `T`           | Load the value referenced by a pointer |
| `identity`      | `(let %0 (identity (constant 42)))`                                | `T`                | `T`           | Copy an operand into a variable        |
| `add`           | `(let %0 (add (copy %1) (constant 2)))`                            | `Int, Int`         | `Int`         |                                        |
| `subtract`      | `(let %0 (subtract (copy %1) (move %2)))`                          | `Int, Int`         | `Int`         |                                        |
| `multiply`      | `(let %0 (multiply (copy %1) (constant 2)))`                       | `Int, Int`         | `Int`         |                                        |
| `divide`        | `(let %0 (divide (copy %1) (move %2)))`                            | `Int, Int`         | `Int`         |                                        |
| `remainder`     | `(let %0 (remainder (copy %1) (constant 2)))`                      | `Int, Int`         | `Int`         |                                        |
| `minimum`       | `(let %0 (minimum (copy %1) (move %2)))`                           | `Int, Int`         | `Int`         |                                        |
| `maximum`       | `(let %0 (maximum (copy %1) (constant 2)))`                        | `Int, Int`         | `Int`         |                                        |
| `negate`        | `(let %0 (negate (copy %1)))`                                      | `Int`              | `Int`         |                                        |
| `equal`         | `(let %0 (equal (copy %1) (constant 2)))`                          | `Int, Int`         | `Boolean`     |                                        |
| `unequal`       | `(let %0 (unequal (copy %1) (move %2)))`                           | `Int, Int`         | `Boolean`     |                                        |
| `less`          | `(let %0 (less (copy %1) (constant 2)))`                           | `Int, Int`         | `Boolean`     |                                        |
| `less_equal`    | `(let %0 (less_equal (copy %1) (move %2)))`                        | `Int, Int`         | `Boolean`     |                                        |
| `greater`       | `(let %0 (greater (copy %1) (constant 2)))`                        | `Int, Int`         | `Boolean`     |                                        |
| `greater_equal` | `(let %0 (greater_equal (copy %1) (move %2)))`                     | `Int, Int`         | `Boolean`     |                                        |

## Operands and References

The variable's type is supplied by the function's `parameters` and `locals` lists.
Operands can:

1. access a variable via `copy`
2. access and destroy a variable via `move`
3. use a temporary/immediate value via `constant`

| Symbol     | Example           | Meaning                                |
| :--------- | :---------------- | :------------------------------------- |
| `copy`     | `(copy %0)`       | Create a temporary copy of variable %0 |
| `move`     | `(move %0)`       | Destructively move variable %0         |
| `constant` | `(constant 42)`   | Immediate integer value 42             |

Function and block references are written with the `@` and `^` sigils:
`@1` refers to the function at index 1 in the program, and `^2` refers to the
block at index 2 in the current function.

## Notes

- Boolean results and branch conditions are represented as `Int`, using 0 for
  false and 1 for true.
- MIR carries type annotations in `parameters`, `result`, and `locals`, but no
  MIR type checker is currently implemented.

---
**Copyright (c) 2026 Marco Nikander**
