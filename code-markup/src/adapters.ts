/** Thin converters between our pure geometry types and the VS Code API types. */
import * as vscode from "vscode";
import { Pos, Span, TextEdit } from "./geometry";

export const toPos = (p: vscode.Position): Pos => ({ line: p.line, character: p.character });

export const toSpan = (range: vscode.Range): Span => ({ start: toPos(range.start), end: toPos(range.end) });

export const toRange = ({ start, end }: Span): vscode.Range =>
  new vscode.Range(start.line, start.character, end.line, end.character);

export const toTextEdit = (change: vscode.TextDocumentContentChangeEvent): TextEdit => ({
  start: toPos(change.range.start),
  end: toPos(change.range.end),
  text: change.text,
});
