"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { formatReference } = require("../src/reference");

for (const [name, start, end, expected] of [
  ["cursor includes line number", [4, 2], [4, 2], "/code/cart.js:5 "],
  ["single line", [9, 0], [9, 7], "/code/cart.js:10 "],
  ["multiple lines", [9, 2], [14, 3], "/code/cart.js:10-15 "],
  ["exclusive final line", [9, 0], [14, 0], "/code/cart.js:10-14 "],
  ["one full line", [0, 0], [1, 0], "/code/cart.js:1 "],
]) {
  test(name, () => {
    const position = ([line, character]) => ({ line, character });
    assert.equal(formatReference("/code/cart.js", {
      start: position(start), end: position(end),
    }), expected);
  });
}

test("preserves spaces and Windows paths", () => {
  assert.equal(formatReference("C:\\My Project\\cart.js", {
    start: { line: 0, character: 0 }, end: { line: 0, character: 0 },
  }), "C:\\My Project\\cart.js:1 ");
});
