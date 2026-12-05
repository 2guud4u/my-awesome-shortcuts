# Code Line Reference

Jia's file-and-line shortcut, packaged as a standalone VS Code extension.
No other extensions, accounts, or runtime dependencies required.

## Install (no command line required)

1. Unzip the shared bundle.
2. In VS Code, open **Extensions** (Cmd+Shift+X / Ctrl+Shift+X).
3. Click **…** at the top of that panel → **Install from VSIX…**.
4. Select `code-line-reference-0.1.0.vsix`.
5. Run **Developer: Reload Window** from the Command Palette if prompted.

Or use the terminal:

```sh
code --install-extension code-line-reference-0.1.0.vsix
```

## Use it

Open a saved code file. Select some lines (or just put your cursor on a line):

| Action | Mac | Windows / Linux |
| --- | --- | --- |
| Send reference to terminal (default) | Cmd+L | Ctrl+L |
| Prefill VS Code chat | Cmd+Shift+L | Ctrl+Shift+L |

Example output: `/path/to/project/src/cart.ts:42-48 `.
No selection? You get the current line: `/path/to/project/src/cart.ts:42 `.
Multiple selections produce multiple references separated by spaces.

**Terminal:** open and focus your intended integrated terminal first, then return to
code and use the shortcut. It pastes into that active terminal (including Code Puppy).
It does not press Enter. Use an interactive prompt you trust, not an unattended shell.
The terminal app controls paste handling. Clipboard text is restored after a successful paste.
If there is no active terminal, the reference is copied to the clipboard instead.

**Chat:** prefills VS Code's built-in chat input without submitting.
Requires an available VS Code chat provider. This does not target arbitrary third-party
chat webviews. If opening chat fails, the reference is copied to the clipboard.

Right-click in a code editor or use the Command Palette and search **Code Line Reference**
for terminal, chat, and clipboard commands.

## Make Cmd+L go to chat instead

Open Settings and search **Code Line Reference: Target**, then choose **chat**.
Choose **ask** for a destination picker each time, or **clipboard** for copy-only.

Optional `settings.json`:

```json
{
  "codeLineReference.target": "chat",
  "codeLineReference.pathStyle": "relative"
}
```

Absolute paths are the default. Paths refer to your checkout; they are not shareable
links. Relative paths are useful when collaborators have different checkout locations.
This extension sends references only, not source contents, and makes no network requests
itself. Your terminal/chat tool may have its own data handling policies.

## Existing shortcut conflicts (important for Jia's original setup)

User shortcuts override extension shortcuts. If you previously added this entry to
**Preferences: Open Keyboard Shortcuts (JSON)**, remove just that entry to let this
extension handle Cmd+L:

```json
{
  "key": "cmd+l",
  "command": "code-reference-copier.sendReferenceToTerminal",
  "when": "editorTextFocus"
}
```

No need to uninstall Code Reference Copier. This extension is independent, not a modified
copy of that extension. It intentionally includes the current line even without selection.
Cmd+L normally selects a line; Cmd+Shift+L normally selects all occurrences. These defaults
are replaced only when a saved code editor has focus, not while typing in terminal or chat.
Customize them in **Preferences: Open Keyboard Shortcuts** by searching `Code Line Reference`.

## Share / uninstall

Send teammates the ZIP or VSIX via your approved internal file-sharing channel.
No Marketplace publishing needed. Updates are manual: send the newer VSIX and reinstall.
Uninstall from Extensions to restore VS Code's default shortcuts (unless you have custom
user bindings). No user settings or files are edited by installing this extension.
The `jia-local` publisher is a local package identifier, not a verified Marketplace publisher.

## Development

Requires Node.js 20+ for tooling:

```sh
npm ci
npm test
npm run package
```

The package has no runtime dependencies. Tests cover formatting and mocked command delivery;
a real VS Code terminal/chat smoke test is still recommended before wider rollout.

## Setup on a new machine

1. Install VS Code (needs `^1.90.0`):
   ```sh
   brew install --cask visual-studio-code
   ```
2. Install the packaged extension (this folder or the share ZIP both contain it):
   ```sh
   code --install-extension code-line-reference-0.1.0.vsix
   ```
   Or from the UI: Extensions (Cmd+Shift+X) → **…** → **Install from VSIX…** → pick the `.vsix`.
3. Run **Developer: Reload Window** if VS Code prompts.

Verify: `code --list-extensions --show-versions | grep code-line-reference` should print
`jia-local.code-line-reference@0.1.0`.

No runtime dependencies — the VSIX is self-contained. Node.js 20+ is only needed
to rebuild from source (see Development above).
