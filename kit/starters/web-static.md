# Starter: static web page or site (GitHub Pages)

- Files only if missing: `.gitignore` (`node_modules/`, `dist/`, `.DS_Store`). No framework unless the project needs one.
- If there is a build step, `build.mjs` writes `dist/` and reads `BASE_PATH` so links work under `/<repo>/`.
- Deploy: `.github/workflows/deploy.yml` (Pages from GitHub Actions: checkout,
  setup-node 22, build with `SITE_URL` and `BASE_PATH`, upload-pages-artifact, deploy-pages). Add the file on the
  branch; turning on Pages (Settings > Pages > Source: GitHub Actions) is the person's, list it in the report.
- Checks for Definition of done: the build command (if any) passes; open the built page with a static server
  (`npx serve dist` or `python3 -m http.server`) and screenshot at 390 px and 1280 px; every link and asset loads
  under the `/<repo>/` base path.
- Gotcha: absolute `/assets/...` paths break on Pages project sites. Use relative paths or `BASE_PATH`.
