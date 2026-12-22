# Design Decisions

Note: each line should be kept to a maximum of 260 characters.
This allows viewing the table on a large screen, without any line-wrapping.
A new unique id can be created by running `python3 id/generate_id.py`, which adds it to the known list in 'id/id.txt'.

The following decisions are reflected in the language concept, and most of them are reflected in the implementation as well.

| YYYY-MM-DD | Id     | Tag     | Decision                                            | Rationale |
| ---        | ---    | ---     | ---                                                 | --- |
| 2025-12-14 | #de5 | doc     | maintain a decision log                             | Allows revisiting and understanding decisions later. Can be read in half an hour. Written decisions are more specific. Elaborte documentation takes too much time to update.|
| 2025-12-14 | #80e | LIR,MIR | register machine                                    | Static analysis of variable lifetimes is easier for register machines than bytecode stack machines. Register machines are closer to compilation targets like C or LLVM IR.|
| 2025-12-14 | #c8d | LIR,MIR | 3-address code                                      | 3-address code is explicit and easier to read than 2-AC or 1-AC. Human-readability of IR-snippets is relevant because they are hand-written.|
| 2025-12-14 | #b42 | IR      | static single assignment (SSA) form                 | Simplifies static analysis with respect to variables and their lifetimes. Makes it easier to reason about the code.|
| 2025-12-14 | #672 | MIR     | don't use LLVM IR directly                          | More flexibility to keep things simple, but also to add those things which I need, such as scope/lifetime annotations.|
| 2025-12-14 | #dbc | AST     | input javascript arrays/objects directly            | Less implementation and maintenance work. Easier to move quickly. No need to implement / maintain a parser with every IR change. Smaller test surface.|
| 2025-12-14 | #f0b | AST     | input tuples instead of objects                     | Compact input notation. Less work to input. Provides a regular structure. Enums or getter functions can do field access.|
| 2025-12-14 | #cce | vm      | use exceptions for error reporting                  | Simple to implement. There is no need to recover from input errors in this project.|
| 2025-12-14 | #9fc | vm      | rethrow-exceptions to add the line-number           | Avoid passing the program counter into every function. (1) throw where errors occur (2) catch in the main loop where `pc` is defined (3) pre-pend `pc` and (4) re-throw.|
| 2025-12-14 | #12d | vm      | switch-case instead of pattern matching             | Easier to step through the interpreter with a debugger. Not being able to define local variables in the switch-case clauses is a real pain though.|
| 2026-04-06 | #022 | vm      | switch-case with function call                      | Keeps the switch-case simple, and allows creating local variables and writing clean code for each case individually.|
| 2025-12-14 | #390 | MIR     | function parameters as an array                     | All information about a function is in its declaration. The alternative would be separate instruction for each argument, like WASM, which is kind of like an `alloca`.|
| 2025-12-14 | #628 | LIR     | do not support immediate values in LIR              | Simplifies interpreter. The code would always have to check if an argument is a Register or a Constant though.|
| 2025-12-17 | #982 | impl    | create deno.json file instead of direct imports     | Needed for CI pipeline via Github Actions. Deno automatically checks for a deno.json or package.json and installs the necessary dependencies on the system.|
| 2025-12-30 | #8e9 | vm      | execution state stored in an object                 | Easier testing and debugging with pure functions. Interpreter is a state monad with `(Program, Context) -> Context` run to a fixed point. Enables use of match-expressions.|
| 2025-12-30 | #1ac | vm      | keep the program and the state separate             | Separation of concerns. There are functions which only need the state or only need the program.|
| 2026-01-01 | #60c | LIR, vm | `addressOf` and `load` as explicit instructions     | Keeps the grammar and machine implementation simple, albeit more verbose. Allowing them inline, such as `%z = ADD (deref %r) b` would complicate things.|
| 2026-04-05 | #b66 | AST     | define entire grammar using TypeScript type-system  | Validate inputs with very low implementation effort. For a linear IR with fixed-depth nesting, maximum recursion-depth of the TypeScript type-checker is not a problem.|
| 2026-04-05 | #043 | impl    | check validity of the input                         | Validations are a form of documentation. Avoids needless debugging due to invalid inputs.|
| 2026-12-22 | #d87 | impl    | micro-passes for validation                         | Easy to debug and maintain. Each pass checks exactly one property.|
| 2026-04-05 | #e28 | LIR,MIR | support integers only, at first                     | Keep things simple. Booleans can be represented as 1-bit integers. Eliminates the need for boolean operations. No type mismatches to worry about.|
| 2026-04-05 | #1e6 | MIR     | support literal (immediate value) arguments         | Convenience and expressiveness. Makes IR programs much shorter. Example: `%x = add a 2`. Enables direct compilation to assembly code with immediate values.|
| 2026-04-05 | #a0c | vm      | use a stack pointer instead of stack frames         | Makes it easy to implement pointers to stack values, since all of stack memory can be modelled as an array, and a pointer is just an index into that array.|
| 2026-04-05 | #e30 | vm      | include a generation counter in the stack memory    | Allows the runtime environment to report memory leaks. All it needs to do is check whether or not a pointer has the same generation as the memory it is pointing to.|
| 2026-04-05 | #6c4 | AST     | instructions and terminators with same array format | Keeps field-access simple and uniform. The tag and 1st argument can be accessed with simple helpers for all types.|
| 2026-04-05 | #955 | AST     | use JS objects, for program, function, and block    | The evaluator and static analysis passes have direct access to the program structure, and don't need to generate an index.|
| 2026-04-05 | #bc9 | impl    | pass `branch` block label arguments as a pair       | Makes the IR more uniform, 3-address code. Makes `branch` more cumbersome, but eliminates the need to support a 3rd argument.|
| 2026-04-08 | #cc9 | impl    | lower to a really simple linear IR for execution    | Much simpler evaluator. A lowering pass is extra implementation work, but separates concerns between analysis and execution. Each IR can be optimized for its task.|
| 2026-04-08 | #132 | vm      | separate stacks for data and control frames         | No need to maintain current state separately, the current control frame information can always be retrieved from the top of its stack.|
| 2026-04-09 | #c12 | impl    | split src/ into subfolders                          | Encourage clear interfaces and a clear separation of concerns between static analysis, high and low IR, lowering passes, and the runtime.|
| 2026-04-11 | #7ee | LIR     | include a `Noop` instruction in the LIR             | With an optional 'note' field, the noop can be used to document function and block labels in the LIR code, for readability and debugging.|
| 2026-04-11 | #bc5 |         | object types for constant values and line numbers   | Reduces confusion. Variable offsets are passed as plain numbers, since they are the most common. Primitives and LineNumbers introduce some type-safely.|
| 2026-04-18 | #526 | MIR     | remove the `Update` instruction for now             | Not needed for now. Only makes sense for aggregates such as array, product, and sum-types. Those will be implemented much later.|
| 2026-04-19 | #844 | MIR     | don't implement the heap memory via `Own`, yet      | Less implementation work for a proof of concept. Basic memory safety can be shown on stack memory. Avoids having to implement alloc and free right now.|
| 2026-04-24 | #615 |         | use pretty-printer to validate JSON input           | Allows writing plain IR code in test-cases and then AI-generating the JSON confidently, since every unit test can check that `pretty_print(high_program) === input_code`.|
| 2026-04-24 | #4b4 | MIR     | avoid lowering before analysis, tweak MIR instead   | Keep the code simple. Avoid extra lowering passes before analysis since those make reasoning and error-reporting more difficult. Optimize MIR for ease of analysis.|
| 2026-04-26 | #cfc | MIR     | type annotations in MIR                             | Pointers must be distinguished from Integers during static analysis. Block bindings and `identity` may take either one, so implicit types are not an option.|
| 2026-04-26 | #541 | MIR     | provide types as an argument to instructions        | Similar syntax as LLVM IR and Zig. Allows overloading functions later.|
| 2026-04-26 | #efb | MIR     | annotate function parameter types explicitly        | Enable type-safety of user-defined functions.|
| 2026-04-26 | #33c | LIR,MIR | no type-parameters (templates) for functions        | Monomorphic functions keep things simple, for now. Would enable user-defined functions with the same syntax as built-in instructions, but would require Type variables.|
| 2026-08-29 | #9aa | MIR     | dedicated AST nodes for Parameters, Locals, etc     | Short and readable. Allows writing `["parameters", ["Int"], ["Int"]]` instead of for example `["list", ["param", ["Int"]], ["param", ["Int"]]]`.|
| 2026-08-29 | #f57 | MIR     | every AST nodes begins with a tag                   | Simple uniform dispatch. AST in unit tests becomes more verbose though.|
| 2026-08-29 | #b13 | MIR     | build IR from symbolic expressions only             | Simple uniform structure which simplifies lowering and analysis.|
| 2026-08-29 | #70d | MIR     | indices instead of names for function and block ids | Simplifies analysis and lowering to LIR. Both the analysis and LIR need indices, not names.|
| 2026-08-29 | #12f | MIR     | switch from HIR to MIR                              | Simplify codebase. This makes the IR a bit less human-readable. A possible HIR or surface language, optimized for human readablity, is future work.|
| 2026-08-31 | #082 | MIR     | introduce `let` as a keyword                        | Improves readability. `(let %2 (add (copy %0) (copy %1)))` has quite a bit of nesting, but it is clear which variable is being defined, and which ones are being used.|
| 2026-09-03 | #d41 | HIR     | permanently remove HIR                              | YAGNI. Keep the repo free from unused stuff. It's in the history if needed, and the exact grammar is also preserved in my notes if I need it for reference.|
| 2026-09-09 | #014 | doc     | delete invariants.md                                | Completely outdated. By design, MIR satisfies all but one of those documented invariants. More thorough documentation will be created elsewhere.|
| 2026-10-01 | #8f9 | MIR     | remove `Own` pointer type                           | Not needed. A variable always has the same semantics: a unique owning handle to data. How/if it is stored in memory is determined by lifetime requirements and qualifiers.|
| 2026-10-13 | #ff5 | MIR     | block parameters inspired by MLIR                   | Simplifies availability analysis. Analysis is almost identical to function calls. Easier to reason about and explain to other people than phi nodes.|
| 2026-11-14 | #f40 | analysis| do availability analysis only for reachable blocks  | Clear semantics. Input BlockState can be computed for those blocks. For unreachable blocks, an 'Unknown' BlockState is better than guessing what the programmer intended.|
| 2026-11-29 | #e98 | impl    | use the define-use-drop DSL for static analysis     | Simpler implementation of analysis passes. Separates the IR instructions from the actual checker which does the Availability analysis.|
| 2026-11-29 | #a5e | MIR     | no runtime 'drop flag' like Rust                    | Performance. A runtime drop flag has to be checked at runtime. It's better for performance to use static analysis to ensure everything is dropped.|
| 2026-12-16 | #2a5 | term    | use the term 'variable' instead of 'resource'       | Clarity for the average reader. Using the term 'resource' is an uneccessary level of abstraction/indirection which causes needless cognitive overhead for the reader.|
| 2026-12-16 | #a91 | impl    | ai-generated files have a `*.ai.*` file extension   | Clearly identifies which files are 100% AI-generated. These files can be re-generated on demand. They are _not_ a source of truth about how something should be done.|
| 2026-12-16 | #1cb | term    | use the terms 'scalar' and 'composite' types        | Widely used and understood terminology. Scalar types include integers, floats, booleans, and chars. Composite types include tuples, structs, arrays, and unions.|
| 2026-12-16 | #1f8 | term    | use the terms 'goto' and 'branch' for control flow  | Clarity. `goto` has a connotation of just blindly (unconditionally) jumping somewhere, which is what it does. `branch` implies several options.|
| 2026-12-16 | #425 | MIR     | using a variable creates a temporary value          | Semantics aligned to hardware. A temporary value in a register can be used for computation. Similar to "rvalue" in C and "expression value" in Rust.|
| 2026-12-16 | #b4e | term    | use the terms `copy` and `move` for variable access | Well-known terms. They create a temporary value which can be used for computation.|
| 2026-12-16 | #345 | MIR     | the `identity` instruction binds a temporary value  | Consistent structure in MIR grammar. `(let %1 (identity (copy %0))` looks strange at first, but the `copy` creates a temporary value from `%0` and `identity` stores it.|
| 2026-11-27 | #8fb | MIR     | `borrow` is not a `copy` of the variable            | Borrowing a variable, i.e. taking its address, does not involve copying. A `no_copy` variable can be borrowed. Availability analysis must ensure the variable is Available.|
| 2026-12-16 | #8e3 | MIR     | `borrow` is an operand, like `copy` and `move`      | Consistent structure. Taking a reference creates a temporary value. It can be passed to a function/block or bound to a variable, just like `copy`, `move`, or `literal`.|
| 2026-12-16 | #81e | MIR     | `branch` does not take any block arguments          | Simpler grammar, analysis, and lowering. `goto` can handle arguments at the end of its block. `branch` with arguments would require inserting edge blocks.|
| 2026-12-16 | #e6c | MIR     | `goto` takes block arguments                        | Path-dependent control-flow joins are necessary. For static single assignment this requires either phi-nodes or block parameters. Block parameters in `goto` are simple.|
| 2026-12-16 | #7e8 | MIR     | all function arguments are passed simultaneously    | Ensures there is no aliasing between arguments. Ensures all arguments are valid for the entire function call. Same ownership semantics regardless parameter order.|
| 2026-12-16 | #d53 | MIR     | all block arguments are passed simultaneously       | Ensures there is no aliasing between arguments. Allows swapping variables. Same ownership semantics regardless of parameter order.|
| 2025-12-16 | #423 | MIR     | prefix variables, blocks, functions with `%`,`^`,`@`| Sigils make it easy to identify which kind of id is which. Code is much shorter than `(variable 0)`. Notation is consistent with MLIR.|
| 2026-12-17 | #48a | MIR     | all MIR instructions take operands as arguments     | Keeps the grammar simple and uniform. Separation of concerns between grammar and type-checker. `load` on a Literal or `add` on a Borrow are type errors, not syntax errors.|
| 2026-12-20 | #19a | vm_MIR  | store control and data in a dedicated stack frame   | Easy to debug and reason about. Stack frames can be inspected directly and individually in the debugger. Runtime-performance is not a concern right now.|
| 2026-12-22 | #b3d | vm_MIR  | interpret MIR directly                              | Smaller codebase. Lowering pipeline and LIR can be deleted. Since #81e MIR has explicit edge-blocks. No pass to add edge blocks is needed and direct execution is practical.|
| 2026-12-22 | #82a | vm_MIR  | interpret heap/stack memory opaquely                | MIR does not state how/where a variable is stored. The compiler makes that decision #3ab so a MIR interpreter must handle variable allocation generically.|
| 2026-12-22 | #b83 | vm_MIR  | interpreter checks runtime types                    | Allows testing the type-checker against the interpreter.|
| 2026-12-22 | #3b4 | vm_MIR  | interpreter has variable states and locks-and-keys  | Allows testing the borrow-checker against the interpreter. The lifecycle, linearity, and validity of references can be checked at runtime.|
| 2026-12-22 | #28c | vm_MIR  | most functions are `(Program, Context) -> Context`  | Reduces boilerplate code. Functions like `(StackFrame, Id) -> Value` have better encapsulation but require much more unpacking/repacking of objects which clutters the code.|
| 2026-12-22 | #012 | vm_MIR  | separate types for available and unavailable slots  | Fewer tests for `undefined` in the code. High-level type information flows through the program.| 
| 2026-12-22 | #0f8 | vm_MIR  | helpers combine retrieval, assertion, type narrowing| Clean and simple code. If errors are non-recoverable, a function `available: (Available \| Unavailable) -> Available` which throws on 'Unavailable' is extremely useful.|
|            |        |         |                                                     | | 

## Decisions for Upcoming Development

The following decisions have not been implemented yet. Most of them are not even in the language concept yet.
None of them are in the implementation.

| 2026-11-29 | #0bc | MIR     | TODO: forbid re-`define` from Available state             | Soundness. Loops can re-`define` variables. `drop` must not be skipped. References must point to Available variables, not dangle to variables from the previous iteration.|
| 2026-11-27 | #fe9 | MIR     | TODO: analyze transitive points-to set for Availability   | Soundness. This is unsafe: `%x = 42; %r = borrow x; %rr = borrow r; drop %x; y = call F %rr`. The transitive points-to set of `%rr` must be Available when `F` is called.|
| 2026-11-29 | #9c3 | MIR     | TODO: variables must be dropped explicitly on all paths   | Clear semantics for `drop` and `return`. Linear IR is easy to check. Replaces `must_drop`. Surface language chooses how/where to `drop`. Allow RAII + tailcall optimization.|
| 2026-11-29 | #3ab | MIR     | TODO: compiler decides memory allocation                  | Performance. Keeps IR simple. Provides room for aggressive compiler optimizations. Can use a 'ladder' of memory allocation strategies,similar to the Swift compiler.|
| 2026-11-29 | #6ea | MIR     | TODO: there is only one kind of `let`                     | Simple. Since the compiler decides memory allocation, there is no need to distinguish heap and stack allocations.|
| 2026-11-29 | #28d | MIR     | TODO: there is only one kind of `drop`                    | Simple. Since the compiler decides memory allocation, the user cannot know if/when `free()` is necessary. Only the compiler knows if a `free()` must be inserted on drop.|
| 2026-11-29 | #aed | MIR     | TODO: `must_alloc` qualifier forces heap allocation       | Control over performance. Allows a programmer to make the stack frame smaller for cache performance, or to free a large static datastructure early.|
| 2026-11-29 | #3ef | MIR     | TODO: `no_copy` qualifier forbids cloning a variable      | Enables unique variable handles. This is very useful for file-handles, network sockets, and other variables. This can also enable a capability system for side-effects.|
| 2026-11-29 | #e6a | MIR     | TODO: `no_escape` qualifier forbids returning an argument | Smaller lifetime requirements. Simpler than lifetime annotations. Individual parameters can be excluded from the union of points-to sets for the return value.|
| 2026-11-29 | #297 | MIR     | TODO: `no_escape` poisons its constituent types           | Soundness. In a function takes a `no_escape` tuple of references as an argument, neither the tuple nor any of the references inside it are part of the result's lifetime.|
| 2026-11-29 | #519 | MIR     | TODO: do NOT use a qualifier for 'borrowable' variables   | Better compiler optimization. If a variable and a reference to it exist, but the reference is never used, the compiler should be free to place the variable in a register.|
| 2026-11-29 | #40d | impl    | TODO: power-set lattice for availability analysis         | Accepts more valid programs. A variable which is `{Undefined, Dropped}` can be re-defined. A variable which only encodes 'Ambiguous' has lost that information.|
|            |        |         |                                                     | |

## Revoked Decisions

The following decisions have been revoked.
This usually means they have been superceded by another decision, but are kept here for reference in case the Id is still mentioned somewhere.

| YYYY-MM-DD | Id     | Tag     |
| ---        | ---    | ---     |
| 2025-12-14 | #ef4 | input   |
| 2025-12-14 | #9e7 | LIR     |
| 2025-12-14 | #f88 | vm      |
| 2025-12-14 | #e6e | HIR     |
| 2026-01-04 | #d80 | IR, impl|
| 2026-04-26 | #1b5 | HIR     |
| 2025-12-14 | #309 | vm      |
