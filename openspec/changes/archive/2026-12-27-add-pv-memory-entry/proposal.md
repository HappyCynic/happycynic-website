# Proposal

## Why

[HappyCynic/pv-memory](https://github.com/HappyCynic/pv-memory) is public and has releases, but
does not appear on happycynic.com. Requested directly by the maintainer; there is no issue.

## What Changes

- Add a pv-memory product panel to the home page (`index.html`), after the Private Grocy MCP
  panel and before Preppd, built like the other MCP server panels.
- The panel says that pv-memory cannot permanently delete memories yet, because its README
  warns against storing anything that must be deleted reliably.

Pages touched: `index.html` only. The shared head, header, navigation and footer do not change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `site`: the home page lists Private iCloud MCP, Private Grocy MCP, pv-memory and Preppd in
  that order, and a new requirement describes the pv-memory panel.

## Impact

- `index.html`: one new `<article>` in the products section, using existing classes.
- No new assets, dependencies, scripts or build step. No change to hosting files.
- The organization profile in `HappyCynic/.github` gets the same entry in its own pull request.
