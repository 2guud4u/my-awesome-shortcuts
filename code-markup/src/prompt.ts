/** Turns markup into an LLM-friendly markdown prompt. Pure — no `vscode` import. */
import { kindById } from "./kinds";

export interface PromptItem {
  readonly path: string;
  readonly languageId: string;
  /** One-based, inclusive. */
  readonly startLine: number;
  /** One-based, inclusive. */
  readonly endLine: number;
  readonly kindId: string;
  readonly note: string;
  readonly code: string;
}

export const DEFAULT_INSTRUCTION = "Please go through my markup below and address each item.";

/** A code fence guaranteed to be longer than any backtick run inside the code. */
export function fenceFor(code: string): string {
  const longestRun = Math.max(2, ...(code.match(/`+/g) ?? []).map((run) => run.length));
  return "`".repeat(longestRun + 1);
}

const lineLabel = ({ startLine, endLine }: PromptItem): string =>
  startLine === endLine ? `L${startLine}` : `L${startLine}-L${endLine}`;

function renderItem(item: PromptItem, index: number): string {
  const kind = kindById(item.kindId);
  const fence = fenceFor(item.code);
  const note = item.note.trim();
  return [
    `### ${index + 1}. [${kind.label}] \`${item.path}:${lineLabel(item)}\``,
    ...(note ? [`**Note:** ${note}`] : []),
    `${fence}${item.languageId}`,
    item.code,
    fence,
  ].join("\n");
}

const byLocation = (a: PromptItem, b: PromptItem): number =>
  a.path.localeCompare(b.path) || a.startLine - b.startLine;

export function buildPrompt(items: readonly PromptItem[], instruction = ""): string {
  const count = items.length;
  return [
    instruction.trim() || DEFAULT_INSTRUCTION,
    `I've marked up ${count} spot${count === 1 ? "" : "s"} in my code:`,
    ...[...items].sort(byLocation).map(renderItem),
  ].join("\n\n");
}
