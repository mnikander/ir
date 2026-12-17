import { describe, it } from "@std/testing/bdd";
import { expect } from "@std/expect";
import * as MIR from "../../src/middle/middle_grammar.ts";
import { print } from "../../src/middle/print.ai.ts";
import { lower } from "../../src/middle_to_low/lower.ai.ts";
import { evaluate } from "../../src/low/machine.ts";
import { analyze } from "../../src/analysis/analyze.ts";
import { is_failure, is_ok, Result } from "../../src/availability/result.ts";

describe("MIR: pointers", () => {
  it("must create and load a pointer", () => {
    const text: string = `
(program
  (function
    (parameters)
    (locals Int (Borrowed Int) Int)
    (result Int)
    (block
      (bindings)
      (instructions
        (let %0 (identity (literal 11)))
        (let %1 (identity (borrow %0)))
        (let %2 (load (copy %1)))
        (return %2)))))
`;
    const input: MIR.Program = [
      "program",
      [
        "function",
        ["parameters"],
        ["locals", ["Int"], ["Borrowed", ["Int"]], ["Int"]],
        ["result", ["Int"]],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["let", "%0", ["identity", ["literal", 11]]],
            ["let", "%1", ["identity", ["borrow", "%0"]]],
            ["let", "%2", ["load", ["copy", "%1"]]],
            ["return", "%2"],
          ],
        ],
      ],
    ];
    expect(input).toBeDefined();
    expect(print(input)).toEqual(text);
    const analysis: Result<undefined> = analyze(input[1]);
    expect(is_ok(analysis)).toBe(true);
    expect(evaluate(lower(input))).toBe(11);
  });

  it("must borrow the correct variable when there are several", () => {
    // The values differ, the borrows are in reverse order, and subtraction is
    // not commutative. So borrowing the wrong variable changes the result.
    const text: string = `
(program
  (function
    (parameters)
    (locals Int Int (Borrowed Int) (Borrowed Int) Int Int Int)
    (result Int)
    (block
      (bindings)
      (instructions
        (let %0 (identity (literal 11)))
        (let %1 (identity (literal 13)))
        (let %2 (identity (borrow %1)))
        (let %3 (identity (borrow %0)))
        (let %4 (load (copy %2)))
        (let %5 (load (copy %3)))
        (let %6 (subtract (copy %4) (copy %5)))
        (return %6)))))
`;
    const input: MIR.Program = [
      "program",
      [
        "function",
        ["parameters"],
        [
          "locals",
          ["Int"],
          ["Int"],
          ["Borrowed", ["Int"]],
          ["Borrowed", ["Int"]],
          ["Int"],
          ["Int"],
          ["Int"],
        ],
        ["result", ["Int"]],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["let", "%0", ["identity", ["literal", 11]]],
            ["let", "%1", ["identity", ["literal", 13]]],
            ["let", "%2", ["identity", ["borrow", "%1"]]],
            ["let", "%3", ["identity", ["borrow", "%0"]]],
            ["let", "%4", ["load", ["copy", "%2"]]],
            ["let", "%5", ["load", ["copy", "%3"]]],
            ["let", "%6", ["subtract", ["copy", "%4"], ["copy", "%5"]]],
            ["return", "%6"],
          ],
        ],
      ],
    ];
    expect(input).toBeDefined();
    expect(print(input)).toEqual(text);
    const analysis: Result<undefined> = analyze(input[1]);
    expect(is_ok(analysis)).toBe(true);
    expect(evaluate(lower(input))).toBe(2);
  });

  it("must load directly from a borrow", () => {
    const text: string = `
(program
  (function
    (parameters)
    (locals Int Int)
    (result Int)
    (block
      (bindings)
      (instructions
        (let %0 (identity (literal 11)))
        (let %1 (load (borrow %0)))
        (return %1)))))
`;
    const input: MIR.Program = [
      "program",
      [
        "function",
        ["parameters"],
        ["locals", ["Int"], ["Int"]],
        ["result", ["Int"]],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["let", "%0", ["identity", ["literal", 11]]],
            ["let", "%1", ["load", ["borrow", "%0"]]],
            ["return", "%1"],
          ],
        ],
      ],
    ];
    expect(input).toBeDefined();
    expect(print(input)).toEqual(text);
    const analysis: Result<undefined> = analyze(input[1]);
    expect(is_ok(analysis)).toBe(true);
    expect(evaluate(lower(input))).toBe(11);
  });

  it("must report an error when loading from an integer", () => {
    const text: string = `
(program
  (function
    (parameters)
    (locals Int Int)
    (result Int)
    (block
      (bindings)
      (instructions
        (let %0 (identity (literal 1)))
        (let %1 (load (copy %0)))
        (return %1)))))
`;
    const input: MIR.Program = [
      "program",
      [
        "function",
        ["parameters"],
        ["locals", ["Int"], ["Int"]],
        ["result", ["Int"]],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["let", "%0", ["identity", ["literal", 1]]],
            ["let", "%1", ["load", ["copy", "%0"]]],
            ["return", "%1"],
          ],
        ],
      ],
    ];
    expect(input).toBeDefined();
    expect(print(input)).toEqual(text);
    // TODO: a type-checker should catch this error:
    // const analysis: Result<undefined> = analyze(input[1]);
    // expect(is_failure(analysis)).toBe(true);
    const lowered = lower(input); // lowering must not reject this program
    expect(() => evaluate(lowered)).toThrow(/Expected a Pointer/); // runtime must flag this as an error
  });

  it("must report an error when loading from a literal", () => {
    const text: string = `
(program
  (function
    (parameters)
    (locals Int)
    (result Int)
    (block
      (bindings)
      (instructions
        (let %0 (load (literal 1)))
        (return %0)))))
`;
    const input: MIR.Program = [
      "program",
      [
        "function",
        ["parameters"],
        ["locals", ["Int"]],
        ["result", ["Int"]],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["let", "%0", ["load", ["literal", 1]]],
            ["return", "%0"],
          ],
        ],
      ],
    ];
    expect(input).toBeDefined();
    expect(print(input)).toEqual(text);
    // TODO: a type-checker should catch this error:
    // const analysis: Result<undefined> = analyze(input[1]);
    // expect(is_failure(analysis)).toBe(true);
    const lowered = lower(input); // lowering must not reject this program
    expect(() => evaluate(lowered)).toThrow(/Expected a Pointer/); // runtime must flag this as an error
  });

  it("must support borrows as block arguments", () => {
    const text: string = `
(program
  (function
    (parameters)
    (locals Int (Borrowed Int) Int)
    (result Int)
    (block
      (bindings)
      (instructions
        (let %0 (identity (literal 11)))
        (goto ^1 (borrow %0))))
    (block
      (bindings %1)
      (instructions
        (let %2 (load (copy %1)))
        (return %2)))))
`;
    const input: MIR.Program = [
      "program",
      [
        "function",
        ["parameters"],
        ["locals", ["Int"], ["Borrowed", ["Int"]], ["Int"]],
        ["result", ["Int"]],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["let", "%0", ["identity", ["literal", 11]]],
            ["goto", "^1", ["borrow", "%0"]],
          ],
        ],
        [
          "block",
          ["bindings", "%1"],
          [
            "instructions",
            ["let", "%2", ["load", ["copy", "%1"]]],
            ["return", "%2"],
          ],
        ],
      ],
    ];
    expect(input).toBeDefined();
    expect(print(input)).toEqual(text);
    const analysis: Result<undefined> = analyze(input[1]);
    expect(is_ok(analysis)).toBe(true);
    expect(evaluate(lower(input))).toBe(11);
  });

  it("must detect a dangling pointer which was passed as a block argument", () => {
    const text: string = `
(program
  (function
    (parameters)
    (locals Int (Borrowed Int) Int)
    (result Int)
    (block
      (bindings)
      (instructions
        (let %0 (identity (literal 11)))
        (goto ^1 (borrow %0))))
    (block
      (bindings %1)
      (instructions
        (drop %0)
        (let %2 (load (copy %1)))
        (return %2)))))
`;
    const input: MIR.Program = [
      "program",
      [
        "function",
        ["parameters"],
        ["locals", ["Int"], ["Borrowed", ["Int"]], ["Int"]],
        ["result", ["Int"]],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["let", "%0", ["identity", ["literal", 11]]],
            ["goto", "^1", ["borrow", "%0"]],
          ],
        ],
        [
          "block",
          ["bindings", "%1"],
          [
            "instructions",
            ["drop", "%0"],
            ["let", "%2", ["load", ["copy", "%1"]]],
            ["return", "%2"],
          ],
        ],
      ],
    ];
    expect(input).toBeDefined();
    expect(print(input)).toEqual(text);
    const analysis: Result<undefined> = analyze(input[1]);
    expect(is_failure(analysis)).toBe(true);
    expect(() => evaluate(lower(input))).toThrow(); // runtime must flag this as an error
  });

  it.skip("must accept define-and-drop of a borrow in only one branch", () => {
    // KNOWN ISSUE / TODO
    // This unit test is specifically intended for static analysis. It is an
    // example of a valid program which a borrow-checker might detect as a
    // false positive. The state of %2, which is a borrow, is 'Undefined' in one
    // branch and 'Destroyed' in another. In both cases there is no cleanup
    // obligation left over. If the state is treated as 'Ambiguous' in the final
    // block where the return tries to clean it up, this may result in a 'Use'
    // of %1, which was dropped in both branches, and would trigger an error.
    // The desired behavior is that the static analysis allows this example to
    // pass.
    const text: string = `
(program
  (function
    (parameters)
    (locals Int Int (Borrowed Int))
    (result Int)
    (block
      (bindings)
      (instructions
        (let %0 (identity (literal 1)))
        (let %1 (identity (literal 42)))
        (branch (copy %0) ^1 ^2)))
    (block
      (bindings)
      (instructions
        (drop %1)
        (goto ^3)))
    (block
      (bindings)
      (instructions
        (let %2 (identity (borrow %1)))
        (drop %2)
        (drop %1)
        (goto ^3)))
    (block
      (bindings)
      (instructions
        (return %0)))))
`;

    const input: MIR.Program = [
      "program",
      [
        "function",
        ["parameters"],
        ["locals", ["Int"], ["Int"], ["Borrowed", ["Int"]]],
        ["result", ["Int"]],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["let", "%0", ["identity", ["literal", 1]]],
            ["let", "%1", ["identity", ["literal", 42]]],
            [
              "branch",
              ["copy", "%0"],
              "^1",
              "^2",
            ],
          ],
        ],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["drop", "%1"],
            ["goto", "^3"],
          ],
        ],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["let", "%2", ["identity", ["borrow", "%1"]]],
            ["drop", "%2"],
            ["drop", "%1"],
            ["goto", "^3"],
          ],
        ],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["return", "%0"],
          ],
        ],
      ],
    ];

    expect(input).toBeDefined();
    expect(print(input)).toEqual(text);
    const analysis: Result<undefined> = analyze(input[1]);
    expect(is_ok(analysis)).toBe(true);
    expect(evaluate(lower(input))).toBe(1);
  });
});

describe("MIR: use-after-free", () => {
  it("must detect a use-after-free in a return", () => {
    const text: string = `
(program
  (function
    (parameters)
    (locals Int)
    (result Int)
    (block
      (bindings)
      (instructions
        (let %0 (identity (literal 0)))
        (drop %0)
        (return %0)))))
`;
    const input: MIR.Program = [
      "program",
      [
        "function",
        ["parameters"],
        ["locals", ["Int"]],
        ["result", ["Int"]],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["let", "%0", ["identity", ["literal", 0]]],
            ["drop", "%0"],
            ["return", "%0"],
          ],
        ],
      ],
    ];

    expect(input).toBeDefined();
    expect(print(input)).toEqual(text);
    const analysis: Result<undefined> = analyze(input[1]);
    expect(is_failure(analysis)).toBe(true);
    expect(() => evaluate(lower(input))).toThrow(); // runtime must flag this as an error
  });

  it("must detect a use-after-free in an arithmetic expression", () => {
    const text: string = `
(program
  (function
    (parameters)
    (locals Int Int)
    (result Int)
    (block
      (bindings)
      (instructions
        (let %0 (identity (literal 0)))
        (drop %0)
        (let %1 (negate (copy %0)))
        (return %1)))))
`;
    const input: MIR.Program = [
      "program",
      [
        "function",
        ["parameters"],
        ["locals", ["Int"], ["Int"]],
        ["result", ["Int"]],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["let", "%0", ["identity", ["literal", 0]]],
            ["drop", "%0"],
            ["let", "%1", ["negate", ["copy", "%0"]]],
            ["return", "%1"],
          ],
        ],
      ],
    ];

    expect(input).toBeDefined();
    expect(print(input)).toEqual(text);
    const analysis: Result<undefined> = analyze(input[1]);
    expect(is_failure(analysis)).toBe(true);
    expect(() => evaluate(lower(input))).toThrow(); // runtime must flag this as an error
  });

  it("must detect a double-free", () => {
    const text: string = `
(program
  (function
    (parameters)
    (locals Int Int)
    (result Int)
    (block
      (bindings)
      (instructions
        (let %0 (identity (literal 11)))
        (drop %0)
        (drop %0)
        (let %1 (identity (literal 11)))
        (return %1)))))
`;
    const input: MIR.Program = [
      "program",
      [
        "function",
        ["parameters"],
        ["locals", ["Int"], ["Int"]],
        ["result", ["Int"]],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["let", "%0", ["identity", ["literal", 11]]],
            ["drop", "%0"],
            ["drop", "%0"],
            ["let", "%1", ["identity", ["literal", 11]]],
            ["return", "%1"],
          ],
        ],
      ],
    ];

    expect(input).toBeDefined();
    expect(print(input)).toEqual(text);
    const analysis: Result<undefined> = analyze(input[1]);
    expect(is_failure(analysis)).toBe(true);
    expect(() => evaluate(lower(input))).toThrow(); // runtime must flag this as an error
  });

  it("must detect a use-after-move", () => {
    const text: string = `
(program
  (function
    (parameters)
    (locals Int Int)
    (result Int)
    (block
      (bindings)
      (instructions
        (let %0 (identity (literal 11)))
        (let %1 (identity (move %0)))
        (return %0)))))
`;
    const input: MIR.Program = [
      "program",
      [
        "function",
        ["parameters"],
        ["locals", ["Int"], ["Int"]],
        ["result", ["Int"]],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["let", "%0", ["identity", ["literal", 11]]],
            ["let", "%1", ["identity", ["move", "%0"]]],
            ["return", "%0"],
          ],
        ],
      ],
    ];
    expect(input).toBeDefined();
    expect(print(input)).toEqual(text);
    const analysis: Result<undefined> = analyze(input[1]);
    expect(is_failure(analysis)).toBe(true);
    expect(() => evaluate(lower(input))).toThrow(); // runtime must flag this as an error
  });

  it("must detect a dangling pointer when the source register is dropped", () => {
    const text: string = `
(program
  (function
    (parameters)
    (locals Int (Borrowed Int) Int)
    (result Int)
    (block
      (bindings)
      (instructions
        (let %0 (identity (literal 11)))
        (let %1 (identity (borrow %0)))
        (drop %0)
        (let %2 (load (copy %1)))
        (return %2)))))
`;
    const input: MIR.Program = [
      "program",
      [
        "function",
        ["parameters"],
        ["locals", ["Int"], ["Borrowed", ["Int"]], ["Int"]],
        ["result", ["Int"]],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["let", "%0", ["identity", ["literal", 11]]],
            ["let", "%1", ["identity", ["borrow", "%0"]]],
            ["drop", "%0"],
            ["let", "%2", ["load", ["copy", "%1"]]],
            ["return", "%2"],
          ],
        ],
      ],
    ];
    expect(input).toBeDefined();
    expect(print(input)).toEqual(text);
    const analysis: Result<undefined> = analyze(input[1]);
    expect(is_failure(analysis)).toBe(true);
    expect(() => evaluate(lower(input))).toThrow(); // runtime must flag this as an error
  });

  it("must detect a dangling pointer when the source register is moved", () => {
    const text: string = `
(program
  (function
    (parameters)
    (locals Int (Borrowed Int) Int Int)
    (result Int)
    (block
      (bindings)
      (instructions
        (let %0 (identity (literal 11)))
        (let %1 (identity (borrow %0)))
        (let %2 (identity (move %0)))
        (let %3 (load (copy %1)))
        (return %3)))))
`;
    const input: MIR.Program = [
      "program",
      [
        "function",
        ["parameters"],
        ["locals", ["Int"], ["Borrowed", ["Int"]], ["Int"], ["Int"]],
        ["result", ["Int"]],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["let", "%0", ["identity", ["literal", 11]]],
            ["let", "%1", ["identity", ["borrow", "%0"]]],
            ["let", "%2", ["identity", ["move", "%0"]]],
            ["let", "%3", ["load", ["copy", "%1"]]],
            ["return", "%3"],
          ],
        ],
      ],
    ];
    expect(input).toBeDefined();
    expect(print(input)).toEqual(text);
    const analysis: Result<undefined> = analyze(input[1]);
    expect(is_failure(analysis)).toBe(true);
    expect(() => evaluate(lower(input))).toThrow(); // runtime must flag this as an error
  });
});

describe("MIR: pointers and functions", () => {
  it("must pass a borrow directly to a function", () => {
    const text: string = `
(program
  (function
    (parameters)
    (locals Int Int Int)
    (result Int)
    (block
      (bindings)
      (instructions
        (let %0 (identity (literal 11)))
        (let %1 (call @1 (borrow %0)))
        (let %2 (add (copy %0) (copy %1)))
        (return %2))))
  (function
    (parameters (Borrowed Int))
    (locals Int)
    (result Int)
    (block
      (bindings %0)
      (instructions
        (let %1 (load (copy %0)))
        (return %1)))))
`;
    const input: MIR.Program = [
      "program",
      [
        "function",
        ["parameters"],
        ["locals", ["Int"], ["Int"], ["Int"]],
        ["result", ["Int"]],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["let", "%0", ["identity", ["literal", 11]]],
            ["let", "%1", ["call", "@1", ["borrow", "%0"]]],
            ["let", "%2", ["add", ["copy", "%0"], ["copy", "%1"]]],
            ["return", "%2"],
          ],
        ],
      ],
      [
        "function",
        ["parameters", ["Borrowed", ["Int"]]],
        ["locals", ["Int"]],
        ["result", ["Int"]],
        [
          "block",
          ["bindings", "%0"],
          [
            "instructions",
            ["let", "%1", ["load", ["copy", "%0"]]],
            ["return", "%1"],
          ],
        ],
      ],
    ];
    expect(input).toBeDefined();
    expect(print(input)).toEqual(text);
    const analysis_0: Result<undefined> = analyze(input[1]);
    expect(is_ok(analysis_0)).toBe(true);
    const analysis_1: Result<undefined> = analyze(input[2]);
    expect(is_ok(analysis_1)).toBe(true);
    expect(evaluate(lower(input))).toBe(22);
  });

  // KNOWN ISSUE / TODO:
  // Nested references must be checked for validity at all levels of nesting,
  // not just one level, to avoid passing dangling references.
  it.skip("must report invalid nested references passed to a function", () => {
    const text: string = `
(program
  (function
    (parameters)
    (locals Int (Borrowed Int) (Borrowed (Borrowed Int)) Int)
    (result Int)
    (block
      (bindings)
      (instructions
        (let %0 (identity (literal 11)))
        (let %1 (identity (borrow %0)))
        (let %2 (identity (borrow %1)))
        (drop %0)
        (let %3 (call @1 (copy %2)))
        (return %3))))
  (function
    (parameters (Borrowed (Borrowed Int)))
    (locals (Borrowed Int) Int)
    (result Int)
    (block
      (bindings %0)
      (instructions
        (let %1 (load (copy %0)))
        (let %2 (load (copy %1)))
        (return %2)))))
`;
    const input: MIR.Program = [
      "program",
      [
        "function",
        ["parameters"],
        [
          "locals",
          ["Int"],
          ["Borrowed", ["Int"]],
          ["Borrowed", ["Borrowed", ["Int"]]],
          ["Int"],
        ],
        ["result", ["Int"]],
        [
          "block",
          ["bindings"],
          [
            "instructions",
            ["let", "%0", ["identity", ["literal", 11]]],
            ["let", "%1", ["identity", ["borrow", "%0"]]],
            ["let", "%2", ["identity", ["borrow", "%1"]]],
            ["drop", "%0"],
            ["let", "%3", ["call", "@1", ["copy", "%2"]]],
            ["return", "%3"],
          ],
        ],
      ],
      [
        "function",
        ["parameters", ["Borrowed", ["Borrowed", ["Int"]]]],
        ["locals", ["Borrowed", ["Int"]], ["Int"]],
        ["result", ["Int"]],
        [
          "block",
          ["bindings", "%0"],
          [
            "instructions",
            ["let", "%1", ["load", ["copy", "%0"]]],
            ["let", "%2", ["load", ["copy", "%1"]]],
            ["return", "%2"],
          ],
        ],
      ],
    ];
    expect(input).toBeDefined();
    expect(print(input)).toEqual(text);
    const analysis_0: Result<undefined> = analyze(input[1]);
    expect(is_ok(analysis_0)).toBe(false);
    const analysis_1: Result<undefined> = analyze(input[2]);
    expect(is_ok(analysis_1)).toBe(true);
    expect(evaluate(lower(input))).toBe(11);
  });
});
