## MODIFIED Requirements

### Requirement: Home page

The home page (`index.html`) SHALL present a hero with the tagline "Useful Software.
Skeptically Designed." as its only `h1`, a products section (`id="products"`) with one product
panel per product, and a short Studio teaser linking to `/studio/`. Each product panel SHALL
show a status badge, the product name and a short pitch, and a "does / doesn't" pair when the
maintainer has supplied one. The hero SHALL NOT contain a primary button.

#### Scenario: Visiting the home page

- **WHEN** a visitor opens happycynic.com
- **THEN** they see the tagline "Useful Software. Skeptically Designed."
- **AND** a Private iCloud MCP panel, then a Private Grocy MCP panel, then a pv-memory panel,
  then a Preppd panel
- **AND** the Private iCloud MCP, Private Grocy MCP and pv-memory panels each list what the
  product does and what it does not do

#### Scenario: Preppd links out

- **WHEN** a visitor reads the Preppd panel
- **THEN** it shows a "Coming Soon" badge and a button linking to https://preppd.app

## ADDED Requirements

### Requirement: pv-memory entry

The home page (`index.html`) SHALL present a pv-memory product panel between the Private Grocy
MCP and Preppd panels, with an "Early Release" badge that names no version, a short pitch, a
"does / doesn't" pair, the Apache-2.0 license and a "View on GitHub" button linking to
https://github.com/HappyCynic/pv-memory. The panel SHALL state that pv-memory cannot permanently
delete memories yet, and that it is not affiliated with or endorsed by Obsidian, Anthropic or
OpenAI. It SHALL NOT use the Happy Cynic logo or face as the product's icon.

#### Scenario: Visiting the home page

- **WHEN** a visitor opens happycynic.com
- **THEN** below the Private Grocy MCP panel they see a pv-memory panel with its name,
  early-release status, pitch, "does / doesn't" pair and Apache-2.0 license
- **AND** a "View on GitHub" button linking to https://github.com/HappyCynic/pv-memory

#### Scenario: Notices

- **WHEN** a visitor reads the pv-memory panel
- **THEN** it says that memories cannot be permanently deleted yet
- **AND** it includes "Not affiliated with or endorsed by Obsidian, Anthropic or OpenAI."

#### Scenario: Phone width

- **WHEN** the home page is viewed at phone width
- **THEN** the panel's media, text and buttons stack without horizontal scrolling
