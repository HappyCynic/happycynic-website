# Design

## Context

The products section of `index.html` holds one `ProductPanel` per product. The MCP servers have
no logos, so their media slots show an outline icon.

## Decisions

- **Placement:** `<article id="pv-memory" class="hc-panel">` after `#pv-grocy` and before
  `#preppd`, so the MCP servers sit together. Markup and classes copy the Grocy panel.
- **Name:** "pv-memory", the only name the project uses for itself.
- **Icon:** an outline notebook with a bookmark, since memories live in the user's notes.
- **Badge:** "Early Release", with no version number.
- **Copy:** taken from what pv-memory's README and SECURITY.md say works today. Decay and
  forgetting are not mentioned as features, because they are not built yet.
- **Deletion notice:** the panel note states the limit and what to do about it. Remove it, and
  the matching spec text, once pv-memory ships hard purge (its Phase 3).
