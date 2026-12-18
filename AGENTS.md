# Project notes

## Updates: publish every time

After every change to the app (a new feature or a fix), publish it right away. The user asked for this on 2026-12-18.

1. Bump `package.json` and both version lines in `package-lock.json` (small change adds a point: 17.2.0 → 17.3.0; big change gets a new whole number).
2. Add the new version at the top of `CHANGELOG` in `src/shared/changelog.js` with `tag: 'v<version>'` (use `kind: 'minor'` for a small update).
3. Update `site/index.html` ("Version …" line, "New in X.Y:" note, and the guide if needed) and `README.md` (current version and docs).
4. Run `npm test` and make sure it passes.
5. Commit the change and push to `main`. The GitHub workflow `.github/workflows/build.yml` then builds the Windows and Mac installers and publishes them plus the website (GitHub Pages).

Do not wait to be asked to commit, bump the version, or push.
