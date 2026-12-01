# Search command bar preview

Roadmap item 11a: plain-language commands in the search field, with chips
for quick actions.

- `before-empty-desktop.png`, `before-typing-desktop.png`: search before command chips.
- `after-empty-desktop.png`, `after-typing-desktop.png`: command chips inside the open menu, clear of the Draw region row.
- `after-empty-phone.png`, `after-typing-phone.png`: the same menu at 390x844.

Regenerate with `npm run dev`, then `node scripts/capture-command-bar-preview.mjs`.
Set `COMMAND_BAR_PHASE=after` for the after frames.
