# Hydration: a water tracker with a bottle that really sloshes

<img width="64" height="64" alt="App icon" src="https://github.com/user-attachments/assets/6219cac8-7a56-4fed-98c5-6ef8e81566df" />

A water-intake tracker for iOS, Android and the web, built with Expo and TypeScript. The animated water bottle at its centre runs at 60 fps: the water level springs up when you drink, a wave rolls across the surface, and the water tilts with your phone.

![Expo SDK 54](https://img.shields.io/badge/Expo-SDK%2054-000020)
![React Native 0.81](https://img.shields.io/badge/React%20Native-0.81-61DAFB)
![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-3178C6)
![Reanimated 4](https://img.shields.io/badge/Reanimated-4-7C3AED)

**Live demo (web):** <https://drink-water-react--2ixhkbgqig.expo.app/>. It still serves the previous version until it is redeployed; [Deploy the web build](#deploy-the-web-build) shows how.

> Screenshots of v3 are coming. The old v2 collage no longer matches the app, so it has been removed.

## Features

### The bottle

- The water fills by volume, through the shoulders and into the neck, so 100 % is brim-full. The level settles with a spring, like real liquid.
- Glass and light: darker edges give the water depth, faint light bands drift through it, and a bright line marks where it meets the glass.
- Two wave layers drift across the surface, and a few bubbles rise.
- **Tilt to slosh:** on a phone, the water stays level as you tilt it, using the gravity sensor.
- **Drag to slosh:** drag across the bottle (or, on the web, just move the mouse over it) and the water sloshes back and forth.
- **Splash on add:** a droplet falls in, the surface wobbles, and a few drops burst out.
- **Goal flood:** when you hit your goal, confetti bursts from the bottle and water floods the whole screen, holds behind a "Goal reached!" badge, then drains away. It plays once per day.
- **Rolling numbers:** the total counts up digit by digit, like an odometer.
- With Reduce Motion on, the effects are replaced by a simple ease.

### Tracking

- Log drinks with up to six cup sizes you choose (150, 250 and 330 ml to start). You can keep logging past your goal.
- See today's drinks with their times. Delete any of them, and undo from the snackbar.
- Show amounts in **ml or US fl oz**. Data is always stored in ml, so switching units loses nothing.
- Days start at **local midnight**, even while the app stays open. Changing your goal applies from today, so past days keep the goal they had.

### History

- A bar chart with a goal line, switchable between the last 7 and the last 30 days, topped by the daily average and the days on goal for that range.
- Current and best streak.
- A 30-day log grouped by week (Monday to Sunday). Tap a day to see its drinks.

### Settings

- Light, dark or system theme, daily goal (stepper and presets), units and cup sizes.
- **Reminders** (iOS and Android only) at a set interval within your waking hours, using local notifications.
- Delete all history, with a confirmation.

### Accessibility

- Every control has a role, a label and its state, with touch targets of at least 44 pt.
- Text contrast meets WCAG AA on the gradient and glass surfaces, in both themes.
- The bottle reports to screen readers as a progress bar, and each new total is announced.
- On the web, everything works by keyboard: the radios report their selection and the goal stepper responds to the arrow keys.
- On the web, an automated axe-core scan finds no WCAG 2.1 AA violations on any tab, in either theme.

## Tech stack

| Area       | Choice                                                                                     |
| ---------- | ------------------------------------------------------------------------------------------ |
| App        | Expo SDK 54, React Native 0.81 (New Architecture), React 19, react-native-web              |
| Language   | TypeScript, `strict` and `noUncheckedIndexedAccess`                                        |
| Animation  | Reanimated 4 (UI-thread worklets) and react-native-svg; transforms only, no Lottie         |
| Navigation | React Navigation 7 bottom tabs with a custom glass tab bar                                 |
| State      | `useReducer` and context; derived totals; AsyncStorage persistence with a versioned schema |
| Look       | expo-blur, expo-linear-gradient, and a token-based light and dark theme                    |
| Device     | expo-haptics, expo-notifications, and the Reanimated gravity sensor                        |
| Quality    | Jest (jest-expo), ESLint 9 flat config, Prettier                                           |

## How it works

- **Data model.** Each drink is stored as `{ id, ts, ml }`, alongside a history of goal changes. Daily totals, streaks and averages are computed from these entries, never stored, so nothing has to reset at midnight. See `src/store/` and `src/lib/stats.ts`.
- **Migration.** On first launch, v2 data (a glass count per day) is converted into ml entries under a new storage key. A corrupt payload is set aside rather than crashing the app. See `src/store/persistence.ts`.
- **The bottle.** The water is an oversized `Animated.View` clipped by the bottle's body. Its `translateY` sets the level, `rotate` sets the tilt, and a looping `translateX` moves the wave. All three are transforms on the UI thread, so the JS thread can stay busy without dropping frames. See `src/components/bottle/`.
- **Platform splits.** Reminders and haptics exist only on phones. On the web, `reminders.web.ts` stands in, so the notification library never loads there.

```text
src/
  components/   bottle/, ui/ (primitives), RollingNumber, Celebration, HistoryChart, IPhoneFrame
  screens/      HomeScreen, HistoryScreen, SettingsScreen
  store/        types, reducer, persistence (with migration), HydrationProvider
  lib/          date, units, stats, feedback (haptics), confirm
  theme/        tokens (colours, spacing, type, motion), ThemeProvider
  navigation/   RootNavigator, GlassTabBar
  notifications/ reminders (native), reminders.web, ReminderSync
  __tests__/    unit tests for lib/ and store/
docs/           v3-plan.md (spec and decisions), design-style.md (visual recipe)
```

## Getting started

You need Node.js 20 or newer. To try it on a phone, install the Expo Go app.

```bash
git clone https://github.com/sina-soroush/Drink-water-React.git
cd Drink-water-React
npm install
npm start          # then press i, a or w, or scan the QR code with Expo Go
```

The tilt effect, haptics and reminders only work on a real phone. The web version shows everything else.

## Scripts

| Command                           | What it does                        |
| --------------------------------- | ----------------------------------- |
| `npm start`                       | Start the Expo dev server           |
| `npm run ios` / `android` / `web` | Start and open on that platform     |
| `npm run typecheck`               | `tsc --noEmit`                      |
| `npm run lint`                    | ESLint                              |
| `npm run format`                  | Prettier, applied to the whole repo |
| `npm test`                        | Jest unit tests                     |
| `npm run check`                   | Typecheck, lint and test in one go  |
| `npm run build:web`               | Static web build into `dist/`       |

## Testing

`npm test` runs the unit tests for the logic that is easy to get wrong:

- local-day keys and midnight;
- ml and oz conversion and input parsing;
- streaks and per-day goals;
- every reducer action, including undo;
- the v2 → v3 migration and corrupt storage;
- reminder scheduling.

The UI was checked in Chrome at desktop and phone widths, in both themes, with axe-core and by keyboard.

## Deploy the web build

The web demo is hosted on Vercel and redeploys on every push to `main`. [`vercel.json`](vercel.json) sets the build command (`npm run build:web`), the output folder (`dist`), a rewrite to `index.html` and long-lived caching for the hashed bundles.

```bash
npm run build:web    # static export to dist/, the same build Vercel runs
npx vercel --prod    # optional: deploy from your machine instead of a push
```

Native builds use EAS Build: `npx eas-cli build --platform ios` or `--platform android`.

## Roadmap

Planned, but not part of v3:

- Export to CSV.
- Apple Health and Google Fit sync.
- Home-screen widgets.
- Drink types other than water.

## License

MIT.

## Author

**Sina Soroush**: [@sina-soroush](https://github.com/sina-soroush)
