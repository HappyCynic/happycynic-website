// SPDX-FileCopyrightText: 2026 Happy Cynic Software LLC
// SPDX-License-Identifier: Apache-2.0

// Local preview only (`npm run start`). The site has no build step: GitHub Pages serves the
// repository root as-is, so never run `vite build` or add plugins that change the files.
import { defineConfig } from 'vite';

export default defineConfig({
  // Multi-page site: a missing page is a 404, like on GitHub Pages (no fallback to index.html).
  appType: 'mpa',
  // No special public/ folder; every file is served from the repository root.
  publicDir: false,
  // Plain HTML with no JavaScript imports: nothing to pre-bundle.
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { port: 3000, open: true },
});
