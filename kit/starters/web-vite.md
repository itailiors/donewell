# Starter: web app (Vite, React or plain TS)

- Files only if missing: `.gitignore` (`node_modules/`, `dist/`, `.env*`), a `tsconfig.json` with `strict: true`.
- `package.json` scripts the Definition of done relies on: `dev`, `build` (`tsc --noEmit && vite build` for TS),
  `preview`, and `test` once tests exist. Add a script only if its tool is installed; otherwise write it as "(add when ...)".
- `vite.config` sets `base: './'` when it will live on GitHub Pages: a one-page app then works under any repo name
  with nothing to keep in step. Use `'/<repo>/'` only with client-side routes. OWN 2026-12-16 (setup test)
- Deploy: same Pages workflow as `web-static.md` with `npm ci && npm run build`. Settings are the person's.
- Checks: `npm run build` passes (typecheck included); screenshots of the running app at 390 px and 1280 px; for
  audio (Tone.js, Web Audio): what to listen for and on which device, plus onset checks in a test when timing matters.
- Gotchas: audio needs a user gesture before it starts; Web MIDI only on Chrome/Edge; keep game state out of React
  re-renders for anything per-frame.
