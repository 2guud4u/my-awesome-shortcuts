/**
 * Pure position math — no `vscode` import, so it is unit-testable with plain Node.
 * Lines and characters are zero-based, matching the VS Code API.
 */

export interface Pos {
  readonly line: number;
  readonly character: number;
}

export interface Span {
  readonly start: Pos;
  readonly end: Pos;
}

/** A single text replacement, expressed against the document *before* it is applied. */
export interface TextEdit {
  readonly start: Pos;
  readonly end: Pos;
  readonly text: string;
}

export const comparePos = (a: Pos, b: Pos): number =>
  a.line - b.line || a.character - b.character;

/** Where the inserted text ends once the edit has been applied. */
function insertedEnd(edit: TextEdit): Pos {
  const lines = edit.text.split("\n");
  const lastLength = lines[lines.length - 1].length;
  return lines.length === 1
    ? { line: edit.start.line, character: edit.start.character + lastLength }
    : { line: edit.start.line + lines.length - 1, character: lastLength };
}

/**
 * Moves `pos` through `edit`.
 *
 * `gravity` decides what happens at the edges:
 * - "start": text inserted exactly at the position pushes it forward
 *   (so pressing Enter above a markup moves the markup down).
 * - "end": text inserted exactly at the position does not move it
 *   (so typing right after a markup does not grow it).
 *
 * Returns the *same object* when nothing moved, so callers can cheaply detect no-ops.
 */
export function transformPos(pos: Pos, edit: TextEdit, gravity: "start" | "end"): Pos {
  const vsStart = comparePos(pos, edit.start);
  if (vsStart < 0 || (vsStart === 0 && gravity === "end")) {
    return pos;
  }

  const newEnd = insertedEnd(edit);
  if (comparePos(pos, edit.end) < 0) {
    // The position was inside the replaced text: snap it to the nearest surviving edge.
    return gravity === "start" ? newEnd : edit.start;
  }

  if (pos.line === edit.end.line) {
    return { line: newEnd.line, character: newEnd.character + pos.character - edit.end.character };
  }
  return { line: pos.line + newEnd.line - edit.end.line, character: pos.character };
}

/** Moves a span through an edit. Returns `undefined` if the edit wiped the span out entirely. */
export function transformSpan(span: Span, edit: TextEdit): Span | undefined {
  const start = transformPos(span.start, edit, "start");
  const end = transformPos(span.end, edit, "end");
  if (comparePos(start, end) >= 0) {
    return undefined;
  }
  return start === span.start && end === span.end ? span : { start, end };
}

export const spanContains = (span: Span, pos: Pos): boolean =>
  comparePos(span.start, pos) <= 0 && comparePos(pos, span.end) <= 0;
