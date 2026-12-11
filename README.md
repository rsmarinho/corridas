# Stubai Classic coach

Rafael's 29-week trail plan to the UTMB Stubai Classic (3 Jul 2027), as a phone app (PWA) on GitHub Pages.

- **Install on the phone:** open the Pages link, then Chrome menu → *Add to Home screen* (iPhone: Safari → Share → *Add to Home Screen*).
- **Source of truth:** the Claude artifact "Stubai Classic coach". When Claude changes the plan, it commits the new `engine.js` / `index.html` here and the app updates on the next open.
- **Garmin:** pushing workouts to the watch needs the Claude Garmin connector, so it runs from Claude (weekly review or the artifact on claude.ai). No Garmin token is stored in this repo.
- Phone-only files: `manifest.webmanifest`, `sw.js`, `pwa.js`, `icons/`, and the mobile CSS block at the end of the `<style>` in `index.html`.
