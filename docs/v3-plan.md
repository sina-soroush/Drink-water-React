# Hydration v3: the plan

> **Status: IMPLEMENTED, NOT COMMITTED (2026-12-10).** Phases A–G are built and verified on web (§9.1). Per decision 8 nothing is committed: the change sits in the working tree for review. Still open: the on-phone checks in §9 (tilt direction, haptics, reminders). The decisions in §1 are binding (interview of 2026-12-10). Items marked _Proposed_ stay open to cheap revision.

**Where it stands today (v2.0.0).** An Expo SDK 54 app in plain JavaScript with three stack screens (`screens/HomeScreen.js`, `HistoryScreen.js`, `SettingsScreen.js`) and a theme context (`contexts/ThemeContext.js`). Intake is counted in fixed 250 ml "glasses" in `utils/storage.js`. The day key comes from `toISOString()`, so the day rolls over at UTC midnight, not local midnight, and only when the app is reopened. History stores one summary row per day for 7 days, skips days the app wasn't opened, and `HistoryScreen.js:39` compares every day against 8 glasses whatever the goal was. Intake is capped at the goal. The goal popups use `Alert`, which does nothing on web. Colours are hard-coded about 80 times instead of read from the theme. `LottieIcon`, `WaterDropAnimation`, `GoalCompletionAnimation` and all of `assets/lottie/` are never imported. The README lists reminders, units, charts, export and reset, none of which exist.

**What v3 adds.**

1. TypeScript throughout, with ESLint, Prettier and Jest unit tests for the logic.
2. Drinks stored as timestamped entries in ml, with editable cup sizes, logging past the goal, and ml/oz display.
3. Correct day logic in local time: midnight rollover while the app is open, empty days shown, one year of history, and the goal recorded per day.
4. An animated water bottle in place of the half-circle. It runs at 60 fps on the UI thread, with a moving wave, tilt-to-slosh, a splash on each drink, a goal celebration and rolling numbers.
5. A glass bottom tab bar, one theme for every colour, and accessibility fixes.
6. Today's drinks list with delete and undo, and a History screen with a weekly chart, streaks and a 30-day list.
7. Settings for theme, goal, unit and cups, plus reminders (phones only) and reset data.
8. A README that matches the app.

**Out of scope for v3.** CSV export, Apple Health and Google Fit, widgets, drink types other than water, App Store and Play Store submission.

---

## 1. Decisions

| #   | Topic                            | Decision                                                                                                                                                                                                                                                                                                                                                                                                               | Why                                                              |
| --- | -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| 1   | Purpose                          | Portfolio piece: code quality, tests, an honest README and a polished web demo come first.                                                                                                                                                                                                                                                                                                                             | User, 2026-12-10                                                 |
| 2   | Scope                            | Fix the data bugs, build the missing features, polish the UI and accessibility, and improve code quality. Also add more effects, including a bottle with water inside that runs at 60 fps.                                                                                                                                                                                                                             | User, 2026-12-10                                                 |
| 3   | Tracking model                   | Store ml with custom cup sizes. Each drink is a timestamped entry, the goal is in ml, and logging past the goal is allowed. v2 data is migrated.                                                                                                                                                                                                                                                                       | User, 2026-12-10                                                 |
| 4   | Visual direction                 | Polish the glass look: keep the gradient and frosted glass, put every colour in the theme, add a bottom tab bar, and raise contrast.                                                                                                                                                                                                                                                                                   | User, 2026-12-10                                                 |
| 5   | Bottle placement                 | The bottle replaces the half-circle as the main progress display, with the numbers beside it.                                                                                                                                                                                                                                                                                                                          | User, 2026-12-10                                                 |
| 6   | Effects                          | Tilt to slosh, a splash on each drink, a goal celebration and rolling numbers. All four.                                                                                                                                                                                                                                                                                                                               | User, 2026-12-10                                                 |
| 7   | Language                         | Migrate everything to TypeScript.                                                                                                                                                                                                                                                                                                                                                                                      | User, 2026-12-10                                                 |
| 8   | Git                              | Make no commits. Leave the changes in the working tree for review.                                                                                                                                                                                                                                                                                                                                                     | User, 2026-12-10                                                 |
| 9   | Animation engine                 | Reanimated 4 transforms on `Animated.View` plus static `react-native-svg` paths, with no Skia. Only transforms are animated, so native runs on the UI thread and web runs on CSS transforms.                                                                                                                                                                                                                           | _Proposed_: no new heavy dependency and the web demo stays light |
| 10  | Tilt source                      | Reanimated `useAnimatedSensor(GRAVITY)` on phones, read on the UI thread. On web the water idles with a gentle wave instead.                                                                                                                                                                                                                                                                                           | _Proposed_: replaces `expo-sensors` with no extra dependency     |
| 11  | Reminders                        | `expo-notifications` local daily triggers between start and end hours at a chosen interval. Phones only; hidden on web.                                                                                                                                                                                                                                                                                                | _Proposed_                                                       |
| 12  | Reduce Motion                    | When the OS Reduce Motion setting is on, there is no idle wave, tilt or particles, and level changes use a short timing instead of a spring.                                                                                                                                                                                                                                                                           | _Proposed_                                                       |
| 13  | History length                   | Keep 400 days of entries and prune older ones on load.                                                                                                                                                                                                                                                                                                                                                                 | _Proposed_                                                       |
| 14  | Undo                             | Undo only lasts for the current session: an in-memory stack of the last 10 add and remove actions, offered through a snackbar. Reset data asks for confirmation instead.                                                                                                                                                                                                                                               | _Proposed_                                                       |
| 15  | Confirm on web                   | A `confirm()` helper uses `window.confirm` on web and `Alert` on native, because `Alert` with buttons does nothing on web.                                                                                                                                                                                                                                                                                             | _Proposed_                                                       |
| 16  | Goal flood                       | When the goal is crossed, water floods up over the whole screen (tab bar included), holds behind a "Goal reached!" badge, then drains: about 2.9 s, once per day, taps pass through.                                                                                                                                                                                                                                   | User, 2026-12-10 (round 2)                                       |
| 17  | Confetti                         | Keep the confetti burst from the bottle alongside the flood; it falls into the rising water.                                                                                                                                                                                                                                                                                                                           | User, 2026-12-10 (round 2)                                       |
| 18  | Bottle upgrades                  | All four: water fills through the shoulders into the neck; glass depth and light; slosh by drag (phones) or pointer movement (web); a bigger bottle.                                                                                                                                                                                                                                                                   | User, 2026-12-10 (round 2)                                       |
| 19  | Level mapping                    | The level is volume, not height: the body holds about 83 % of the bottle, so the surface reaches the shoulders near 83 % and the neck at 100 %. The ticks mark 25, 50 and 75 % by volume.                                                                                                                                                                                                                              | _Proposed_: reads as a real bottle                               |
| 20  | Settings layout                  | Redesign in house (no imported design) as grouped rows: a kicker over one card per group, one row per setting with its control at the end, and larger editors under their row.                                                                                                                                                                                                                                         | User, 2026-12-10 (settings round)                                |
| 21  | Settings fixes                   | All four: a shorter scroll, reminder rows with the label on the left and the control on the right, a cup editor that stays hidden behind a "+ Add" chip, and a new section order.                                                                                                                                                                                                                                      | User, 2026-12-10 (settings round)                                |
| 22  | Settings order                   | Hydration (goal, cups), then Reminders, then Preferences (theme, units), then Data, with About as a footer on the gradient.                                                                                                                                                                                                                                                                                            | _Proposed_: the user asked for a new order without naming one    |
| 23  | History layout                   | Redesign in house, chart first: a Week / Month switch over the chart, the stats compacted, and the 30-day log grouped by week.                                                                                                                                                                                                                                                                                         | User, 2026-12-10 (history round)                                 |
| 24  | History editing                  | History stays view-only. Drinks are added and deleted on the Today tab.                                                                                                                                                                                                                                                                                                                                                | User, 2026-12-10 (history round)                                 |
| 25  | History stats                    | The two range figures (daily average, days on goal) head the chart card and follow the switch; the two streaks, which don't depend on the range, share one compact card under it.                                                                                                                                                                                                                                      | _Proposed_: refines the "one compact row" of decision 23         |
| 26  | Weeks, averages                  | Weeks run Monday to Sunday (ISO 8601). The average and days on goal count from the first logged day, so days before you started don't pull the average down.                                                                                                                                                                                                                                                           | _Proposed_                                                       |
| 27  | Bottle focus                     | Tapping the card's bottle flies it to full screen, over the tab bar; a round close button at the bottom flies it back. The phone's motion and a finger (a mouse drag on desktop) move the water.                                                                                                                                                                                                                       | User, 2026-12-10 (focus round)                                   |
| 28  | Focus water                      | A wave simulation: the surface stays level with the world at any angle (upside down it fills the neck) with the volume kept; a finger dents it and pushes waves that bounce off the glass. It animates the SVG surface path, the one exception to transform and opacity only.                                                                                                                                          | User, 2026-12-10 (focus round)                                   |
| 29  | Focus content                    | The bottle and the close button only.                                                                                                                                                                                                                                                                                                                                                                                  | User, 2026-12-10 (focus round)                                   |
| 30  | Focus on the web                 | Phone browsers tilt the water too; iOS Safari asks for motion access on the tap that opens the bottle. On desktop, pressing and dragging the mouse acts as a finger; hovering does nothing.                                                                                                                                                                                                                            | User, 2026-12-10 (focus round); the mouse rule is _Proposed_     |
| 31  | Rotation                         | The web and native apps both turn with the phone (`app.json` orientation `default`). The full-screen bottle turns freely too, and its water stays level with the world through the turn. No new dependency.                                                                                                                                                                                                            | User, 2026-12-11 (landscape round)                               |
| 32  | Landscape navigation             | In landscape the tab bar becomes a glass rail on the left, each tab an icon over its label, with the highlight sliding down it.                                                                                                                                                                                                                                                                                        | User, 2026-12-11 (landscape round)                               |
| 33  | Landscape Today                  | Two panes: the header and the bottle card on the left; "Add a drink" and today's drinks on the right, scrolling on their own.                                                                                                                                                                                                                                                                                          | User, 2026-12-11 (landscape round)                               |
| 34  | Landscape History, Settings      | Two columns on both. History: header, chart card and streaks on the left, the week log on the right. Settings: Hydration and Reminders on the left; Preferences, Data and About on the right.                                                                                                                                                                                                                          | User, 2026-12-11 (landscape round)                               |
| 35  | Landscape rule and narrow phones | Landscape means the app's area is wider than tall and at least 600 pt wide. Below 720 pt the rail drops its labels. A screen splits only when both sides fit (History's log ≥ 280 pt, Today's cups ≥ 220 pt, each Settings column ≥ 320 pt); otherwise it stays one column beside the rail. So Settings is one column on most phones (a notched iPhone takes 94 pt for the notch) and two on large phones and tablets. | _Proposed_: refines 33 and 34 for phones 640–850 pt wide         |

## 2. Data model

Everything is stored under one AsyncStorage key, `@hydration/v3`, as JSON (localStorage on web).

### 2.1 `PersistedState`

| Field      | Type           | Notes                                                                                                                                     |
| ---------- | -------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `version`  | `3`            | Schema version, used by the migration check.                                                                                              |
| `entries`  | `DrinkEntry[]` | Sorted by `ts` ascending and pruned to 400 days (decision 13).                                                                            |
| `goals`    | `GoalChange[]` | `{ from: DayKey, goalMl }`, sorted. A day's goal is the last change with `from <= day`. Changing the goal today never rewrites past days. |
| `settings` | `Settings`     | See below.                                                                                                                                |

`DrinkEntry`: `{ id: string; ts: number /* epoch ms */; ml: number }`. Totals are derived from the entries, so nothing ever "resets" at midnight: the day key changes and today's sum starts from 0.

`Settings`: `{ cups: number[] /* ml, 1–6 items, 10–2000 each */; unit: 'ml' | 'oz'; theme: 'light' | 'dark' | 'auto'; reminders: { enabled; intervalMin: 60|90|120|180; startHour: 0–23; endHour: 0–23 } }`.

Defaults: goal 2000 ml, cups `[150, 250, 330]`, unit `ml`, theme `auto`, reminders off, 09:00–21:00 every 120 minutes.

`DayKey` is the local calendar date as `YYYY-MM-DD`, built from `getFullYear`, `getMonth` and `getDate`. Day arithmetic uses `setDate(±n)` so DST days stay correct.

### 2.2 Today's state (derived, not stored)

| State      | Event                 | Next                | Side effects                                                                                    |
| ---------- | --------------------- | ------------------- | ----------------------------------------------------------------------------------------------- |
| below goal | add a cup             | below or reached    | Haptic light, splash. If the goal is crossed: success haptic and the celebration, once per day. |
| reached    | add a cup             | reached (over goal) | Haptic light, splash. No second celebration.                                                    |
| any        | delete entry          | recomputed          | Pushes `{removed: entry}` onto the undo stack.                                                  |
| any        | undo                  | the previous state  | Re-inserts or removes the entry. Undoing never celebrates again.                                |
| any        | local midnight passes | new day, total 0    | A timer plus an AppState `active` check bumps `today`.                                          |

## 3. Migration (v2 → v3)

- Runs on load when `@hydration/v3` is missing and any v2 key exists (`@waterIntake`, `@dailyGoal`, `@lastDate`, `@history`).
- `@dailyGoal` in glasses becomes a goal of glasses × 250 ml, effective from the oldest migrated day.
- Each `@history` row `{date, glasses}` becomes one entry at 12:00 local on that date with `glasses × 250` ml.
- `@waterIntake` becomes one entry at 12:00 on `@lastDate` (UTC-based in v2, taken as is), or now if that date is today.
- Theme: `@themeMode` is copied into `settings.theme`.
- After a successful write the v2 keys are removed. It is safe to re-run: if `@hydration/v3` exists, the migration is skipped.

## 4. Module surface (no backend)

| Module                           | Responsibility                                                           |
| -------------------------------- | ------------------------------------------------------------------------ |
| `src/lib/date.ts`                | `dayKey`, `addDays`, `lastNDays`, `msUntilNextMidnight`, time formatting |
| `src/lib/units.ts`               | ml↔oz, `formatVolume`, `parseVolumeInput`                                |
| `src/lib/stats.ts`               | `totalsByDay`, `goalForDay`, `dayStats`, `streaks`, `average`            |
| `src/store/types.ts`             | Types above, defaults                                                    |
| `src/store/reducer.ts`           | Pure reducer: add, remove, undo, setGoal, updateSettings, reset, hydrate |
| `src/store/persistence.ts`       | load (with migration and pruning) and save                               |
| `src/store/WaterProvider.tsx`    | Context: state, selectors, actions, midnight timer, debounced save       |
| `src/notifications/reminders.ts` | Schedule and cancel local reminders, request permission                  |

## 5. Frontend surface

- **Shell.** `App.tsx` renders the providers, `IPhoneFrame` (web only, and skipped below 500 px wide) and the bottom tabs with the custom `GlassTabBar`.
- **Theme.** `src/theme/tokens.ts` holds the colours (light and dark), gradients, radii and spacing. `ThemeProvider` reads `settings.theme` from the store. No screen hard-codes a colour.
- **Primitives (`src/components/ui/`).** `Screen` (large-title scroll container), `GlassCard`, `PressableScale`, `Text`, `SegmentedControl`, `Stepper`, `Snackbar`. The gradient is drawn once in `RootNavigator`, behind every tab. The look is documented in [design-style.md](design-style.md).
- **Bottle (`src/components/bottle/`).**
  - The shoulders are quarter circles, so the inside of the glass is two clipped `View`s: one rounded rect (shoulders and body) and a narrow rect (neck). Each holds a copy of `WaterBody`; both copies share every animated value, so they move as one body of water (decision 18).
  - `WaterBody` is an oversized `Animated.View` whose centre sits on the water surface. `translateY` sets the level (spring, volume-mapped by `surfaceY`, decision 19), `rotate` the tilt (spring) and a `translateX` loop the wave. Two wave layers run at different speeds, from `useWavePhases`.
  - Over the water, `Depth` darkens the edges (masked so it never shades empty glass) and drifts two faint light bands. `Meniscus` puts a highlight where the water meets each wall and rides the wave.
  - Tilt = phone gravity (`TiltDriver`) + a push from dragging (PanResponder on phones) or pointer movement (web), followed by an underdamped spring so the water sloshes back.
  - `Droplet` falls on each add, then `SplashParticles` burst from the surface. The bottle is about 47 % of the hero card's width (112–156 pt).
  - The glass (`Clip`, `BottleBack`, `BottleFront`) lives in `BottleGlass.tsx`, shared with the full-screen bottle.
- **Bottle focus** (decisions 27–30).
  - `BottleFocusProvider` in `RootNavigator` draws a layer over the tabs and the tab bar, under the goal flood. It is not a `Modal`, which on the web would portal out of the phone frame.
  - Tapping the card's bottle measures it, and its copy flies from there to the centre (`translate` and `scale` from the top-left corner, `motion.focusOpen`, 300 ms) over the theme gradient. The close button, Escape on the web and Back on Android fly it back to wherever the card's bottle is now (`motion.focusClose`, 240 ms). The card's bottle draws nothing while the copy covers it.
  - `FluidBottle` runs one frame callback on the UI thread (`fluid.ts`):
    - The surface angle follows gravity on `tiltSpring`, which is the slosh.
    - The surface line is found by bisection so that the water's area under it equals what the card shows at that level.
    - A 40-column height field carries the waves: a finger's dimple and push, a fast turn, and a shake.
    - Five animated paths draw it inside an SVG clip of the glass: the back wave, the front fill with a depth gradient that follows gravity, the wall shading, and the crest glow and line.
  - Motion comes from `deviceMotion.ts` (Reanimated's gravity sensor and accelerometer) or `deviceMotion.web.ts` (the `devicemotion` event, with iOS permission).
- **`RollingNumber`.** An odometer with one column per digit and tabular numerals.
- **`Celebration`.** About 28 confetti and bubble particles burst from the bottle (decision 17).
- **`GoalFlood`.** A provider in `RootNavigator` draws a layer over everything. `play()` from Home starts the flood: it rises over 1 s, holds for 0.75 s behind the badge, and drains over 0.8 s, with 18 bubbles and a gentle sway. Under Reduce Motion it shows only the badge's fade (decision 16).
- **Home.** Header with the date and a streak chip. A bottle card with the rolling total, goal, percentage and "x to go". Cup chips. Today's drinks list with delete. An undo snackbar.
- **History** (decisions 23–26). A chart card first: a Week / Month segmented control, then the daily average and the days on goal ("x of n") for that range with its dates, then `HistoryChart` (7 bars with values and weekdays, or 30 thin bars with a date every 7 days) and its legend. Under it, one card with the current and best streak. Then the last 30 days from the first logged day, grouped into Monday-to-Sunday weeks, newest first: a kicker per week with its "x of n on goal" count, over a card of day rows. A day with drinks expands to list them; its chevron turns. With no drinks logged, the screen shows only the empty card.
- **Settings.** Grouped rows (decisions 20–22). Hydration: Daily goal (compact stepper, then preset chips) and Cup sizes (removable chips and a "+ Add" chip that opens the input). Reminders (phones only): a switch row, then Every, From and Until rows. Preferences: Theme (full-width segmented control) and Units. Data: a "Delete all history" row with the drink count. About is a footer.
- **States.** Empty (no drinks today, no history), dark mode, Reduce Motion, phone width, and the web frame.
- **Accessibility.**
  - Every control has a role, a label and its disabled state.
  - The card's bottle is a button whose label carries the amount ("Water today, 990 ml of 2,000 ml, 50 percent") and whose hint says it opens full screen. The full-screen bottle is a `progressbar` inside a modal dialog. On the web, focus moves to Close as soon as it opens (before the app behind is hidden, never inside it) and back to the bottle when it closes.
  - A control's spoken name contains its visible text word for word (WCAG 2.5.3, label in name), so voice control can say what it sees: a cup is "Add 150 ml" and shows "150 ml"; a History day is "Today: 250 of 2,000 ml" and shows "Today" and "250 of 2,000 ml". Text split over two elements keeps a real space between them, not only the row's gap, because axe reads the page text without layout.
  - Adding a drink announces the new total.
  - Tap targets are at least 44 pt.
  - Text meets 4.5:1 contrast on its background (computed per token, see design-style.md §2).
  - Web: radios expose `aria-checked`, the steppers are focusable sliders with `aria-valuenow` and arrow keys, and inactive tabs are taken out of the page so Tab never lands on a hidden screen.

## 6. Edge cases

| Case                        | Input / state                              | Expected                                                                                                                                                                          |
| --------------------------- | ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| App open across midnight    | 23:59 → 00:00                              | Today's total shows 0 within a second, and yesterday appears in History.                                                                                                          |
| Device in UTC+1 at 00:30    | Logs 250 ml                                | Counted for the local date, not the previous UTC date.                                                                                                                            |
| Missed days                 | No drinks on Mon and Tue                   | History shows Mon and Tue as 0 ml and the streak breaks.                                                                                                                          |
| Over goal                   | 2,750 / 2,000 ml                           | The bottle stays full, shows 138 %, and "Goal reached · +750 ml".                                                                                                                 |
| Goal changed today          | 2,000 → 2,500                              | Today and later use 2,500. Past days keep 2,000.                                                                                                                                  |
| Undo after celebration      | Undo the drink that crossed the goal       | The total drops below the goal, and a later re-cross does not celebrate twice that day.                                                                                           |
| Delete all cups             | Removing the last cup                      | Blocked: at least one cup is kept.                                                                                                                                                |
| Invalid cup input           | "0", "abc", "5000"                         | Rejected inline. The value stays unchanged.                                                                                                                                       |
| oz display                  | Goal 2,000 ml                              | Shows 68 oz. Cups show 5.1, 8.5, 11 oz (one decimal below 10).                                                                                                                    |
| Reminders permission denied | Toggle on                                  | The toggle stays off and an inline note explains how to enable notifications in system settings.                                                                                  |
| Corrupt storage             | JSON parse fails                           | Load the defaults and keep the corrupt string under `@hydration/v3.corrupt`.                                                                                                      |
| Reduce Motion on            | Add a drink                                | The level eases with no particles, no tilt and no idle wave.                                                                                                                      |
| Reduce Motion on            | Cross the goal                             | No flood or confetti; the badge fades in and out. The announcement still plays.                                                                                                   |
| Flood playing               | Switch tabs, undo or add again             | The flood plays out over whatever is on screen and never blocks a tap. Undo does not replay it later that day.                                                                    |
| Drag on the bottle          | Vertical swipe over it                     | The page scrolls; only a mostly horizontal drag sloshes the water.                                                                                                                |
| Tap the bottle              | Any level                                  | It flies to full screen at the same level; the card's bottle is hidden until it flies back to the same spot.                                                                      |
| Bottle focus, empty         | 0 ml today                                 | No water is drawn; tilting and dragging do nothing.                                                                                                                               |
| Bottle focus, over goal     | 2,750 / 2,000 ml                           | The bottle is full to mid-neck, as on the card.                                                                                                                                   |
| Bottle focus, upside down   | Phone turned over                          | The water fills the neck and shoulders, with the same volume, and sloshes back when the phone is turned up.                                                                       |
| Bottle focus, lying flat    | Phone flat on a table                      | The water settles upright.                                                                                                                                                        |
| Motion access denied        | iOS Safari, "Don't allow"                  | No error. The water follows a finger only.                                                                                                                                        |
| Close while opening         | Close or Escape during the flight          | The flight reverses from where it is.                                                                                                                                             |
| Reduce Motion on            | Tap the bottle                             | No flight: the bottle fades in still, with no waves, sensors or finger, and fades out again on close.                                                                             |
| Turn the phone, any tab     | Portrait ↔ landscape                       | The tab bar becomes the rail (or back) and the panes split or join. Each pane scrolls, so nothing is cut off on a short screen.                                                   |
| Turn the phone, bottle open | Portrait ↔ landscape                       | The bottle lands again for the new shape and Close moves (bottom ↔ right). The water stays level with the world instead of swinging round; a finger still lands where it touches. |
| Turn during the flight      | Rotate while it flies out or back          | The flight ends at the new place. Closing still flies back to the card's bottle wherever the card now is.                                                                         |
| Notch in landscape          | iPhone with the notch on the left or right | The rail, panes and snackbar sit inside the safe area on both sides; the gradient fills behind the notch (web: `viewport-fit=cover`).                                             |
| Short desktop window        | Browser 1280 × 450                         | No phone frame (both sides must be ≥ 500 px); the app fills the window in landscape.                                                                                              |
| Narrow phone in landscape   | 640 × 360                                  | Compact rail. Today still splits; History and Settings are one column beside the rail. No text is crushed or wrapped mid-word.                                                    |
| Tablet                      | 1180 × 820 landscape, 820 × 1180 portrait  | Landscape: full rail and two panes, the left one capped at 420 pt. Portrait keeps the phone layout.                                                                               |

## 7. Proposed and open

- _Proposed:_ decisions 9–15.
- Done: version 3.0.0 in `package.json` and `app.json`; the unused HealthKit and background-fetch entries removed from `app.json` and the placeholder `submit` block from `eas.json`.
- _Open:_ new README screenshots need a capture of the v3 UI. The README no longer links the v2 collage.
- _Open:_ the tilt sign (`TiltDriver` in `WaterBottle.tsx`) is derived from the sensor docs and still needs a check on a real iPhone and Android phone.
- _Open:_ the full-screen bottle on a real phone: the tilt direction (it uses the same convention as `TiltDriver`), the shake direction (Android's accelerometer is linear acceleration, iOS's includes gravity), 60 fps with five animated paths, and iOS Safari's motion prompt and axis signs (`deviceMotion.web.ts` learns the sign from the first upright reading).
- _Open:_ landscape on a real phone: a new dev build (the orientation is native config), each tab turned both ways, the notch insets on an iPhone, the bottle open through a turn (the water should stay level), and Safari landscape on the Vercel deploy. On the web the screen angle comes from `screen.orientation.angle` (or `window.orientation` on older iOS); on native, from Reanimated's `interfaceOrientation`.

## 8. Roadmap

| Phase | Delivers                                                                                                                                | Acceptance                                                                                                                                | Tests                                                                                    | Status             |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ------------------ |
| A     | Tooling: TypeScript, deps, ESLint, Prettier, Jest, config cleanup, dead Lottie code removed                                             | `tsc`, lint and `jest` all run                                                                                                            | n/a                                                                                      | ☑ 2026-12-10       |
| B     | Data layer: lib, reducer, persistence, migration, provider                                                                              | Unit tests green                                                                                                                          | date, units, stats, reducer, migration                                                   | ☑ 2026-12-10       |
| C     | Theme, primitives, tab bar, web frame                                                                                                   | All three tabs render in light and dark                                                                                                   | n/a                                                                                      | ☑ 2026-12-10       |
| D     | Bottle, wave, tilt, splash, celebration, rolling numbers                                                                                | Smooth on web; transforms only                                                                                                            | n/a                                                                                      | ☑ 2026-12-10       |
| E     | Home, History and Settings screens on the new store                                                                                     | Every edge case in §6 behaves                                                                                                             | reducer covers the logic                                                                 | ☑ 2026-12-10       |
| F     | Reminders                                                                                                                               | Scheduling on phones; hidden on web                                                                                                       | n/a                                                                                      | ☑ 2026-12-10       |
| G     | Accessibility pass, README, verification                                                                                                | Checklist in §9                                                                                                                           | full suite                                                                               | ☑ 2026-12-10       |
| H     | Round 2: goal flood, water into the neck, glass depth and light, drag/pointer slosh, bigger bottle (decisions 16–19)                    | Flood covers the screen and clears; full bottle reaches the neck; slosh visible on web                                                    | geometry (level mapping, clip fit, wave)                                                 | ☑ 2026-12-10       |
| I     | History redesign: chart first with Week / Month, streak card, log grouped by week (decisions 23–26)                                     | Both ranges render in light and dark at 390 and 360 pt; empty state; no console errors                                                    | date (`startOfWeek`, `weekLabel`), stats (`rangeStats`, `groupByWeek`)                   | ☑ 2026-12-10       |
| J     | Bottle focus: full screen, simulated water, tilt, finger and mouse, close back (decisions 27–30)                                        | Flies out and back to the same spot; water level at any angle; drag makes waves; web phone frame kept; no console errors                  | fluid (solver, volume, chord, height field, path)                                        | ☑ 2026-12-10 (web) |
| K     | Landscape: rotation on, side rail, two panes, Settings columns, bottle focus in landscape, level water through a turn (decisions 31–35) | Every §6 rotation case behaves at 844×390, 667×375, 640×360 and 1180×820; portrait and the desktop frame unchanged; no new console errors | layout (landscape rule, rail, panes, columns, cups per row, screen frame, focus landing) | ☑ 2026-12-11 (web) |

## 9. Verification

- Automated: `npm run typecheck`, `npm run lint`, `npm test`, `npx expo export --platform web`.
- Manual (web): load, add cups, see the wave, splash and rolling numbers, cross the goal to see the celebration, undo, delete, switch tabs, switch theme, set oz, edit cups, reset data.
- Manual (phone, Expo Go): tilt the phone to see the water slosh, check haptics, enable reminders, turn on Reduce Motion.

### 9.1 Results (2026-12-10)

- `npm run check` (typecheck, lint, 44 Jest tests in 6 suites) passes. Prettier reports no changes. `npx expo export --platform web` builds a 2.3 MB bundle.
- Browser flow (Chrome via Playwright, 1280×900 and 390×844): add drinks, drop and splash, cross the goal, History, Settings, dark theme, oz, delete then Undo, reload. Everything behaves as §6 says; the data survives the reload; no console warnings or errors. `requestAnimationFrame` runs at 60 fps while the wave moves.
- axe-core (WCAG 2.0/2.1 A and AA) on all three tabs in light and dark: 0 violations. axe cannot measure contrast over the gradient and blur, so contrast was computed per token (design-style.md §2).
- Keyboard (web): every control is reachable and shows a focus ring; Tab visits only the visible tab, then the tab bar; Enter on a cup adds it; arrow keys change the goal slider.
- Not yet checked: tilt, haptics and reminders on a phone (Expo Go), VoiceOver and TalkBack.

### 9.2 Results, round 2 (2026-12-10)

- `npm run check`: 53 Jest tests in 7 suites (9 new for the geometry) pass, along with typecheck and lint. Prettier reports no changes.
- Chrome (headless, software rendering): idle 60 fps. During the flood, with confetti and the splash running too, 56–59 fps, with one ~31 ms frame when the flood mounts.
- Frames checked at 390×844, 360×740 and in the desktop frame:
  - the levels at 12, 62, 88 and 100 % (the shoulders fill near 83 %, the neck at 100 %);
  - slosh to the right, then back;
  - the splash on a full bottle;
  - the flood rising, covered, holding the badge, draining and clear;
  - Reduce Motion: badge only;
  - the dark theme.
- Found and fixed:
  - Reanimated 4's default spring mass is 4. The two splash springs set no mass, so the wave strip shrank until its bottom edge showed (both springs are now in `motion`).
  - Under Reduce Motion the badge showed and hid in one frame (its fade now uses `ReduceMotion.Never`).
  - The fourth cup wrapped onto a second row on a 360 pt phone.
- axe-core: still 0 violations on all tabs in both themes.

### 9.3 Results, History redesign (2026-12-10)

- `npm run check`: 66 Jest tests in 7 suites (13 new for week grouping, week labels and range stats) pass, along with typecheck and lint. Prettier reports no changes. The web export builds.
- Chrome (headless) with 24 days of seeded drinks, at 390 and 360 pt: Week and Month in light and dark, a day expanded, and the empty state. No console errors or warnings. On the web the day rows report `aria-expanded` and the range radios `aria-checked`.
- Found and fixed: react-native-web caps a `numberOfLines` text at its parent's width, so the axis labels were cut to "To…" and "N" inside their narrow bar columns (each label now has its own 56 pt parent). The legend wrapped between the goal dash and its label at 360 pt (each marker now stays with its label).
- Not yet checked: VoiceOver and TalkBack reading the new chart card and week kickers on a phone.

### 9.4 Results, bottle focus (2026-12-10)

- `npm run check`: 85 Jest tests in 8 suites pass, 19 of them new for `fluid.ts`, along with typecheck and lint. The web export builds.
- Chrome (headless) at 390×844 and in the desktop frame, with 990 ml logged:
  - A tap flies the bottle to the centre over the tab bar. It stays inside the phone frame on desktop.
  - A mouse drag raises a bow wave ahead of the pointer, which then sloshes and settles.
  - Close and Escape fly the bottle back, and the card's bottle is in exactly the same place (same bounding box).
  - Focus lands on Close when the view opens and returns to the bottle when it closes.
  - No console errors or warnings.
- Synthetic `devicemotion` events gave the expected results at 0°, 45°, 90° and upside down (neck full), and the water sloshed when the phone was turned back up.
- Dark theme checked. Reduce Motion (emulated) gives a still, flat surface with no bubbles.
- Found and fixed: with the depth gradient fixed top to bottom, water lying sideways or upside down came out in the palest stop. The gradient now follows gravity.
- Not yet checked: everything that needs a phone (§7). This includes the native animated-props path for the SVG surface and gradient, the frame rate, the sensors, haptics, VoiceOver and TalkBack.

### 9.5 Results, landscape (2026-12-11)

- `npm run check`: 98 Jest tests in 9 suites pass, 13 of them new for `layout.ts`, along with typecheck and lint. The web export builds and uses `public/index.html` (`viewport-fit=cover`).
- Chrome (headless, touch and coarse pointer emulated) on all three tabs:
  - 390×844: the portrait layout is unchanged.
  - 844×390, light and dark: the rail at the left edge (76 pt with labels), two panes on Today and History, two Settings columns.
  - 667×375 and 640×360: the compact rail (52 pt). Today splits; History and Settings are one column. Cups sit 2 + 2 where four don't fit in a row.
  - 1180×820: the full rail, two panes with a 420 pt left pane, two Settings columns.
  - Desktop 1280×900: the portrait phone frame, as before. Desktop 1280×450: no frame, the landscape layout fills the window.
  - The snackbar sits centred to the right of the rail.
- Bottle focus at 844×390: it lands centred with Close at the right edge, and focus moves to Close. Resizing to 390×844 while it is open lands it again with Close at the bottom. A mouse drag makes waves in both shapes. Close flies it back to the card's bottle at exactly the same place.
- Synthetic `devicemotion` with `screen.orientation.angle` set to 90 and 270: the water is level, and banks the right way for a 30° tilt.
- Keyboard: Tab visits the screen's content, then the rail's tabs; Enter on a rail tab selects it (`aria-selected`).
- axe-core 4.14 first found `label-content-name-mismatch` on Today and History, in portrait too (the rule is newer than the axe run in §9.1): the cup buttons said "Add 150 millilitres" for a visible "150 ml", and the History rows "250 ml of 2,000 ml" for a visible "250 / 2,000 ml". Fixed: the cups say "Add 150 ml"; the rows show and say "250 of 2,000 ml"; and a real space now separates text split over two elements (axe joined "150" and "ml" into "150ml"). After the fix: 0 violations on all three tabs at 390×844 and 844×390 in light and dark, at 640×360, and in oz.
- Console: Chrome warned "Blocked aria-hidden on an element because its descendant retained focus" while the bottle opened, from before this round: the app behind the dialog was hidden while the card's bottle still held focus until the flight ended. Fixed: opening lets go of focus before the app is hidden, and Close takes it as soon as it is drawn. Opening and closing by mouse and by keyboard, at 390×844, 844×390 and in the desktop frame: focus is on Close within 30 ms, Escape returns it to the bottle, and the console is clean.
- Found and fixed: at 667×375 the cups wrapped 3 + 1 and "270 ml" wrapped in the drink list (now the compact rail, even cup rows and no drop icon under 280 pt); at 640×360 two Settings columns of 262 pt broke "Daily goal" letter by letter, and History's day labels were cut (now each split needs room, decision 35).
- Not yet checked: everything that needs a phone (§7).
