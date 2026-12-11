# Hydration (Drink-water-React)

Expo SDK 54 water tracker in strict TypeScript: an animated bottle (Reanimated 4 + SVG), drinks stored as timestamped ml entries, and three tabs (Today, History, Settings). It runs on iOS, Android and the web.

## Commands

- `npm run check`: typecheck, lint and Jest. Run it before saying a change is done.
- `npm run build:web`: static export to `dist/`. Use it to check the web bundle builds.
- `npm run format`: Prettier.

## Rules

- Colours, spacing, radii, type and motion come from `src/theme/tokens.ts`. A new colour needs a dark pair and a contrast check (see design-style.md §2).
- Build UI from `src/components/ui/`: every pressable is a `PressableScale`, every string is a `<Text variant tone>`, and each tab is a `<Screen>`.
- Totals, streaks and averages are derived from `entries` and `goals`, never stored. A schema change means bumping `STORAGE_KEY` and migrating in `persistence.ts`, with a test.
- Day keys are local dates from `src/lib/date.ts`. Never use `toISOString()` for a day.
- Animate only `transform` and `opacity`, with Reanimated, and honour `useReducedMotion()`. The one exception is the full-screen bottle's water surface and depth gradient (`FluidBottle`, see design-style.md §6).
- Layout switches on `useViewport().landscape`, and the sizes come from `useViewport()`. The breakpoints live in `src/lib/layout.ts` (design-style.md §6, Landscape).

## Traps

- react-native-web 0.21 ignores `accessibilityState` and `accessibilityValue`. Add `aria-checked`, `aria-valuenow` and the like next to them.
- react-native-screens is off on the web, so inactive tabs stay in the DOM. `Screen` hides them with `display: none` there.
- Chrome does not clip `backdrop-filter` to a parent's radius, so `BlurView` needs its own `borderRadius` (see `GlassCard`).
- Reanimated's accelerometer includes gravity on iOS but not on Android (it is linear acceleration there). `deviceMotion.ts` corrects for it.
- `expo-notifications` must not load on the web. `reminders.web.ts` is the stub, so keep imports going through `src/notifications/reminders`.
- Reanimated 4's `withSpring` defaults to mass 4, which makes a spring much bouncier. Always pass a full config from `motion` in `tokens.ts`.
- babel-preset-expo adds the worklets plugin by itself. Don't add `react-native-reanimated/plugin`.
- `TZ=...` has no effect on Node on Windows, so test time zones by mocking dates, not through the environment.
- On a desktop browser `useWindowDimensions()` is the browser window, not the phone frame around the app. Read sizes from `useViewport()`.

## Docs

- [docs/v3-plan.md](docs/v3-plan.md): v3 spec, binding decisions, edge cases and verification results
- [docs/design-style.md](docs/design-style.md): visual recipe, tokens, contrast table, motion rules and don'ts
