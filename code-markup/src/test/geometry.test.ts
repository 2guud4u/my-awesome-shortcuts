import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { Span, TextEdit, transformPos, transformSpan } from "../geometry";

const pos = (line: number, character: number) => ({ line, character });
const span = (sl: number, sc: number, el: number, ec: number): Span => ({ start: pos(sl, sc), end: pos(el, ec) });
const insert = (line: number, character: number, text: string): TextEdit => ({
  start: pos(line, character),
  end: pos(line, character),
  text,
});
const replace = (sl: number, sc: number, el: number, ec: number, text = ""): TextEdit => ({
  start: pos(sl, sc),
  end: pos(el, ec),
  text,
});

describe("transformPos", () => {
  it("returns the same object for edits after the position", () => {
    const p = pos(1, 1);
    assert.equal(transformPos(p, insert(5, 0, "x"), "start"), p);
  });

  it("shifts lines when newlines are inserted above", () => {
    assert.deepEqual(transformPos(pos(3, 4), insert(1, 0, "a\nb\n"), "start"), pos(5, 4));
  });

  it("shifts characters for same-line inserts before the position", () => {
    assert.deepEqual(transformPos(pos(2, 10), insert(2, 3, "abc"), "start"), pos(2, 13));
  });

  it("start gravity moves with an insert at the exact position, end gravity stays", () => {
    const p = pos(2, 5);
    assert.deepEqual(transformPos(p, insert(2, 5, "xx"), "start"), pos(2, 7));
    assert.equal(transformPos(p, insert(2, 5, "xx"), "end"), p);
  });

  it("joins lines correctly when a newline before the position is deleted", () => {
    // Delete from end of line 1 (char 8) to start of line 2: "abc" on line 2 col 3 -> line 1 col 11.
    assert.deepEqual(transformPos(pos(2, 3), replace(1, 8, 2, 0), "start"), pos(1, 11));
  });
});

describe("transformSpan", () => {
  it("is a no-op (same object) for unrelated edits", () => {
    const s = span(1, 0, 2, 5);
    assert.equal(transformSpan(s, insert(10, 0, "hello\n")), s);
  });

  it("moves the whole span down when Enter is pressed at its start", () => {
    assert.deepEqual(transformSpan(span(1, 0, 2, 5), insert(1, 0, "\n")), span(2, 0, 3, 5));
  });

  it("grows when text is typed inside it", () => {
    assert.deepEqual(transformSpan(span(1, 0, 1, 10), insert(1, 4, "abc")), span(1, 0, 1, 13));
  });

  it("does not grow when text is typed right after it", () => {
    const s = span(1, 0, 1, 10);
    assert.equal(transformSpan(s, insert(1, 10, "abc")), s);
  });

  it("is removed when its code is deleted entirely", () => {
    assert.equal(transformSpan(span(2, 2, 3, 3), replace(1, 0, 5, 0)), undefined);
  });

  it("shrinks when a deletion overlaps its start", () => {
    assert.deepEqual(transformSpan(span(1, 5, 1, 10), replace(1, 0, 1, 7)), span(1, 0, 1, 3));
  });

  it("shrinks when a deletion overlaps its end", () => {
    assert.deepEqual(transformSpan(span(1, 5, 1, 10), replace(1, 8, 1, 12)), span(1, 5, 1, 8));
  });
});
