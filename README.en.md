# Yoklamatik

[Open the app](https://atalyy.github.io/yoklamatik/) · [Türkçe](README.md) · [MIT](LICENSE)

A Turkish weekly timetable for university students. It runs locally without an account or backend. The production app works offline after the first online load.

![Sample timetable](screenshots/masaustu.png)

[Mobile week](screenshots/mobil.png) · [Dark day view](screenshots/gun.png)

## Scheduling

Click an empty slot to add a class. Selecting several weekdays creates independent recurring entries. Drag a class to move it or drag its lower edge to resize it in 15-minute steps. Click the block for exact times. Classes must end by midnight.

Choose a single week or the whole series when editing. Edits to other individual weeks survive a series update. Deleting a series removes all its exceptions. Cancellations apply only to that week. Click a cancelled class to undo the cancellation or schedule a one-off makeup. Conflicts trigger a warning before saving.

Select a date header for day view. Use the three-dot menu to show weekends, export PNG or print the selected week. Weekend visibility also applies to exported schedules. Select the term name to create or switch terms and set optional start and end dates.

## Data and installation

Settings lets you export all terms as unencrypted JSON. Restoring replaces the current schedule. There is no account sync. Back up before clearing browser data.

Existing v0.1.0 courses are imported on first launch into a separate localStorage key. The original data stays untouched. The importer derives end times from weekly hours and caps them at midnight. Backups include attendance and manual allowances. Previously migrated schedules recover attendance only for unique exact matches in the original local data.

On iPhone choose Add to Home Screen in Safari’s share sheet. On Android choose Install app from Chrome’s menu. Close all app tabs and reopen if a previous version is still cached.

## Development

Use Node.js 24. The app uses React, TypeScript, Vite, Tailwind CSS, Lucide, Zod and Vitest.

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview -- --port 4191
```

With preview running, run `npx playwright install chromium` then `node check.mjs` in a second terminal. The browser checks use an isolated profile and refresh the sample screenshots.

The recurrence engine in `src/schedule.ts` resolves a series into dated sessions. A stable series ID plus the Monday of the week identifies each occurrence across moves and edits. Attendance records use those IDs independently of the calendar view. The legacy model remains in `src/model.ts` for import and regression tests.

Set GitHub Pages to GitHub Actions. Pushes to main run tests, build and deploy. Adjust Vite base if the repository name changes.

Code is [MIT licensed](LICENSE). Inter is distributed under the [OFL](public/Inter-LICENSE.txt).
