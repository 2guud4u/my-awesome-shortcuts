/** The tags you can put on a piece of markup. Pure data — no `vscode` import. */

export interface MarkupKind {
  readonly id: string;
  readonly label: string;
  /** Codicon id (https://microsoft.github.io/vscode-codicons/) used in the tree and pickers. */
  readonly codicon: string;
  readonly description: string;
  /** Translucent highlight behind the code. */
  readonly background: string;
  /** Solid colour for the border and the overview ruler. */
  readonly accent: string;
}

export const KINDS: readonly MarkupKind[] = [
  {
    id: "bug",
    label: "Bug",
    codicon: "bug",
    description: "Something here is broken",
    background: "rgba(255, 82, 82, 0.18)",
    accent: "#ff5252",
  },
  {
    id: "refactor",
    label: "Refactor",
    codicon: "wrench",
    description: "Works, but should be cleaner",
    background: "rgba(64, 156, 255, 0.18)",
    accent: "#409cff",
  },
  {
    id: "question",
    label: "Question",
    codicon: "question",
    description: "Explain this to me",
    background: "rgba(255, 193, 7, 0.20)",
    accent: "#ffc107",
  },
  {
    id: "note",
    label: "Note",
    codicon: "note",
    description: "Context or instructions",
    background: "rgba(76, 175, 80, 0.18)",
    accent: "#4caf50",
  },
];

const FALLBACK_KIND = KINDS[KINDS.length - 1];

export const kindById = (id: string): MarkupKind =>
  KINDS.find((kind) => kind.id === id) ?? FALLBACK_KIND;
