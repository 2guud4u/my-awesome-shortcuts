# Code Markup -> LLM

Highlight and annotate code right in the editor, then send all of it straight into your LLM prompt.

## How to use

1. **Select code**, then press `Cmd+M` (or right-click > *Mark Up Selection*).
   It only takes over Cmd+M while text is selected in the editor; otherwise Cmd+M still minimizes.
   Multi-cursor works too: every non-empty selection gets the same note.
2. Pick a tag (**Bug**, **Refactor**, **Question**, **Note**) and type your note.
   The code is highlighted and your note shows inline at the end of the line.
3. Repeat across as many files as you like. Everything is listed in **Explorer > Code Markup**.
   **To edit** a markup's tag or note: hover the highlight and click **Edit**, click the pencil in the
   Code Markup view, or put the cursor on it and run *Edit Markup* (right-click or Command Palette).
4. Press `Cmd+Shift+M` (or use the send icon in the view) to **send**. It only takes over
   Cmd+Shift+M while you have markup; otherwise it still toggles the Problems panel.
   **Where it goes depends on where your focus is:** press it in a **terminal** and it pastes
   straight there; press it in the **chat panel** and it goes into chat. No menu either way.
   From the editor (or the send icon) it uses `codeMarkup.target`. You can add an
   overall instruction, then pick where it goes:
   - **Chat panel**: fills in the VS Code chat input (e.g. Copilot Chat) *without* submitting it, so you can edit first.
   - **Active terminal**: pastes into whatever is running there (Code Puppy, Claude Code, aider...)
     using bracketed paste, so multi-line prompts don't auto-submit. Your clipboard is restored afterwards.
   - **Clipboard**: copies it so you can paste it anywhere.

**Once sent, the markup is erased** so you start fresh for the next question. (Cancelling the
instruction box keeps it.) Until then, markup follows your edits (typing, inserting or deleting
lines), is removed if you delete the code it was on, and is saved per workspace.

## Prompt format

````markdown
Please go through my markup below and address each item.

I've marked up 2 spots in my code:

### 1. [Bug] `src/cart.ts:L42-L45`
**Note:** total is off by one when the cart is empty
```typescript
...the current code under the markup...
```
````

The code is read again when you send, so the snippets are never out of date.

## Settings

| Setting | Default | Description |
| --- | --- | --- |
| `codeMarkup.target` | `ask` | `ask`, `chat`, `terminal` or `clipboard` |

## Development

```bash
npm install
npm test          # compiles + runs unit tests for the pure logic
npm run package   # builds code-markup-<version>.vsix
code --install-extension code-markup-*.vsix   # then run "Developer: Reload Window"
```

Press `F5` with this folder open to start an Extension Development Host.

## Setup on a new machine

1. Install VS Code (needs `^1.90.0`):
   ```sh
   brew install --cask visual-studio-code
   ```
2. Install the packaged extension:
   ```sh
   code --install-extension code-markup-0.1.4.vsix
   ```
   Or from the UI: Extensions (Cmd+Shift+X) → **…** → **Install from VSIX…** → pick the `.vsix`.
3. Run **Developer: Reload Window** if VS Code prompts.

Verify: `code --list-extensions --show-versions | grep code-markup` should print
`jia-local.code-markup@0.1.4`.

No Node.js, npm, or network setup needed — the VSIX is self-contained.
