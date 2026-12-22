<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Mishkah Semantic Versioning Policy (Mandatory Project Rule)

Follow these versioning increments consistently across `package.json`, `android/app/build.gradle` (`versionName` & `versionCode`), `public/sw.js`, and APK outputs whenever releasing updates:

- **Major Feature / Massive Redesign Updates (`+0.1`)**: When adding a very large set of features, major architecture overhauls, or substantial UI/security expansions, increment the **minor** digit by `0.1` and reset the patch digit to `0` (for example: `6.1.1` → `6.2.0`). Update Android `versionCode` accordingly (e.g., `620`).
- **Small / Incremental Edits (`+0.0.1`)**: When making a few edits, targeted bug fixes, polish, or minor adjustments, increment the **patch** digit by `0.0.1` (for example: `6.1.1` → `6.1.2`). Update Android `versionCode` accordingly (e.g., `612`).


<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
