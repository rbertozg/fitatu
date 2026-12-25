# UX & quality standards for a data-entry web app

Checked 2026-12-25. Scope: Next.js/React, dark theme, desktop-first with good mobile, installable PWA.

**How strong is each rule?**

- **[N]** normative: W3C/WCAG success criterion or spec. Fail = defect.
- **[G]** first-party guideline: Apple, Google, WebKit, MDN, GOV.UK, Primer, Carbon, React, Next.js. Fail = needs a reason.
- **[R]** published research from its owner (NN/g).
- **[I]** inference or recommendation of this document, not stated in a source.
- **[S]** guideline text seen only through a search extract, because the page is JS-rendered and could not be opened directly. Re-check before quoting.

WCAG text comes from <https://www.w3.org/TR/WCAG22/>. Links below go to the matching "Understanding" page, or to the SC anchor.

---

## 1. WCAG 2.2 AA for data entry

### Size and pointer
- **2.5.8 Target size, AA [N]**: pointer targets ≥ **24×24 CSS px**. A smaller target passes if a **24 px circle** centred on it touches no other target or undersized target's circle. Also exempt: an equivalent control on the page, inline text links, unmodified native controls, essential. *Why: row icons (edit, delete, +/−) are the usual failures.* [source](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)
- **2.5.5 Target size, AAA [N, optional]**: **44×44 CSS px**. Use it for primary mobile controls. [source](https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html)
- **2.5.7 Dragging, AA [N]**: anything done by dragging also works with a single pointer and no drag. Tapping the track, up/down buttons or a number input beside a slider all count. *Why: covers sliders, reordering, swipe-to-delete, draggable sheets.* Keyboard support alone does not satisfy it. [source](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html)

### Focus and layout
- **2.4.11 Focus not obscured, AA [N]**: a focused element is never *entirely* hidden by author content. Sticky headers, bottom bars and non-modal overlays are the named risks. Fix with `scroll-padding-top/bottom` ≥ bar height (technique [C43](https://www.w3.org/WAI/WCAG22/Techniques/css/C43)). *Why: tabbing through a long form under a fixed bottom nav fails this.* [source](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html)
- **2.4.7 Focus visible, AA [N]**: keyboard focus is always visible. Good target from **2.4.13 (AAA)**: indicator area ≥ a **2 px** perimeter and **3:1** between focused and unfocused states. [source](https://www.w3.org/TR/WCAG22/#focus-appearance)
- **1.4.10 Reflow, AA [N]**: no loss and no two-dimensional scrolling at **320 CSS px** width (= 1280 px at 400% zoom). Data tables may scroll in two directions, but **each cell must still reflow** (unless its content is itself two-dimensional), and the page around the table must still reflow. [source](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html)
- **1.4.4 Resize text, AA [N]**: text scales to **200%** without loss. Never ship `user-scalable=no` or `maximum-scale=1`; MDN recommends allowing 5×. [WCAG](https://www.w3.org/TR/WCAG22/#resize-text) · [MDN](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/meta/name/viewport)

### Contrast (check every dark surface level, not only the page background)
- **1.4.3 Text, AA [N]**: **4.5:1**; **3:1** for large text (≥ 18 pt, or ≥ 14 pt bold). Disabled controls are exempt, placeholders and muted text are not [I]. [source](https://www.w3.org/TR/WCAG22/#contrast-minimum)
- **1.4.11 Non-text, AA [N]**: **3:1** for visual information needed to identify a control or its state (a border, if that is what marks the input; checkbox; focus ring; selected tab) and for meaningful chart parts. No rounding: 2.999 fails. *Why: subtle 1 px borders on dark cards are the typical failure.* [source](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)
- **1.4.1 Use of colour, A [N]**: colour is never the only signal (over/under target, heatmap level, error). [source](https://www.w3.org/TR/WCAG22/#use-of-color)

### Hover, shortcuts, messages
- **1.4.13 Hover/focus content, AA [N]**: tooltips are **dismissible** (without moving pointer or focus, e.g. Esc), **hoverable** and **persistent**. Native `title` tooltips are exempt. [source](https://www.w3.org/TR/WCAG22/#content-on-hover-or-focus)
- **2.1.4 Single-character shortcuts, A [N]**: a shortcut made only of a letter, digit or symbol must be switchable off, remappable to include a modifier, or active only while its component has focus. *Why: a global `N` = "new entry" fails unless one of these exists.* [source](https://www.w3.org/TR/WCAG22/#character-key-shortcuts)
- **4.1.3 Status messages, AA [N]**: "Saved", result counts and errors reach assistive tech without moving focus. `role="status"` for success/state, `role="alert"` for errors, `role="log"` or a progressbar for progress. [source](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html)

### Errors, undo, repeated entry
- **3.3.1 Error identification, A [N]**: the field in error is identified and described **in text**. [source](https://www.w3.org/TR/WCAG22/#error-identification)
- **3.3.4 Error prevention, AA [N]**: where user data is modified or deleted, at least one of **reversible / checked / confirmed**. The intent section says confirmation is not expected on every save. [source](https://www.w3.org/WAI/WCAG22/Understanding/error-prevention-legal-financial-data.html)
- **3.3.6 Error prevention, AAA [N, optional]**: the same for every submission. Undo everywhere meets it. [source](https://www.w3.org/WAI/WCAG22/Understanding/error-prevention-all.html)
- **3.3.7 Redundant entry, A [N]**: information already given in the same process is auto-filled or selectable. For repeated logging, extend this to "recent", "copy yesterday" and last-used amounts [I]. [source](https://www.w3.org/TR/WCAG22/#redundant-entry)
- **2.2.1 Timing adjustable, A [N]**: time limits can be turned off, adjusted (10×) or extended (≥ 20 s warning). An undo that exists only in a short toast is a time limit [I]. [source](https://www.w3.org/WAI/WCAG22/Understanding/timing-adjustable.html)

---

## 2. Mobile

### Touch targets

| Source | Default | Minimum / spacing |
|---|---|---|
| Apple HIG, iOS/iPadOS [G] | 44×44 pt | 28×28 pt |
| Apple HIG, macOS [G] | 28×28 pt | 20×20 pt |
| Android / Material [G] | 48×48 dp (≈ 9 mm) | 8 dp or more apart |
| WCAG 2.2 AA [N] | n/a | 24×24 CSS px, or 24 px circle spacing |

Sources: [Apple accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility), [Android](https://support.google.com/accessibility/android/answer/7101858?hl=en), [web.dev](https://web.dev/articles/accessible-tap-targets).
**Target for this app [I]:** ≥ 44 px on touch (48 px for primary), ≥ 28 px on desktop, never under 24 px. The icon can be smaller; the hit area counts.

### Bottom navigation
- **3–5 destinations**, each with icon **and** label. [G] [Material Components](https://github.com/material-components/material-components-android/blob/master/docs/components/BottomNavigation.md)
- Bar height **64 dp** in M3 Expressive (was 80 dp). [G] same source
- Labels 1–2 words, no truncation or wrapping. [S] [M3](https://m3.material.io/components/navigation-bar/guidelines). Apple: single words where possible. [G]
- Navigation only, no actions; stays visible across sections; no overflow "More" tab; never disable or hide a tab, explain the empty section instead. [G] [Apple tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars)
- At ≥ 600 dp M3 moves labels beside icons; on wide screens a sidebar fits better. [G]/[I]

### Bottom sheets
- Swipe down dismisses. With **unsaved changes**, ask before discarding. Show a grabber if resizable. [G] [Apple sheets](https://developer.apple.com/design/human-interface-guidelines/sheets)
- Every gesture has a visible alternative, e.g. a Close button. [G] [Apple accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility)
- Drag handle hit area ≥ **48 dp**; max sheet width **640 dp**. [G] [Material Components](https://github.com/material-components/material-components-android/blob/master/docs/components/BottomSheet.md)
- The sheet is a modal dialog: section 4 dialog rules apply [I]. Add `overscroll-behavior: contain` so the page behind does not scroll. [G] [MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/overscroll-behavior)

### iOS input zoom
- **Form controls need ≥ 16 px font size on phones** (`input`, `select`, `textarea`). On focus WebKit scales the page by `16 / fontSize`, on small-screen devices only. [G] [WebKit source](https://github.com/WebKit/WebKit/blob/main/Source/WebKit/UIProcess/API/ios/WKWebViewIOS.mm) (`_zoomToFocusRect`)
- A 2026-11-12 WebKit commit skips the zoom when the change is under 10%, so 15 px will pass, but **14 px still zooms**. Not confirmed in a shipped Safari. Keep 16 px. *Why: Tailwind `text-sm` is 14 px.* [bug 331340](https://bugs.webkit.org/show_bug.cgi?id=331340)

### Keyboard
- `inputmode="decimal"` = digits plus the **locale's** separator; `numeric` = digits only. Neither guarantees a minus key. [G] [MDN](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/inputmode)
- `enterkeyhint`: `next` between fields, `done` on the last, `search` in search boxes. Baseline since Nov 2021. [G] [MDN](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/enterkeyhint)
- By default the on-screen keyboard shrinks **only the visual viewport**, so `position: fixed; bottom: 0` bars can be covered (Chrome Android since 108, Safari iOS). [G] [Chrome](https://developer.chrome.com/blog/viewport-resize-behavior)
- `interactive-widget=resizes-content` makes the layout shrink too. Support: Chrome Android 108, Firefox Android 133, **Safari iOS 27.3 (released 2026-12-14)**, so most iPhones still need a fallback such as `visualViewport` or a non-fixed save bar. [G] [MDN compat data](https://github.com/mdn/browser-compat-data). Next.js: `viewport.interactiveWidget`. [docs](https://nextjs.org/docs/app/api-reference/functions/generate-viewport)

### Viewport units and safe areas
- `svh` = toolbars shown, `lvh` = hidden, `dvh` = live (not updated at 60 fps). **None react to the keyboard** by default. `100vw` ignores classic scrollbars. Support: Chrome 108, Firefox 101, Safari 15.4. [G] [web.dev](https://web.dev/blog/viewport-units)
- Shell height: `min-height: 100svh` or `100dvh`, not `100vh` [I].
- `viewport-fit=cover` requires handling `env(safe-area-inset-*)` yourself; use `max(12px, env(safe-area-inset-left))` for side padding. [G] [WebKit](https://webkit.org/blog/7929/designing-websites-for-iphone-x/)
- **Fixed bottom bars: do not put the dynamic inset in `padding-bottom`** (layout thrashing in Chrome 135+). Chrome's pattern: [G] [Chrome edge-to-edge](https://developer.chrome.com/docs/css-ui/edge-to-edge)
  ```css
  --max-b: env(safe-area-max-inset-bottom, 36px);
  padding-bottom: var(--max-b);
  bottom: calc(env(safe-area-inset-bottom, 0px) - var(--max-b));
  ```
- Hover-only controls need a touch path: gate with `@media (hover: hover)`. Phones report `hover: none`. [G] [MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/hover)

---

## 3. Responsiveness and feedback

| Metric (p75, mobile and desktop separately) | Good | Poor |
|---|---|---|
| LCP | ≤ 2.5 s | > 4 s |
| INP | ≤ 200 ms | > 500 ms |
| CLS | ≤ 0.1 | > 0.25 |

[G] [web.dev vitals](https://web.dev/articles/vitals) · [thresholds](https://web.dev/articles/defining-core-web-vitals-thresholds)

- **CLS** ignores shifts within **500 ms** of user input. Reserve space for late content; animate with `transform`, not `top`/`left`. [G] [web.dev](https://web.dev/articles/optimize-cls)
- **Response limits [R]**: **0.1 s** feels instant; **1 s** keeps flow, no special feedback needed; **10 s** is the attention limit, show expected completion beyond it. [NN/g](https://www.nngroup.com/articles/response-times-3-important-limits/)
- **Loading indicators [R]**: < 1 s none; up to 10 s **skeleton for a full page, spinner for a single module**; > 10 s progress bar with estimate. A skeleton must mirror the real layout. [NN/g](https://www.nngroup.com/articles/skeleton-screens/)
- **Optimistic UI [G]**: show the result at once; if the Action throws, React falls back to the previous value. **You** must still catch the error and tell the user. [React useOptimistic](https://react.dev/reference/react/useOptimistic)
- **Undo before confirm [R]**: confirm only serious or irreversible actions; routine confirmations train people to click through. Buttons name the outcome ("Delete meal" / "Keep meal"), no default "Yes". [NN/g](https://www.nngroup.com/articles/confirmation-dialog/)
- **Undo quality [G]**: name what will be undone, show the restored item, allow several steps. [Apple](https://developer.apple.com/design/human-interface-guidelines/undo-and-redo)
- **Toasts with an action stay until used or dismissed**; without an action 4–10 s; on web, pair auto-dismissing toasts with inline feedback. [S] [M3 snackbar](https://m3.material.io/components/snackbar/guidelines). Many toast libraries default lower (sonner 2.x source: 4000 ms), so set Undo toasts explicitly.
- **Empty states [R]**: say whether it is empty, loading or failed; explain the feature; offer the direct action. [NN/g](https://www.nngroup.com/articles/empty-state-interface-design/)
- **Errors and 404 [G]**: custom error UI, `global-error`, and not-found page. [Next.js checklist](https://nextjs.org/docs/app/guides/production-checklist)

---

## 4. Desktop productivity

### ARIA APG patterns [G, W3C]
- **Dialog**: Tab and Shift+Tab wrap inside; Esc closes; focus moves in on open and **returns to the trigger** on close; `role="dialog"`, `aria-modal="true"`, a label. For destructive dialogs, initial focus goes to the least destructive action. [APG](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/)
- **Tabs**: one tab stop, landing on the active tab; arrows move and wrap; activate on focus only if panels appear without delay, otherwise Enter/Space. `aria-selected`, and `tabpanel` labelled by its tab. [APG](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/)
- **Combobox** (food/exercise search): `role="combobox"`, `aria-expanded`, `aria-controls`; DOM focus stays in the input and `aria-activedescendant` marks the option; Down opens/moves, Enter accepts, Esc closes. [APG](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/) Announce the result count with `role="status"` [I, from 4.1.3].
- **Table or grid?** Native `<table>` when widgets in it are few; each is a Tab stop. Switch to `role="grid"` when they are many: **one** tab stop, arrows between cells, Enter or F2 to edit, Esc to leave. A grid role without that keyboard code is worse than a plain table [I]. [table](https://www.w3.org/WAI/ARIA/apg/patterns/table/) · [grid](https://www.w3.org/WAI/ARIA/apg/patterns/grid/)
- **Sorting**: header text is a `<button>` inside `<th>`; `aria-sort` only on the sorted column. [APG example](https://www.w3.org/WAI/ARIA/apg/patterns/table/examples/sortable-table/)

### Tables
- Row heights (Carbon): **24 / 32 / 40 / 48 / 64 px**. The header row matches the body rows. [G] [Carbon](https://carbondesignsystem.com/components/data-table/style/) Suggested: 40 px desktop, 32 px "compact" option, ≥ 48 px touch [I].
- Right-align columns of numbers. [G] [GOV.UK](https://design-system.service.gov.uk/components/table/) Add `font-variant-numeric: tabular-nums` [S, Primer].
- Freeze header rows/columns when the table exceeds the screen; first column is human-readable; highlight the hovered row; edit in place only in narrow tables, else a non-modal side panel. [R] [NN/g](https://www.nngroup.com/articles/data-tables/)

### Shortcuts and command palette
- Shortcuts supplement full keyboard access, never replace it. Avoid OS, browser and screen-reader keys (Meta+key, Alt+function key, Insert, Caps Lock). [G] [APG](https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/)
- Never repurpose standard shortcuts; add custom ones only for the most frequent commands. [G] [Apple](https://developer.apple.com/design/human-interface-guidelines/keyboards)
- Show the shortcut beside the command and in its tooltip. [R] [NN/g](https://www.nngroup.com/articles/ui-copy/)
- `?` opens the shortcut list, and single-key shortcuts can be turned off. *Product convention, not a standard.* [GitHub](https://docs.github.com/en/get-started/accessibility/keyboard-shortcuts)
- Palette key: **Ctrl/Cmd+K** (GitHub) or Ctrl/Cmd+Shift+P (VS Code). **No primary UX standard was found for command palettes**; build it as dialog + combobox [I]. [GitHub](https://docs.github.com/en/get-started/accessibility/github-command-palette) · [VS Code](https://code.visualstudio.com/docs/getstarted/userinterface)

### Dark theme
- Set `color-scheme: dark` on `:root` so scrollbars and native controls (date picker, select) match. [G] [MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/color-scheme)
- Material 2: surface **#121212**, white body text ≥ **15.8:1** on the base surface so it still reaches 4.5:1 on the lightest raised one. [S] [Material 2](https://m2.material.io/design/color/dark-theme.html)

---

## 5. PWA

### Install criteria
- **Chromium [G]**: HTTPS (or localhost); manifest with `name` or `short_name`, `start_url`, `icons` including **192 px and 512 px**, `display` = `standalone`/`fullscreen`/`minimal-ui`/`window-controls-overlay`; `prefer_related_applications` absent or false. The automatic prompt also needs one tap and **30 s** of viewing. [web.dev](https://web.dev/articles/install-criteria) · [MDN](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable)
- **iOS/iPadOS 26+ [G]**: every site added to the Home Screen opens as a web app by default, manifest or not; manifest values and icons are still used. [WebKit](https://webkit.org/blog/17333/webkit-features-in-safari-26-0/)
- **macOS** Safari 17+: Add to Dock. **Firefox desktop**: no manifest install. [MDN, same page]

### Manifest quality
- `id` recommended. [MDN, same page]
- **Maskable icon**: separate file with `purpose: "maskable"`; important content inside a centred circle of radius **40%** of the icon size. [N] [W3C manifest](https://www.w3.org/TR/appmanifest/) Do not combine as `"any maskable"`. [G] [web.dev](https://web.dev/articles/maskable-icon)
- **iOS icon**: `apple-touch-icon` 180×180 (Next.js: `app/apple-icon.png`). [G] [Apple archive](https://developer.apple.com/library/archive/documentation/AppleApplications/Reference/SafariWebContent/ConfiguringWebApplications/ConfiguringWebApplications.html)
- **Screenshots** (enable Chrome's richer install dialog): each side **320–3840 px**, long side ≤ **2.3×** the short one, PNG or JPEG, same ratio within a form factor, at least one `wide` and one `narrow`, max 8 on desktop and 5 on Android. Description cut at ~324 characters. [G] [web.dev](https://web.dev/articles/web-apps/richer-install-ui) · [web.dev manifest](https://web.dev/articles/add-manifest)
- **Shortcuts**: `name` + `url` in scope; one **192×192** icon; most important first. Android Chrome shows **3**, Windows up to 10. [G] [web.dev](https://web.dev/articles/app-shortcuts)

### Without a service worker
- Installing from the browser menu works: Chrome dropped the requirement in **108 (mobile) / 112 (desktop)**. [G] [Chrome](https://developer.chrome.com/blog/update-install-criteria)
- **Unresolved:** that post (updated 2023-12) says the automatic prompt still needs a `fetch()` handler. The later criteria page (2024-09) and the Next.js guide list no such need. No current source settles it, so test in Chrome.
- Empty fetch handlers are ignored by Chrome; do not add one just to pass a check. [same post]
- Offline, Chrome shows its own basic offline page with none provided. [G] [web.dev](https://web.dev/articles/offline-fallback-page) MDN's minimum is a **custom offline page**, served by a service worker. [G] [MDN](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Best_practices)
- iOS: Safari removes script-writable storage after **7 days** without interaction; Home Screen apps are exempt. Do not keep unsynced data only in the browser [I]. [G] [WebKit](https://webkit.org/tracking-prevention/)

### Next.js guidance (docs updated 2026-11-23)
- Manifest through `app/manifest.ts`. Required to install: valid manifest + HTTPS. It advises against a custom `beforeinstallprompt` button (not cross-browser). iOS users need written "Share → Add to Home Screen" steps. If there is a `/sw.js`, serve it with `Cache-Control: no-cache, no-store, must-revalidate`. [G] [PWA guide](https://nextjs.org/docs/app/guides/progressive-web-apps)
- **`experimental.useOffline`** keeps failed navigations and Server Actions pending and retries them on reconnect, and `useOffline()` drives an offline banner. Own `fetch()` calls are not covered, and a **full reload offline still fails** without a service worker. [G] [Offline guide](https://nextjs.org/docs/app/guides/offline-support)

---

## 6. Forms

### Numbers
- **Avoid `type="number"`** unless stepping is really useful: accidental increments, no feedback on invalid characters, default `step` 1 rejects 1.5. [G] [GOV.UK](https://design-system.service.gov.uk/components/text-input/) · [MDN](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/number)
- Use `type="text"` with `inputmode="numeric"` for whole numbers or `inputmode="decimal"` for decimals. If negatives are valid, omit `inputmode`. [G] GOV.UK
- **Accept both `,` and `.`** as the decimal separator: the keypad shows the locale's one (`,` in Polish) and `Number("1,5")` is `NaN` [I, from MDN `inputmode`].
- Units as a suffix, but also in the label (screen readers skip suffixes); accept input that already contains the unit. Field width matches expected content. [G] GOV.UK
- No placeholder as a label, hint or example. [G] GOV.UK

### Validation timing
- **Sources disagree.** GOV.UK: not on blur, only when the user tries to continue. NN/g and Apple: right after the field is finished. GOV.UK and NN/g both say **no errors while the user is still typing**; Apple makes an exception for new usernames and passwords. [GOV.UK](https://design-system.service.gov.uk/patterns/validation/) · [NN/g](https://www.nngroup.com/articles/errors-forms-design-guidelines/) · [Apple](https://developer.apple.com/design/human-interface-guidelines/text-fields)
- Suggested [I]: short forms validate on submit; format/range checks may run on blur once a value exists; clear an error as soon as it is fixed; always re-validate on the server.
- Message sits next to the field, says what happened and how to fix it, linked with `aria-describedby`; add an icon, not only red. Never clear entered values. Long forms: a focused error summary on top. [G] [GOV.UK](https://design-system.service.gov.uk/components/error-message/) · [R] NN/g
- **Keep Save enabled**, even when invalid or unchanged. [G] [Primer](https://primer.style/product/ui-patterns/saving/) · [GOV.UK button](https://design-system.service.gov.uk/components/button/) Guard against double submits while pending [G, GOV.UK].
- **React 19 trap**: with `<form action={fn}>`, uncontrolled fields reset after the action succeeds. An action that *returns* validation errors counts as success, so return the submitted values and pass them to `defaultValue`. [G] [React form](https://react.dev/reference/react-dom/components/form) · [Next.js forms](https://nextjs.org/docs/app/guides/forms)

### Saving
- One model per form: **explicit Save** for text inputs, checkbox/radio groups and native selects; **autosave** for toggles, segmented controls and similar instant controls. Never mix. [G] [Primer](https://primer.style/product/ui-patterns/saving/)
- Apple prefers periodic autosave over explicit saves in document-style apps. [G] [Apple](https://developer.apple.com/design/human-interface-guidelines/file-management)
- With autosave it must be obvious that a field was saved, and the "saved" mark must not look like a validation tick. On failure, keep the data and say so. [G] Primer
- Flush drafts on **`visibilitychange` → hidden**, often the last reliable event on mobile. Never use `unload`. Attach `beforeunload` only while there are unsaved changes. [G] [Chrome](https://developer.chrome.com/docs/web-platform/page-lifecycle-api)

---

## 7. Audit checklist

**P0: broken or blocking**
1. [ ] Page works at 320 px width with no horizontal page scroll (tables may scroll inside their own container).
2. [ ] Every pointer target ≥ 24×24 px or passes the 24 px circle test.
3. [ ] Tabbing through every screen: focus is always visible and never fully under a sticky header or bottom bar.
4. [ ] Text ≥ 4.5:1 and essential control borders/states/focus rings ≥ 3:1 on **each** dark surface level.
5. [ ] All `input`/`select`/`textarea` compute to ≥ 16 px on phones; zoom is not disabled.
6. [ ] Decimal fields accept `1,5` and `1.5`, reject garbage with a text message, and never silently store 0 or NaN.
7. [ ] Every delete/overwrite is reversible, checked or confirmed (3.3.4).
8. [ ] A failed save keeps the typed data and shows an error; optimistic changes roll back visibly.
9. [ ] Focused inputs and the Save button stay reachable with the on-screen keyboard open (iOS and Android).
10. [ ] Everything works by keyboard only; dialogs trap focus, close on Esc and return focus.

**P1: expected of a good product**

11. [ ] Touch controls ≥ 44 px, primary 48 px, about 8 px apart.
12. [ ] Bottom nav: 3–5 items, icon + short label, no actions, no "More", correct safe-area pattern.
13. [ ] "Saved", errors and result counts are announced (`role="status"` / `role="alert"`).
14. [ ] Undo toasts stay until used or dismissed (or undo is also available elsewhere).
15. [ ] p75 LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1, measured on a production build.
16. [ ] Visible reaction within 100 ms of every tap; skeleton/spinner only for waits over 1 s.
17. [ ] No `type="number"` without a reason; correct `inputmode` and `enterkeyhint`.
18. [ ] No errors while typing; Save stays enabled; double submit prevented.
19. [ ] Submitted values survive a validation error (React 19 form reset).
20. [ ] Drag, swipe and hover-only actions have a tap/click alternative.
21. [ ] Search follows the combobox pattern; tabs follow the tabs pattern.
22. [ ] Every list has distinct empty, loading and error states, with a next action.
23. [ ] Manifest: name, start_url, display, id, 192 + 512 icons, separate maskable, 180 px Apple icon.
24. [ ] Offline: a clear in-app state, no lost input, and a decision on a service-worker offline page.

**P2: polish**

25. [ ] Repeat entry is fast: recents, copy previous day, last-used amount pre-filled.
26. [ ] Numeric columns right-aligned with tabular figures; sticky headers; 40 px rows, optional 32 px.
27. [ ] Ctrl/Cmd+K palette and `?` help; shortcuts shown in tooltips; single-key ones can be turned off.
28. [ ] `color-scheme: dark`; `theme-color` matches the shell; native controls look right.
29. [ ] Manifest screenshots (`wide` + `narrow`) and up to 3 shortcuts for the most frequent actions.
30. [ ] Drafts flushed on `visibilitychange`; `beforeunload` only when there are unsaved changes.
