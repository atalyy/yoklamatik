# Yoklamatik

[Open the app](https://atalyy.github.io/yoklamatik/) · [Türkçe](README.md) · [MIT](LICENSE)

A Turkish-language offline attendance tracker for university students. No account, paid API or backend is required. Yoklamatik does not connect to university systems or replace official attendance records.

![Desktop dashboard with sample data](screenshots/masaustu.png)

[Mobile](screenshots/mobil.png) · [Monthly calendar in dark mode](screenshots/takvim.png)

## Getting started

Finish the introduction or explore a sample term. Start a new term from the term menu to archive the previous one. Add courses with weekly schedules and independent attendance requirements for lectures and practical sessions. Select a session to record attendance, absence, partial absence in hours or cancellation. Clear a record by selecting the unmarked option. Use the calendar to add holidays and Statistics to review and correct past entries.

## Calculation

Both term dates are inclusive. Cancellations and holidays reduce scheduled hours. Removing a holiday restores prior marks. The automatic allowance is the floor of scheduled hours multiplied by the permitted absence percentage. For example, 42 hours at 70% required attendance allow 12 missed hours. A manual allowance overrides this rule. Check your university’s policy.

Usage turns yellow at 60% and orange at 80%. Reaching the exact limit is distinct from exceeding it, which turns the indicator red. Attendance percentages use only marked, non-cancelled hours.

## Privacy and installation

Data stays in browser localStorage. There is no device sync. Export an unencrypted JSON backup of all terms before clearing site data. Restoring replaces existing data and disables notifications. CSV exports cover marked sessions in the selected term.

After the initial online load the app works offline. Use Add to Home Screen in Safari on iOS or Install app in Chrome on Android. With permission, supported devices can show reminders ten minutes before current-term classes while the app is open. Background throttling may delay reminders. No notifications are scheduled while closed.

## Development

Use Node.js 24. The stack includes React, TypeScript, Vite, Tailwind CSS, Lucide and Zod.

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

With preview running, run `node check.mjs` in another terminal for Playwright checks using installed Chrome. This refreshes sample screenshots. The production build generates the service worker. Set the GitHub Pages source to GitHub Actions. Pushes to main run tests and build before deployment. Adjust base in vite.config.ts if you rename the repository.

The application is [MIT licensed](LICENSE). Inter is distributed under the [OFL](public/Inter-LICENSE.txt).
