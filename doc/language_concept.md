# Concept: Single Ownership IR
by **Marco Nikander**

A concept for an intermediate representation is presented.
It combines **static single-assignment form** and the **single-ownership principle** into one IR.
The goal of this IR is to guarantee memory-safety without needing a garbage collector.
In its current form, the IR is unsound, with several known [issues](#issues) regarding memory-safety.
The goal is that if a given program can be compiled into this IR, then the validity of all references can be analyzed statically via [borrow-checking](https://en.wikipedia.org/wiki/Rust_compiler#Borrow_checker).

Key design decisions and the resulting properties of the IR are discussed.
The IR emphasizes simplicity of the concepts and the analysis, at the expense of some expressiveness.
The pointer-graph is a directed acyclic graph, by construction.
Certain programming constructs, such as doubly-linked lists, cannot be expressed directly.
The semantics semantics of the IR allow a number of performance optimizations and characteristics.
These include: compiler-chosen memory allocation, pointer-aliasing guarantees, linear/affine types, and destructive updates.
The present formulation supports only integers of fixed width, references, expressions, and control flow.
Future work includes tuples, unions, arrays, function-pointers, and side-effects.

## Table of Contents

- [A Few Ideas](#ideas)
- [A Language and a Machine](#language)
- [Moving Somewhere Else](#move)
- [The Lifecycle of a Variable](#lifecycle)
- [A Thinly Veiled Reference](#references)
- [The Function Boundary](#functions)
    - [Calling a Function](#call)
    - [Returning from a Function](#return)
- [Static Analysis](#analysis)
- [Known Issues](#issues)
- [Conclusion](#conclusion)
- [Future Work](#future)
- [Further Reading](#resources)
- [Appendix](#appendix)
    - [Destructive Update](#update)
    - [Materializing a Variable](#materialization)
    - [Type Qualifiers for Fine-Grained Control](#qualifiers)
    - [Lifetime Annotations and 'No Escape'](#lifetime)
    - [Pointer Aliasing](#aliasing)
    - [A Domain-Specific Language for Availability Analysis](#dsl)

## A Few Ideas
<a id="ideas"></a>

[**Static single-assignment (SSA) form**](https://en.wikipedia.org/wiki/Static_single-assignment_form) is a form of code where each variable is assigned-to only once.
Languages which allow the mutation of values can be translated into SSA by _versioning_ variables.
A variable `x`, whose value is changed several times in the original program, is replaced by `x_0`, `x_1`, `x_2`, ... in SSA form.
SSA form makes dataflow clearly visible and is well-suited for many compiler optimizations.
Many production compilers use intermediate representations (such as LLVM IR) which are based on SSA form.

**Resource** is a general term used to refer to entities such as data in memory, file handles, network connections, or hardware devices such as a GPU.
Resources typically have a state.
Many resources require construction to acquire them, and destruction to dispose of them.
Some examples are:
- memory which must be allocated and freed
- a file handle which must be opened and closed
- a network socket which must be opened and closed

[**Resource acquisition is initialization (RAII)**](https://en.wikipedia.org/wiki/Resource_acquisition_is_initialization) is a programming technique where a constructor is used to acquire a resource and a destructor is used to release that resource.
This ties a resource to the lifetime of one or more objects.
Smart pointers are a typical example of this technique.

**Single ownership** is the notion that _exactly one_ variable is responsible for one resource.
This is closely related to RAII.
Only that one variable, the 'owner' is allowed to modify the state of that resource.
The owner has the cleanup obligation for the resource.
Ownership can be transferred from one variable to another, or from one function to another.
This is commonly called `move`.
Single ownership stands in contrast to _shared_ ownership, where several variables are allowed to modify the state of a resource.
This IR does not support shared ownership.
That is a limitation, but also simplifies the semantics of the IR, and avoids the need for techniques such as reference counting at runtime.

<!-- TODO: briefly explain what I mean by memory safety -->

_Static Single Assignment (SSA)_ and _Single Ownership (SO)_ can be combined in an intermediate representation which satisfies both properties.
Typically, in SSA, there is a notion of a "def-use" chain.
This refers to the definition of a variable, and its subsequent uses in computations.
To model ownership, moving, dropping, and also references, a richer set of primitives is needed, than just SSA provides.

## A Language and a Machine
<a id="language"></a>

The workings of single assignment and ownership can be explained using a small integer-only language and a machine which runs it.
**When this fictional machine is running, it calls functions, computes values, creates and destroys variables, jumps from block to block, and returns from functions.**
How exactly these variables are stored, on the heap, in the stack frame, in registers, or inlined in the source code, is _not relevant_ for the abstract machine.
What _is_ relevant for the machine is ownership, references, and the availability of variables.

The language is structured as follows:
- A program is a list of functions.
- A function is a list of blocks.
- A block is a list of instructions.
- The instructions within a block can `define` or `drop` variables.
- The _last_ instruction of every block is control-flow instruction (`goto`, `branch`, `return`).
- A `define` has a value-producing operation on the right hand side.
- An operation takes operands.
- An operand is either: 1. a `constant` value, 2. a `peek` (read) of an existing variable, or 3. a `move` of an existing variable.
- Operations include an identity function, function calls, referencing and dereferencing, as well as unary and binary operations.
- The naming convention for functions, blocks, and variables is similar to [Multi-Level Intermediate Representation (MLIR)](https://en.wikipedia.org/wiki/MLIR_(software)) in the LLVM project.
- Functions can take parameters.
- Blocks can take parameters. This is equivalent to Phi-nodes from classical SSA. [Block parameters](https://mlir.llvm.org/docs/LangRef/#blocks) are taken from MLIR.
- Integers and references are supported. Note that a type-checker must forbid the casting of references to integers and must forbid "pointer arithmetic" on references, so that these programs are memory-safe.
- Tuples, variants, structs, arrays, or other datatypes are (currently) not supported.
- Side-effects, such as file IO, are (currently) not supported.

<!-- TODO: does this syntax need an end terminal such as ';' or 'end' to mark the end of a term? -->
The syntax is given by the following context-free grammar:
```abnf
; programs, functions, and blocks
program     = *function                       ; a program is a list of functions
function    = "function" functionId *parameter *block
block       = "block" blockId *parameter *(define / drop) terminator
parameter   = "parameter" *variableId
terminator  = goto / branch / return

; basic forms
define      = "define" variableId expression  ; create a variable
drop        = "drop" variableId               ; destroy a variable
goto        = "goto" target                   ; unconditional branch
branch      = "branch" operand target target  ; conditional branch
return      = "return" variableId             ; return from a function

; expressions
expression  = identity / call / reference / dereference / unary / binary
identity    = "identity" operand              ; copy/forward an operand
call        = "call" functionId *operand      ; function call
reference   = "reference" peek                ; create reference to a variable
dereference = "dereference" (peek / move)     ; access the underlying variable
unary       = "unary" operand                 ; placebo for: not, negate
binary      = "binary" operand operand        ; placebo for: add, subtract, ...

; jump targets, operands, identifiers
target      = "target" blockId *operand       ; branch-target with arguments
operand     = peek / move / constant          ; all three kinds of operands
peek        = "peek" variableId               ; access/read variable
move        = "move" variableId               ; transfer ownership to operation
constant    = "constant" 1*DIGIT              ; an 'immediate' value
variableId  = "%"1*(ALPHA | DIGIT)            ; %x is a variable id
blockId     = "^"1*(ALPHA | DIGIT)            ; ^entry is a block id
functionId  = "@"1*(ALPHA | DIGIT)            ; @foo is a function id
```
This grammar is in [augmented Backus-Naur form (ABNF)](https://en.wikipedia.org/wiki/Augmented_Backus%E2%80%93Naur_form), though whitespace with the 'WSP' keyword has been omitted for clarity.
The implementation uses [symbolic expressions](https://en.wikipedia.org/wiki/S-expression) with approximately the above keywords and structure.

## Moving Somewhere Else
<a id="move"></a>

To `move` a variable, effectively means that the value is transfered from one name to another.
For example:

```
x = 42
y = move x
```
After this code has run, `y` has the value `42` and `x` is Dropped, i.e. `x` cannot be accessed anymore.
Something very similar happens when an argument is moved into a function call:
```
x = 42
y = call foo (move x)
```
Suppose the function `foo` takes one parameter, called `arg`.
Then during the execution of `foo` that `arg` is `42`.
As soon as the function is called, `x` is no longer Available outside the function.

Under the hood, a compiler can use `move` semantices to perform [destructive updates](#update).
This allows the runtime performance of mutable data, while maintaining the semantics immutable data.

## The Lifecycle of a Variable
<a id="lifecycle"></a>

Using a variable before it is defined is a programming error.
Consider the following pseudocode:
```
x = 42
drop x
y = x    // error: x has already been dropped
```
To ensure that programs are valid and memory-safe, two broad groups of programming errors must be prevented.
It is an error to do something with a variable...

1. before it has been defined
2. after it has been destroyed

The second group of errors are well known under terms such as 'use after free' or 'double free'.
Static analysis of the program can detect these errors.
To do this, each variable has a state at each point in the program.
The following diagram illustrates the **lifecycle** which a variable goes through, as the program executes.
It shows how instructions with `define`, `peek`, `move`, or `drop` change the state of a variable.

<a id="lifecycle-diagram"></a>
```mermaid
flowchart LR;
    Z@{ shape: sm-circ, label: "Small start" }
    U(((Undefined)));
    A(((Available)));
    D(((Dropped)));
    E((Error))
    Z --> U;
    U -->|define| A;
    U -->|peek, move, drop| E;
    A -->|peek| A;
    A -->|define| E;
    A -->|move, drop| D;
    D -->|define| A;
    D -->|peek, move, drop| E;
```

The two groups of errors are:

1. (`peek` | `move` | `drop`) without a prior `define`
2. (`move` | `drop`) followed by (`peek` | `move` | `drop`)

These transitions must be reported as errors by the static analysis.

It is interesting to note that this diagram is a state machine.
Conceivably, this could be checked with regex tooling.
The life-cycle of each individual variable is the regular language:
```abnf
lifecycle = "define" *"peek" *( ("move" / "drop") "define" *"peek" ) ["move" / "drop"]
```

This diagram also contains a subtle point about `define`.
It's worth repeating that the code is in static single-assignment (SSA) form.
**There can only be one `define` instruction for each variable, in the entire program.**
Inside a function call, the only way that a variable can encounter a `define` more than once is if there is iteration, for example a for-loop.
Re-defining a variable which _might_ still be Available, is an error.
This ensures a variable's lifetime ends before a possible re-definition.

## Joining Several Paths

Control flow joins, such as code after an if-else block, introduces another challenge: the state of a variable may become ambiguous.
Static analysis needs to account for this possible 'superposition' of states.
This can be done by representing the state of each variable as a tuple `[Boolean, Boolean, Boolean]`.
The three booleans encode whether or not a variable is Undefined, Available, and Dropped, respectively.
Then it is possible to encode that a variable is in one of the three states, or in some superposition of multiple states.
This is a 'power-set [lattice](https://en.wikipedia.org/wiki/Lattice_(order))'.

Looking at the [lifecycle diagram](#lifecycle-diagram), it can be seen that a superposition of Undefined and Dropped allows a `define`.
For all other superpositions: a `define`, `peek`, `move`, or `drop` is an error.
More information of control flow joins in SSA, specifically phi-nodes and block parameters can be found in the [primer on static single-assignment form](./intro_to_ssa_form.md).

## A Thinly Veiled Reference
<a id="references"></a>

A reference is a handle which allows accessing a variable.
Multiple references to the same variable can be created.
References are defined to be **non-owning**.
This is useful when one or more functions need access to the data.
Dereferencing is effectively a `peek` at the pointed-to variable.
This allows sharing data, but _not_ sharing ownership.
References _cannot_ be used to `move` or `drop` the pointed-to variable.
Only the owning variable is allowed to `move` or `drop` the data.
If the variable has a `drop` function to perform mandatory cleanup, the owning variable carries the responsibility to call `drop`.

Consider the following snippet of pseudo-code:
```
x = 42
r = reference x
drop x
y = dereference r    // error: 'r' is a dangling reference
```
1. A variable `x` is defined with the value 42.
2. A reference `r` is defined, which points at the variable `x`.
3. `x` becomes Dropped, so it is no longer Available.
4. A variable `y` is defined, with the value obtained by dereferencing `r`.

After the third line, `r` is a [dangling reference](https://en.wikipedia.org/wiki/Dangling_pointer).
It points at a variable which no longer exists.
Blindly copying the bytes which reside at the former memory address of `r` is unsafe, because that memory may already be used for something else.
A [borrow checker](https://en.wikipedia.org/wiki/Rust_compiler#Borrow_checker) detects the possibility of dangling references at compile-time.

In this IR, a reference points at a variable, and _not_ at the storage location of that variable.
This is different from how pointers are defined in many languages.
This means that if the variable is moved, a reference to that variable becomes dangling.
Thus, the following snippet of pseudo-code contains an error:
```
x = 42
r = reference x
y = move x
z = dereference r    // error: 'r' is a dangling reference
```
In the line `y = move x` the variable `x` becomes Dropped.
This means the reference `r` is no longer valid, because it refers to the variable `x`, _not_ the storage location.

In general, the set of variables which a reference might point to, is known as the "**points-to set**".
Inside a function, the points-to set of a reference can be computed using well-known algorithms such as [Steensgaard's algorithm](https://en.wikipedia.org/wiki/Steensgaard's_algorithm) or Andersen's algorithm.
A reference is **valid** when every variable in its points-to set is Available.
The task of static analysis is to ensure that **every Available reference is valid**.
(This is more conservative, but simpler, than Rust's guarantee that every [_live_](https://en.wikipedia.org/wiki/Live-variable_analysis) reference is valid).

References are themselves just variables.
They have the same [lifecycle](#lifecycle-diagram) as all other variables.
Just like all other variables, references are immutable.
Immutability ensure an important property by construction: _the points-to graph is always a directed acyclic graph (DAG)_.
This is a central benefit and limitation of this IR.
It greatly simplifies 'pointer' analysis.
It also means there is no way to express a doubly-linked list using references.
Dynamic arrays or constructions such as Java's array-list must be used instead.

> **Known issue**: currently, this DAG property can be violated by references-to-references passed into loops via block arguments.

The validity of each reference depends on its points-to set.
Since the points-to graph is a directed acyclic graph, a topological order exists.
Each reference relies on everything which is reachable from its points-to set, to ensure its validity.
This principle can be illustrated by a stepped pyramid or, perhaps more creatively, by a German fairytale known as the "town musicians of Bremen".

![Town Musicians of Bremen](./bremen_town_musicians.svg)

_The town musicians of Bremen, from a fairytale. When the animals are performing a song, each animal stands on the back of the animal below it._

The front legs can be seen as the beginning, i.e. the `define`, of a variable/reference.
The hind legs symbolize the end, i.e. the `drop`, of that variable/reference, at a later point in the source code.
To ensure the whole tower of references doesn't fall over (no dangling references; no dangling feet), a reference must `drop` before (or at the same time) as the layer below it.
When a variable is passed into a function as an argument, the points-to set must also be checked.
Conservatively, every variable in the transitive points-to set of a reference `ref` must be Available when:

1. `ref` is defined
2. `ref` is peeked
3. `ref` is moved
4. `ref` is dropped

Seen from another perspective, a reference `ref` which (transitively) points at a variable `x` becomes invalid when:

1. `x` is re-defined
2. `x` is moved
3. `x` is dropped

In the [lifecycle](#lifecycle-diagram) of variables, a `move` of an Available variable changes its state to Dropped.
Returning to the example from above:
```
x = 42
r = reference x
y = move x
z = dereference r    // error: 'r' is an invalid reference
```
This is an error, because the reference `r` becomes invalid when `x` is moved.
Static analysis of the line `z = dereference r` will apply rule #2, and check the availability of the entire points-to set of `r`.
The points-to set of `r` contains `x`, and `x` is Dropped (not Available), thus, `r` is dangling reference and an error is reported.

This approach to borrow checking is possible due to the _combination_ of:
- the chosen [lifecycle](#lifecycle-diagram) of variables
- the choice of non-owning references
- single ownership
- single assignment, i.e. immutability, which results in a points-to graph which is a DAG

These design decisions also open the door to an elegant way of performing the Availability analysis, using the points-to set and a small [domain-specific language (DSL)](#dsl).

## The Function Boundary
<a id="functions"></a>

A function can call other functions, pass arguments, and return to its caller.
Several invariants must be checked, especially when references are passed or returned.
References passed into a function must stay valid as long as that function is executing.
References returned from a function must stay valid as long as that reference is Available.

<!-- Rust employs lifetime annotations to explicitly track the dependencies between the lifetimes of references.
This IR may be able to avoid the need for those lifetime annotations.
This comes at the cost of a more conservative analysis (more false-positives), but with the benefit of a simpler language. -->

### Calling a Function
<a id="call"></a>

In this IR, there are three ways something can be passed into a function:
1. `peek` at a variable
2. `move` a variable
3. `peek` or `move` a reference to a variable

For example:
```
x = 1
y = 2
z = foo x (move y)
```
In this function call, the variable `x` is copied into function `foo` and `y` is moved into `foo`.
Both `x` and `y` must be Available for the function call to be allowed.

Here is an example with a reference:
```
x = 1
y = 2
r = reference y
z = foo x r
```
Here, both the variable `x` and the reference `r` are copied into the stack frame of the function `foo`.
This next example is a bit more subtle:
```
x = 1
r = reference x
z = foo x r
```
It is very similar to the previous example.
There is a point worth highlighting though.
The `x` and `r` are _copied_ into `foo`.
The copied reference points at _the original_ `x` in the caller.
If the function needs a reference to one of its arguments, then it must create that reference itself.
This reduces the need to reason about [pointer aliasing](#aliasing) in the static analysis.

Variables which `move` into a function, transfer their ownership to the corresponding parameter just like any other `move`.
In this IR, **all arguments to a function are passed _simultaneously_**.
This leads to an interesting corner case.
In the following snippet, a variable is moved into a function and a reference to that variable is _also_ passed into the function.
```
x = 42
r = reference x
y = foo((move x), r)    // error: dangling reference 'r'
```
All arguments are treated as if they are passed simultaneously.
The `x` is in the process of being dropped.
That means `r` is in the process of becoming an dangling reference.
If this were allowed, the function `foo` would receive a dangling reference.
This is _not_ allowed in the IR.
It is a compile-time error.
The actual implementation of the analysis must account for these simultaneous semantics.
For every argument, the transitive points-to set must remain Available.

### Returning from a Function
<a id="return"></a>

Function returns must account for several potential pitfalls.
<!-- This is done via [escape analysis](https://en.wikipedia.org/wiki/Escape_analysis). -->
Semantically, the `return` instruction does several things _simultaneously_:
- `move` the result to the return address in the caller
- `drop` every other Available variable

Consider this example, in Go:
```go
func foo() () {
    x := 42
    r := &x
    return r
}
```
Depending on the language, code like this may or may not create a dangling pointer.
In Go, the compiler will promote `x` to be a heap-allocated variable, so it outlives the function call and the pointer `r` stays valid.
In this IR, the snippet causes an error because `r` points to `x`, and `x` is Dropped on `return`.
Since the points-to set of `r` contains `x` and `x` is being Dropped, the availability analysis detects this dangling reference.
<!-- How the actual implementation ensures the semantics of everything happening simultaneously, will be covered in the analysis concept paper. -->
<!-- TODO: add a link, once the analysis concept is written. -->

The following snippet illustrates another kind of error.
```go
func foo() () {
    x := 42
    r := &x
    return x, r
}
```
In this IR, a function return has the same _simultaneous_ semantics as a [function call](#call).
The `x` is in the process of being moved.
Even though the data continues to live on, the _variable_ `x` no longer exists after the `move`.
That means `r` is in the process of becoming an dangling reference.
If this were allowed, the caller of `foo` would receive a dangling reference.
This is _not_ allowed in the IR, and is a compile-time error.

The only way a function can return a valid reference to anything, is if it refers to something outside of the function.
Since the IR is free from side-effects, the only way such a reference can enter the function, is as an argument to the function.
At the function call site, it is ensured that a reference entering a function is valid for the entire duration of the function.
This means it is also safe to return that reference.

These semantics avoid what would otherwise be a host of special-cases in the analysis.
It is a product of single ownership and the validity of references being strictly tied to an Available variable, instead of being tied to the memory location.

A reference which is returned from a function, depends on the references passed into that function as arguments.
In general, the points-to set of the return value is the union of the points-to sets of the arguments.
[Lifetime annotations](#lifetime) or a 'no-escape' [qualifier](#qualifiers) are techniques to refine this resulting points-to set.

## Static Analysis
<a id="analysis"></a>

The static analysis for this IR broadly consists of five stages:

1. Well-formedness
2. Type-checking
3. Pointer analysis
4. Availability analysis
5. Escape analysis

In the well-formedness checks, the properties of static-single assignment form are checked.
In type-checking, the types of variables, expressions, and function signatures are checked for an exact match.
Pointer analysis computes the points-to set of each variable.
Availability analysis verifies that each variable has a valid [lifecycle](#lifecycle-diagram) along every control flow path.
Availability analysis is done with the help of a [domain-specific language](#dsl) and a dataflow analysis.
Escape analysis verifies that the return values of functions have valid lifetimes.
The return value must be consistent with the function signature, including [qualifiers](#qualifiers).
<!-- TODO: add a link, once the analysis concept is written. -->
<!-- This will be covered in detail in an analysis concept. -->

## Known Issues
<a id="issues"></a>

| #  | Resolved? | Description | Possible Solution |
| -- | --        | --          | --                |
|  1 | No        | A `branch` instruction with a `move` of one of its arguments, cannot be translated into the DSL directly. Blocks can have multiple outgoing or incoming edges. A `move` in a branch instruction needs to occur _along_ the control flow edge, i.e. exactly when _that_ control flow edge is taken. The `move` needs to happen _after_ leaving the block, but _before_ entering the successor block. | Allow `move` in `goto` instructions, and just do it at the end of that block. Forbid `move` in the `branch` instruction. To `move` a variable when branching, edge blocks have to be created explicitly, so they don't have to be created implicitly for the analysis or during lowering. This models the actual semantics correctly.|
|  2 | Yes       | A re-`define` of a variable in a loop, from an Available to an Available state, skips the `drop` function. Resources aquired within the loop are not cleaned up properly. | Forbid the redefinition of a variable which may be Available. Allow only Undefined or Dropped variables to be re-defined in a loop, so that the drop-obligation is always fulfilled.|
|  3 |           | A reference `%r` to a variable `%x` survives until `%r` is used. If `%x` is dropped or moved, and redefined in a loop, _before_ `%r` is checked, then the reference is resurrected and may point at the wrong variable or may be dangling. | Tricky. This may involve computing the set of all references whose points-to set includes a re-defined variable. That would be expensive. Alternatively, a `use` of the reference may need to be inserted in the loop body to check it for validity. (Where exactly would this `use` be inserted? At the end of the loop block?) Yet another alternative could be to require references to be dropped in certain cases. **The semantics of references in loops need to re-designed thoroughly.**|
|  4 | No        | Blocks which take arguments may end up with a variable which includes itself in its points-to set. A block `^B` which takes a reference `%r` as a parameter, could create a reference to that reference `%rr`, and branch to `^B` with `%rr` as an argument. When the static analysis computes the points-to set of `%r` it would include anything which might be passed into `^B`, as well as `%rr` and transitively `%r`. This violates the property that the points-to graph is always a directed acyclic graph (DAG). The type-checker would catch simple instances of this, but once algebraic types are included, with recursive types, this would not be a type-error and would pass the analysis.| This is a case of `%r` being re-defined. Forbidding a re-`define` of variables from a may be Available state would mean that `%r` has to be dropped inside `^B`. Note that if the loop ends with `goto target ^B (move %r)` or `branch ... target ^B (move %r)` then this soundness issue might _still_ be present. The semantics of references in loops need to re-considered thoroughly. **The difference between the runtime points-to graph and the static points-to graph needs to be considered here.**|
|  5 | Yes       | The points-to set is only checked one level deep. There may be a reference `%rrx`, to a reference `%rx`, to a variable `%x`. After a `drop %x` a `use %rx` is detected as an error by the compiler. A `use %rrx` is not detected as an error, since `%rx` is still Available and the check only goes one level deep. If `%rrx` is passed into a function it's points-to information is lost, and a dereferencing it twice causes an unsafe memory access. | When a reference is checked for validity, i.e. in a `use`, `drop`, or when passed into a function, the points-to set must be expanded recursively and _every_ variable at every depth in that points-to DAG must be checked for Availability.|
|  6 |           | The escape analysis can miss the fact that a return value depends on a particular parameter. A function taking a `no_escape` parameter `%pp` could take a reference `%rrx`, to a reference `%rx`, to a variable `%x` as its argument. Since `%pp` is `no_escape` it is not included when the points-to set of the return value is computed. The variable `%rrx` does not participate in the union of all argument's points-to sets. If the function body contains a line `%p = dereference %rrx` and `return %p` the escape analysis misses the fact that the result actually does depend on `%rrx`. | When a function parameter has the `no_escape` qualifier, the entire type must be recursively 'poisoned' with the `no_escape` qualifier. This means that if the function takes a pointer or an aggregate as a `no_escape` parameter, every single constituent part of that aggregate must also be treated as `no_escape`.|

## Conclusion
<a id="conclusion"></a>

This concept outlines an intermediate representation based on several ideas:

- static single assignment form, i.e. immutable data
- single ownership and resource acquisition is initialization (RAII)
- non-owning references, i.e. no `move` / `drop` of the underlying variable via a reference
- reference semantics tied to a variable, not the memory location
- references are required to be valid while they are Available (as opposed to live, as in Rust)
- references are immutable like all other variables (which implies that the points-to graph is a DAG)

The IR provides the compiler a number of useful semantic and performance properties.
The compiler can select the memory allocation for each variable (register, stack, heap, etc).
Several type-qualifiers can be used to express linear/affine types.
Destructive (in-place) updates are supported despite immutable semantics.
The IR provides the compiler a no-aliasing guarantee whenever mutation through a pointer is possible.
Type-qualifiers can also be used to exert fine-grained control over the semantics and performance of the generated code.

In its current formulation, the IR is not memory-safe.
Refinements of the concept, together with property-based testing and formal methods are needed to create and confirm a sound formulation.
The proposed IR makes several tradeoffs in expressiveness.
Notably a doubly-linked list cannot be directly constructed using references.
The IR features all control-flow mechanisms needed for structured programming.
Once fundamental data-structures such as tuples and arrays are added, which must also be memory-safe, the IR becomes Turing-complete.

## Future Work
<a id="future"></a>
Essential features which are absent from this concept:

- property-based testing
- suite of counter-examples for known issues with soundness
- soundness, especially relating to references in loops and references-to-refereces
- tuples
- tagged unions
- recursive datatypes
- arrays with compile-time or runtime bounds checking
- function pointers
- side effects such as file IO
- direct control over memory allocation and lifetimes
- ... and many more

# Further Reading
<a id="resources"></a>

| Source | Details | Remarks |
| :----- | :------ | :------ |
| Lively linear Lisp: "look ma, no garbage!"    | Henry Baker, 1992 | Demonstrates Lisp with linear types, and a heap allocator which works a bit like a free-list. One of the inspirations behind this IR. |
| Rust: ['Polonius' borrow-checker](https://rust-lang.github.io/polonius/what_is_polonius.html) | ? | An explanation of Rust's state-of-the-art 'Polonius' borrow-checker. In development for the past seven years. One of the inspirations behind this IR. |
| [Single Ownership and Memory Safety without Borrow Checking, Reference Counting, or Garbage Collection](https://verdagon.dev/blog/single-ownership-without-borrow-checking-rc-gc) | Ovadia, 2023 | An interesting blogpost with several similar ideas, from the creator of the 'Valen' language. |
| Static Program Analysis                       | Møller, 2012  | Good source for dataflow analysis, pointer analysis, and basics of static analysis. |
| SSA is Functional Programming                 | Appel, 1998   | Excellent simple introduction to SSA form and its parallels to functional programming. |
| Efficiently Computing Static Single Assignment Form and the Control Dependence Graph | Cytron, 1991 | Foundational paper on SSA and how it can be computed. |
| Introduction to Compilers and Language Design | Thain, 2016   | _Excellent_ introductory text to compilers. |
| [Locks and Keys](https://en.wikipedia.org/wiki/Locks-and-keys_(computing))| Wikipedia | A simple technique to avoid dangling references via runtime checks. Hurts performance, but is simple and safe. Used for diagnostics in an experimental interpreter for this IR. |

## Appendix
<a id="appendix"></a>

The appendix dives into more detail on several language features and their semantics.

### Destructive Update
<a id="update"></a>

Since variables are in static single assignment form, their value cannot be changed.
It would be easy to conclude that this is bad for runtime performance, especially for large datastructures which are very expensive to copy. 
This could also be bad for the performance of a loop counter.
Each time a value is changed, a new variable is needed.
This does _not_ mean that a new storage location is needed though.
Consider:
```
// old_counter is some value from the previous iteration
new_counter = old_counter + 1
```
In the above example, memory may need to be provided to materialize both the `old_counter` and `new_counter` variables.
The following example opens the door to a more efficient solution though:
```
new_counter = (move old_counter) + 1
```
Since the `old_counter` is moved, it is no longer needed after the `move`.
This code says:
- load the value of the `old_counter`
- the variable called `old_counter` is never needed again
- create a new variable called `new_counter`
- store the value plus one into the `new_counter`

What this means, is that the storage location of `old_counter` can be safely recycled for the `new_counter`.
The value can be updated _in place_.
The emitted assembly could look like this:
```
r0 = add r0 1
```
The semantics of the IR is "variables are immutable", but under the hood, an in-place update is being done.
It is possible exactly then when the original value is not needed anymore.
A `move` says that the variable is not needed anymore, and cannot be used anymore.
This technique is known as an in-place update or 'destructive update'.

For an array, a function such as `update array index new_value` could return a modified "copy" of an array.
For example:
```
new_array = update old_array 0 42`.
```
would copy the old_array, sets position 0 to be 42, and then bind that result to `new_array`.
A destructive update can be done with:
```
new_array = update (move old_array) 0 42
```
This takes the value of the `old_array`, discards the variable, sets position 0 to be 42, and then binds that result to a new variable called `new_array`.

Destructive updates are essential for the runtime performance of both loops and when working with large data-structures.
The IR allows this safely and explicitly via `move`.

### Materializing a Variable
<a id="materialization"></a>

It is up to the compiler to decide how a sequence of variable definitions, uses, and moves is actually implemented in assembly instructions.
It is up to the compiler to decide which variables are actually created in memory and how.
Consider the following example:
```
x = 42
y = move x
z = call foo (move y)
```
Assume this is part of a valid function written in this IR.
Since the IR is in static single assignment form, there is only one place in the code where `x` is defined: right here.
The variable `x` is used in exactly one place, to define `y`.
Since `x` is moved in the process, it cannot be used anywhere later in the code.
Thus, the following program has exactly the same meaning:
```
y = 42
z = call foo (move y)
```
Since `y` is only used in one place, and is also moved, the same simplification can be applied again.
The following program is semantically equivalent to both prior ones:
```
z = call foo 42
```

The variables `x` and `y` _exist_ in the original program.
In the compiled binary, they may or may not have a location in memory.
In this example, they could be safely erased and have no memory location at all.
In general, there are six possibilities for how a variable can be materialized:

1. erased (not materialized at all), as in this example
2. inlined into the source code
3. stored temporarily in a CPU register
4. if it is a return-value: stored in the stack frame of the caller (see [return value optimization](https://en.wikipedia.org/wiki/Copy_elision#Return_value_optimization))
5. stored in the current stack frame
6. stored on the heap via an `alloc()`, in which case the compiler must emit a `free()` where that variable is dropped

There is no `alloc` function which can be called to obtain a raw pointer to heap storage.
Under the hood, a variable which has been allocated on the heap, behaves like a mix of a C++ `std::unique_ptr` and a C++ style 'reference'.
Semantically, a variable is a variable.
It has a name and it is the unique owner of its data/resource, regardless of how the variable is materialized.
The emitted assembly instructions depend on which materialization was chosen.
This choice of materialization is restricted by certain requirements.
If it is _not_ possible to find a valid memory allocation for a variable, the compiler must report an error.
The set of possible requirements includes:

| Requirement | Implication for the Variable |
| -- | -- |
| A reference to the variable is created                  | "must be on the stack" **XOR** "must be on the heap" | 
| The variable is part of a datastructure of dynamic size | "must be on the heap" |
| The variable type has the `must_alloc` qualifier        | "must be on the heap" |
| The variable type has the `no_alloc` qualifier          | "must **NOT** be on the heap" |
| The variable is returned from the function              | ("must be on the stack" **AND** "must be in an earlier stack frame") **XOR** "must be on the heap" |

This is a satisfiability problem with six variables, one for each of the six possible materializations.
The compiler must choose a valid option and, ideally, it should choose the least expensive one.
One simple strategy is for the compiler to go through the list of options, from top to bottom, and select the first option which satisfied all constraints on that variable.
After that, it should apply a modern register allocation algorithm to select which variables _actually_ land in CPU registers.
This should yield good runtime performance in most cases.
The following snippet illustrates some of these requirements:
```
x = 42
r = reference x
y = call foo (peek r)
return y
```
In this case, a reference must be taken of variable `x`.
That means that variable `x` must have a memory location whose address can be taken.
An erased, inlined, or register value cannot have its address taken.
Thus `x` must be materialized, so the compiler must choose option #4, #5, or #6.
Since `x` is not the return value, it cannot be #4, which narrows the choice down to option #5 or #6.
The variable `y` is the return value.
If the compiler has a return value register, it could place the value there (option #3).
Otherwise, `y` could be stored in the stack frame of the caller (option #4).
An unnecessary copy should be avoided (see [return value optimization](https://en.wikipedia.org/wiki/Copy_elision#Return_value_optimization)), so it should _not_ be stored in the current stack frame.
Finally, it could also be stored on the heap (option #6).

There are cases when heap-allocation is necessary or beneficial for performance.
If a datastructure has a dynamic size, then it _must_ be allocated on the heap.
A datastructure which has a fixed size, but is very large, could be placed on the call stack.
It may still be beneficial to place it on the heap, however.
A heap allocation could improve the cache locality of other stack data, decrease average memory use of the application, or be necessary for certain hardware accelerators.
[Type qualifiers](#qualifiers) give the programmer the option to force a heap allocation.

### Type Qualifiers for Fine-Grained Control
<a id="qualifiers"></a>

A 'type qualifier' modifies the semantics of a variable, using the type system.
In C/C++ a common example is `int x = 42;` versus `const int x = 42;` where the `const` is a type qualifier.
It changes the integer type to be read-only.
In this IR, everything is read-only, but there are several other useful qualifiers.

|             | Possible values                     | Comments |
| :--         | :--                                 | :-- | 
| Duplication | `{can_copy, no_copy}`               | Is it allowed to copy this variable? |
| Cleanup     | `{must_drop, can_drop}`             | Does this variable have a `drop` function, a destructor, which must be run when the variable is destroyed? |
| Allocation  | `{must_alloc, can_alloc, no_alloc}` | Is the compiler allowed to, or perhaps even forced to, allocate this variable on the heap? |
| Scope       | `{can_escape, no_escape}`           | Is the return value of the function allowed to contain this variable, or something which depends on this variable? Useful for references which are passed into a function as arguments. |

A variable with a `no_X` type can never be converted to a `can_X` or `must_X` type.

Except for the return value, any variable with a `must_drop` qualifier must NOT be Available when reaching a function `return`.
A [linear type](https://en.wikipedia.org/wiki/Substructural_type_system#Linear_type_systems) is just a type which has the `no_copy` and `must_drop` qualifiers.
An [affine type](https://en.wikipedia.org/wiki/Substructural_type_system#Affine_type_systems) has just the `no_copy` qualifier.

> **Open Questions**: what exactly are the semantics and enforcement of the `no_copy` qualifier? Intuitively, allowing only a `move` and forbidding a `peek` seems like the desired behavior for a `no_copy` variable. Should it be possible to `load` from or `borrow` a `no_copy` variable? How can the type-checker enforce the `no_copy` property?

The `{must_alloc, can_alloc, no_alloc}` qualifiers give the programmer control over heap allocations.
The compiler is free to choose how to [materialize a variable](#materialization).
It can chooses whether a variable is erased, inlined, becomes a register, a stack slot, or heap-allocated storage.

The `can_escape` and `no_escape` type-qualifiers on function parameters are similar to lifetime annotations in Rust.
The difference is that there is only one lifetime, and a parameter can either be part of it, or not.
When returning an aggregate type, such as a tuple, every part of that aggregate has the same lifetime requirement.
Function parameters which are `no_escape` cannot be part of that return value, but are also not included in the lifetime requirement of the return value.
If the `no_escape` qualifier is applied to a reference or an aggregate, the qualifier 'poisons' all of its constituent reference types.
This means a `no_escape<reference<reference<int>>>` is the same thing as a `no_escape<reference<no_escape<reference<int>>>>`.
A value whose type contains `no_escape` at any level cannot be returned.

> **Open Questions**: is the possibility to mark a parameter as `no_escape` a sufficient level of control over the lifetime contract of a function? Is it better in practice, to use Rust-style lifetime annotations? Perhaps a better trade-off is if the IR supports lifetime annotations, and the surface language sets all reference-type function parameters to be excluded from the return value, unless they have an lifetime annotation, which allows them to escape the function.

> **Open Questions**: Does it make sense to introduce a type lattice or type hierarchy for the qualifiers? This may enable a `must_alloc float` to be passed into a function expecting a `can_alloc float`, which would be helpful.

### Lifetime Annotations and 'No Escape'
<a id="lifetime"></a>

A function can take multiple references as arguments.
A function could also take an argument which is an aggregate type containing several references.
Functions which take multiple references, and return one of those references complicate the reasoning about lifetimes.
The following example is valid in Go, but presents a problem for this IR:

```go
package main

func reference_compare(left *int, right *int) *int {
    var z *int
    if (*left < *right) {
        z = left
    } else {
        z = right
    }
    return z
}

func parent(a *int) *int {
    bob := 2
    b := &bob
    y := reference_compare(a, b) // ok
    return y // unsafe in the IR, result could be 'a' or 'b'
    // the return will drop 'bob', so 'b' becomes dangling
}

func main() {
    alice := 1
    a := &alice
    x := parent(a)
    _ = *x
}
```
In Go this is fine, because escape analysis will promote `bob` to be a heap-allocated variable.
The IR won't promote a variable to the heap though.
So how can static analysis detect that `return y` is unsafe?
One possibility is to introduce lifetime annotations.
This is the reason why Rust has lifetime annotations.
Another possibility is to estimate the lifetime conservatively.

Without looking at the implementation of `reference_compare`, only the function signature, the following can be deduced:
- it takes two references 
- it returns a reference
- static analysis of `reference_compare` will ensure that the return value is valid, provided the arguments are valid
- the only way the result of `reference_compare` can be a valid reference, is if the returned reference depends on either `a` or `b`

A conservative approximation is that the returned reference, i.e. `parent_result` depends on _both_ `a` _and_ `b`.
This means that the points-to set of `y` is the _union_ of the points-to set of `a` and the points-to set of `b`.
The return of `y` will check that all variables in the points-to set of `y` are Available, and this will fail because `bob` will be dropped during the `return y`.
The static analysis can thus detect the unsafe return.

The rule which makes this possible is:
For a function which returns a reference, that returned reference has a points-to set which is the _union_ of the points-to sets all function arguments.
This forces the programmer to keep all of the involved variables Available, or design the function in another way.

For functions which take multiple references as arguments the union of the points-to sets may become large.
This can create overly conservative lifetime requirements.
One way to mitigate this, is to mark certain function parameters as `can_escape` and others as `no_escape`.
Parameters which are `no_escape` cannot be part of the return value, and are not part of the union of points-to sets.
Such a type qualifier is simpler than mandating full lifetime annotations on all arguments, but it is also less precise.
This is the main limitation of an approach which does not use lifetime annotations.
For more details, see the section on [type qualifiers](#qualifiers).

### Pointer Aliasing
<a id="aliasing"></a>

A common problem in static analysis is pointer aliasing: can pointer `p` and pointer `q` point at the same thing?
In general, this is an undecidable problem; it is related to the halting problem.
The following snippet of Go-code illustrates why pointer aliasing can be a problem:

```go
func initialize_and_add(left *int, right *int) int {
    *left := 0
    *right := 1
    sum := *left + *right
    return sum
}
```
At first glance, it is easy to conclude that the result of this function is always `1`.
However, if `left` and `right` point at the same memory cell, the result is `2`.
Such information is required for certain analyses and performance optimizations (such as constant folding).
Since references in this IR are read-only, the function must be expressed in a different way: explicitly return `left`, `right`, and the `sum`.
This forces writing the function in a way which is immune to the pointer-aliasing problem.
That is both a strength and a weakness of this IR.

```go
func initialize_and_add() (int, int, int) {
    l := 0
    r := 1
    sum := l + r
    return l, r, sum
}
```

Since references are read-only, pointer-aliasing is much less of a problem for borrow-checking as well.
A reference cannot be used to `move` or `drop` the underlying variable.
That implies if a reference is valid when passed _into_ a function, it will _stay_ valid for the duration of that function.
Inside the following function, the points-to set of `ref` is Available:
```go
func positive_deref(int* ref) int {
    x := *ref
    result := max(1, x)
    return result
}
```
The points-to set of `ref` could be modelled as an 'anonymous variable', of the corresponding type, which is treated as always Available.
Outside of the function, once the result has been returnd, the points-to set of the [return value](#return) is the union of the points-to sets of all of the function's arguments.

> _**Open Questions**: What if an aggregate type or nested pointers are passed into the function, and those are destructured? How can/must the points-to sets of the components be modelled then?_

In this IR, a reference points to a variable and not its memory address. 
This means that a reference becomes invalid when the variable is moved.
This means we cannot move a variable, and a reference to that same variable, into a function call.
We can only move one or the other into the function.
This ensures that inside the function, we do not need information about what the reference is pointing at.
This is one of several important enablers for analyzing each function individually, without having to resort to program-wide analysis.

### A Domain-Specific Language for Availability Analysis
<a id="dsl"></a>

The availability analysis for a function can be divided into three major parts:
1. extract state transitions for each variable in each block
2. analyze variable states over the blocks, with a control flow analysis
3. analyze the lines of code inside each block with a line-by-line analysis

A very simple domain-specific language (DSL) can be used to make steps 1 and 3 easier.
This DSL models what happens to variables inside a block of IR code:

```abnf
block = *line
line  = ("define" / "use" / "drop") variableId
```

Code inside an IR block can be translated into this DSL and then analyzed.
Translation maps one line of IR code to [0, n] lines of DSL code.
The following snippet of IR code:

```
x = 1
y = 2
z = x + y
return z
```

can be translated line-by-line to:

```
define x
define y
use x, use y, define z
drop z
```

Note that `z = x + y` in line 3 was translated three lines of DSL code.

If the state of each variable is known at the beginning of a basic block of code, then this DSL can be used to analyze a block of code for errors.
The analysis can track the state of each variable as a state machine (see the [life-cycle diagram](#lifecycle-diagram)).
In the following example, an error is encountered in line 3, when `use x` is performed, since `x` is already Dropped.

|Line| IR                 |  | Translation to DSL  |
| -- | --                 |--| --                  |
|  1 | `x = 42  `         |  | `define x`          |
|  2 | `drop x  `         |  | `drop x`            |
|  3 | `y = x   `         |  | `use x`, `define y` |
|  4 | `return y`         |  | `drop y`            |

This **translation to the define-use-drop DSL can be performed on references as well**.
The availability analysis enforces that a variable is available whenever it is used.
This means the invariant "this variable must be available here" can be expressed as "use this variable here".
For a _reference_ to be valid, it must be Available, and each variable in its points-to set must also be Available.
Thus, given a reference `r` and the points-to set of `r`, the expression: 
- `dereference r`

can be translated to:
- `use r`
- for each variable `v` in the transitive points-to set of `r`: `use v`

The following code block can thus be translated to the DSL as follows:

|Line| IR                    |  | Translation to DSL           |
| -- | --                    |--|--                            |
| 1  | `x = 42`              |  |`define x`                    |
| 2  | `r = reference x`     |  |`use x`, `define r`           |
| 3  | `y = move x`          |  |`use x`, `drop x`, `define y` |
| 4  | `z = dereference r`   |  |`use r`, `use x`, `define z`  |
| 5  | `return z`            |  |`drop z`                      |

The points-to set of `r` is `x`.
Line 4, `z = dereference r`, is translated to `use r` and `use x` followed by the `define z`.
The `use x` causes an error since `x` is already Dropped.

---
**Copyright (c) 2026 Marco Nikander**
