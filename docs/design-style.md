# Design style: Hydration

The app's visual recipe, so that a new screen matches without re-deriving it from the code. Tokens live in [`src/theme/tokens.ts`](../src/theme/tokens.ts) and the primitives in [`src/components/ui/`](../src/components/ui/). The reasons behind them are in [v3-plan.md](v3-plan.md).

## 1. Character

Frosted glass over a water-coloured gradient: bright aqua by day, deep navy at night. It is calm and tactile. Everything floats on soft blurred cards, and the water bottle is the one hero element that moves all the time. It is not flat Material, not skeuomorphic chrome, and not a dashboard: one number and one bottle lead each screen.

## 2. Tokens

| Token                     | Light                         | Dark                                    | Use                                                             |
| ------------------------- | ----------------------------- | --------------------------------------- | --------------------------------------------------------------- |
| `background`              | `#4FACFE → #21D4FD → #43E8E1` | `#070B1F → #101838 → #1B2B57 → #22396B` | The single diagonal gradient behind all tabs (`RootNavigator`)  |
| `text`                    | `#06263A`                     | `#FFFFFF`                               | Titles, values, body                                            |
| `textSecondary`           | `#06263A` at 86 %             | white at 78 %                           | Subtitles, units, secondary lines                               |
| `textTertiary`            | `#06263A` at 82 %             | white at 70 %                           | Overlines, captions, empty hints                                |
| `glass` / `glassStrong`   | white 30 % / 55 %             | white 7 % / navy 72 %                   | Card fill under the blur (strong: tab bar, snackbar)            |
| `glassBorder`             | white 60 %                    | white 14 %                              | Card hairline                                                   |
| `accent`                  | `#003F87`                     | `#9CC6FF`                               | Icons, links, ticks on glass                                    |
| `accentFill`              | `#0062CC`                     | `#1A6FE8`                               | Solid fills with white text: selected segment, Undo, active tab |
| `success` / `successSoft` | `#05481C` / 14 % tint         | `#6EE7A0` / 10 % tint                   | Goal met: text, bars, the percent pill                          |
| `danger`                  | `#8E1B15`                     | `#FFA49C`                               | Errors, the delete-all row                                      |
| `track`                   | text at 12 %                  | white at 14 %                           | Segmented track, chips, stepper buttons, pills                  |
| `water.*`, `bottle.*`     | see file                      | see file                                | Bottle only                                                     |

- Spacing: `space` = 4, 8, 12, 16, 20, 24, 32. Screens use a 20 pt gutter (`xl`) and 16 pt between sections (`lg`).
- Radii: `radius` = 12, 16, 20, 28, pill. Cards use 28 (`xl`), controls 16 (`md`), and chips and pills use `pill`.
- `HIT = 44`: the minimum touch target.
- Fonts: the system font only. Numbers that change use `fontVariant: ['tabular-nums']`.
- Dark mode: `settings.theme` is `light`, `dark` or `auto` (follows the system); `useTheme()` returns the palette.

### Contrast (WCAG 2.1 AA)

axe cannot measure text over a gradient and blur, so each token was computed against its worst real background: glass over the lightest gradient stop, and also the bare gradient for any text that sits on it (screen subtitles, the "Add a drink" overline). Re-run the numbers before changing a colour.

| Pair                                           | Light       | Dark        | Needs |
| ---------------------------------------------- | ----------- | ----------- | ----- |
| `text`                                         | 6.44        | 9.17        | 4.5   |
| `textSecondary` (also on the bare gradient)    | 4.99        | 6.33        | 4.5   |
| `textTertiary` (also on the bare gradient)     | 4.61        | 5.45        | 4.5   |
| `accent` on glass                              | 5.53        | 5.21        | 4.5   |
| `success` on glass / on the `successSoft` pill | 5.84 / 4.75 | 5.94 / 4.85 | 4.5   |
| `danger` on glass                              | 4.91        | 4.82        | 4.5   |
| white on `accentFill`                          | 5.80        | 4.68        | 4.5   |

## 3. Typography

| Role          | `Text variant`                 | Size / weight                     | Where                                         |
| ------------- | ------------------------------ | --------------------------------- | --------------------------------------------- |
| Screen title  | `largeTitle`                   | 34 / 800, tracking −0.6           | `Screen` header, `accessibilityRole="header"` |
| Big number    | `title` or RollingNumber       | 22 / 700 (bottle total is larger) | Stat tiles, stepper value                     |
| Section title | `headline`                     | 17 / 700                          | Card titles ("Today's drinks", "Daily log")   |
| Body          | `body`                         | 15 / 500, line 21                 | Paragraphs, list rows                         |
| Button label  | `callout`                      | 15 / 600                          | Buttons, subtitles                            |
| Caption       | `caption`                      | 13 / 600                          | Segments, chips, errors, legends              |
| Kicker        | `overline` + `tone="tertiary"` | 12 / 700, uppercase, tracking 0.8 | "DRUNK TODAY", "ADD A DRINK", Settings groups |

Every string goes through `<Text variant tone>`. Never use React Native's `Text` with a hand-picked colour. `maxFontSizeMultiplier` is 1.6, so Dynamic Type grows text without breaking layouts.

## 4. Surfaces

- **Card:** `<GlassCard>`, radius 28, padding 20. Pass `padding={0}` for edge-to-edge lists, and `strong` for floating chrome. It stacks four layers: an outer soft shadow, an inner clip with the hairline border and fill, a `BlurView` with its own radius (Chrome does not clip `backdrop-filter` to a parent's corners), then the content.
- **Pill / chip:** `track` fill, `radius.pill`, `caption` text. Selected: `accentFill` with `onAccent` text.
- **List rows:** inside a `padding={0}` card, 20 pt side padding, a `glassBorder` hairline between rows, the time in `textSecondary` with `numberOfLines={1}`.
- **Settings groups** (`Group` and `Row` in `SettingsScreen`): an `overline` kicker over one `padding={0}` card, with a hairline between rows and an optional `caption tone="tertiary"` footer on the gradient. A row is a 20 pt `accent` icon, a `callout` label with an optional `caption` detail, and at most one small control at the end: a `Switch`, a `Stepper size="compact"`, or a `SegmentedControl` in a fixed-width wrapper. A wider editor (chips, a full `SegmentedControl`, an input) goes under the row at full card width. Sub-rows drop the icon but keep the label inset (`inset`). Rows are at least 56 pt tall.
- **History weeks** reuse the settings-group recipe: an `overline` kicker ("This week", "Last week", then dates) with a `caption tone="tertiary"` count on the right, over one `padding={0}` card of day rows. A day with no drinks is a plain row, not a disabled button, so its text keeps full contrast.
- **Cup cards** (Today, "Add a drink"): one row of `GlassCard`s, radius 20. Each shows a small open-top tumbler outlined in `accent`, with `water.mid` filled to a level set by the cup's size, then the number (`headline`, tabular) and the unit (`caption tone="secondary"`) on one baseline. A 20 pt `accentFill` badge with a white "+" sits in the top-right corner.
- **Inline add:** a list of chips ends in a quiet "+ Add" chip. Tapping it swaps in an input with Add and ✕ (Escape also cancels) that fades in over 200 ms. A successful add closes it, so the editor takes no space at rest.
- **Inputs:** `track` fill, radius 16, at least 44 pt tall, and a 1.5 pt `danger` border with an inline `caption tone="danger"` message (live region) when invalid.

## 5. Buttons and actions

| Kind        | Recipe                                                                                                                                 | Example                           |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| Primary     | `PressableScale` + `accentFill` + white `callout`                                                                                      | Undo, Add cup                     |
| Quiet       | `PressableScale` + `track` fill + `text`                                                                                               | Stepper −/+, cup buttons on glass |
| Destructive | Outline in `danger` + `danger` text, always behind `confirm()`. Inside a settings group: the whole row, with a `danger` icon and label | Delete all history                |
| Choice      | `SegmentedControl` (3–4 options) or chips with `role="radio"`                                                                          | Theme, unit, goal presets         |

Every pressable is a `PressableScale`. It scales to 0.97 on press (100 ms in, 160 ms out, ease-out), has `role="button"` by default, and fades to 45 % when disabled. Icon-only buttons need an `accessibilityLabel`.

## 6. Layout and motion

- Each tab is a `<Screen title subtitle accessory overlay side>`: a large title, then a column of cards with 16 pt gaps, and bottom padding for the floating tab bar (`TAB_BAR_SPACE`). `side` is the screen's lead content (Today's bottle card, History's chart and streaks).
- Phone first. On a desktop browser (a fine pointer, and both sides of the window at least 500 px) the app sits in `IPhoneFrame` as a portrait phone. Phones and tablets, and short desktop windows, fill the window.
- **Landscape.** The app's own area (`useViewport()`, never the window's size, which on desktop is the window around the frame) is wider than tall and at least 600 pt wide. Then:
  - The tab bar becomes a rail on the left, vertically centred: the same `GlassCard strong` pill, each tab an icon over its `caption` label (68 pt wide), with the highlight sliding down it. Below 720 pt wide the rail shows icons alone (44 pt), so the panes keep the room.
  - A screen with `side` splits into two panes that scroll on their own: header and `side` on the left (45 % of the content, 300–420 pt), the rest on the right. If the right pane would be narrower than its minimum (280 pt; Today's cups and drinks: 220 pt), the screen stays one column beside the rail.
  - Settings puts its groups in `<Columns>`: Hydration and Reminders, then Preferences, Data and About. They sit side by side only when each column gets 320 pt (a row with a stepper or the interval control needs it); otherwise one column.
  - Today's bottle is also held to 28 % of the screen's height (at least 88 pt), so the header and the card fit a 320–390 pt tall phone. Cups even out their rows when four cannot share one (2 + 2), and a list card under 280 pt drops the decorative drop in each row.
  - Padding adds the left and right safe-area insets (the notch). On the web, `public/index.html` sets `viewport-fit=cover`, so the gradient runs under the notch too.
  - The snackbar sits low, centred right of the rail, at most 480 pt wide.
- Motion tokens: `easeOut` = bezier(0.23, 1, 0.32, 1), enter 240 ms, exit 160 ms, and the bottle's flight to full screen and back: `focusOpen` 300 ms and `focusClose` 240 ms. UI motion stays at or under 300 ms and exits faster than enters. Use a spring only for physical things: the water level (`waterSpring`) and the tilt (`tiltSpring`). Chart bars stagger by 40 ms (10 ms in the 30-day chart, so the set still lands near 300 ms). New list rows fade in over 200 ms; a row's chevron turns over the same enter and exit times.
- Animate `transform` and `opacity` only, on the UI thread with Reanimated. Never animate from `scale(0)`; start at 0.9 or above. The one exception is the full-screen bottle's water: its surface path (`d`) and depth gradient change every frame, because a wave that moves under a finger cannot be a transform. They change no layout.
- Spring configs live in `motion` (`waterSpring`, `tiltSpring`, `splashWobble`, `splashAmp`) and always set `mass`. Reanimated 4's default mass of 4 makes a spring far bouncier than its numbers suggest.
- **The bottle** is the hero: about 47 % of the hero card's width. The water fills by volume through the shoulders into the neck; darker edges and faint drifting light bands give it depth; a meniscus highlight rides the wave at each wall. Dragging (phones) or moving the pointer (web) across it shoves the water, which sloshes back on `tiltSpring`. Tapping it opens the bottle focus view.
- **Bottle focus.** The card's bottle flies to the middle of the screen, over the tab bar, onto the theme gradient: a translate and a scale from its top-left corner over `focusOpen`. There it is about as wide as the screen less 32 pt on each side, and at most 400 pt. The water stays level with the world at any angle, sloshes on `tiltSpring` when the phone turns, rocks when it is shaken, and dents and makes waves under a finger. On desktop, a mouse drag does the same; hovering does nothing.
  - The way out is a 64 pt round close button centred at the bottom: `PressableScale` around a `GlassCard strong` pill, with a 28 pt `close` icon in `text`. It fades and rises 16 pt in with the flight. In landscape it sits at the right edge, vertically centred, and slides in 16 pt from the right; the bottle is centred in the full height. Escape (web) and Back (Android) also close the view.
  - Turning the phone while it is open lands the bottle again in the new shape, and the water stays level with the world through the turn (the surface turns with the screen instead of swinging round). Where it lands is `focusLanding` in `src/lib/layout.ts`.
  - Closing flies the bottle back to wherever the card's bottle is, over `focusClose`.
  - Nothing else is on screen.
- **The goal flood** is the one full-screen moment the app plays by itself: water rises over everything in 1 s (`easeInOut`), holds 0.75 s behind a white badge, and drains in 0.8 s. It plays once a day and never takes a tap. Apart from the bottle focus view, which the person opens themselves, nothing else may cover the whole screen.
- With Reduce Motion on (`useReducedMotion()`), the bottle drops the wave, tilt, droplet and splash (the level eases over 320 ms instead of springing), the celebration drops its particles, the flood is replaced by the badge's fade alone (opacity only, kept with `ReduceMotion.Never`, since Reanimated would otherwise skip it), the bottle focus view fades in and out in place with still water (no flight, waves, sensors or finger), and the numbers and chart bars jump straight to their values.

## 7. Don'ts

- Don't hard-code a colour in a screen: add a token, with its dark pair and a contrast check.
- Don't put `success`, `danger` or `accent` text directly on the gradient. Those colours are only checked on glass.
- Don't use `accessibilityState` alone for checked or selected state. react-native-web 0.21 reads only `aria-*`, so add `aria-checked` and `aria-valuenow` as well (see `SegmentedControl`, `Stepper`).
- Don't add a `Pressable` without `PressableScale`, and don't make a tap target smaller than 44 pt (use `hitSlop` if the visual must be smaller).
- Don't use `Alert` for anything that must work on web: use `confirm()` from `src/lib/confirm.ts` or inline UI.
- Don't animate on keyboard-repeated actions, and don't add a second hero animation next to the bottle.
