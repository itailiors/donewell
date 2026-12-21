# Starter: Chrome extension (WXT, MV3)

- Files only if missing: `.gitignore` (`node_modules/`, `.output/`, `.wxt/`).
- CLAUDE.md names the entrypoints (popup, background, content) and the MV3 rules: no in-memory state in the service
  worker (use `chrome.storage`), `return true` and always `sendResponse` in async message listeners, re-init on SPA
  navigation (`wxt:locationchange`).
- Checks: `npm run compile && npm run build`; then load `.output/chrome-mv3/` unpacked in Chrome and try the
  feature on a real page (PC only; list it under "Not checked" from the cloud). Only `npm run dev` writes
  `.output/chrome-mv3-dev/`. OTHERS 2026-12-21 https://wxt.dev/guide/resources/upgrading
- Store listing assets and the Chrome Web Store upload are the person's.
