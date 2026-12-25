# Product patterns: food diary, workout log, habit tracker

Researched 2026-12-25 from the vendors' own pages. Goal: find the highest-value UX gaps in this app.

**How far each claim was checked**

- **[P]** The vendor page was opened. It was read through a summarising fetch tool, so check exact wording before quoting it.
- **[X]** Only a search excerpt of the vendor page was seen. Cronometer and Hevy sites refuse automated reading (HTTP 403); MyFitnessPal pages were not opened.
- **[U]** Not verified in a first-party source, or our own judgement.

Many help pages are years old, so labels in the live apps may differ. "App today" lines come from reading this repo's code on the same date.

## 1. Food logging

### Fast flows

- MacroFactor's own benchmark counts actions per task: search 10, multi-add 6, barcode 6, quick add 4. Fitatu scores 9, 8 and 5 on the last three. MacroFactor designed and won this test, so use it as a target, not as neutral proof. [P] [Fastest food logger](https://macrofactor.com/fastest-food-logger/)
- **Last-used portion:** the app remembers the most recent serving of each food, so logging it again needs no typing. [P] [New food logger](https://macrofactor.com/new-food-logger/)
- **Multi-add:** tap "+" on several results, open the plate, adjust quantities, log everything at once. [P] [Multi-add foods](https://help.macrofactorapp.com/en/articles/40-multi-add-foods)
- MyFitnessPal's website does the same with check boxes and one "Add Checked" button. [X] [Quick Log](https://support.myfitnesspal.com/hc/en-us/articles/360032622491-Getting-started-with-Quick-Log)
- **Before typing:** favourites, foods usual for this hour and latest foods are already listed. Results are grouped as history, custom, common, branded. [P] [How to log food](https://help.macrofactorapp.com/en/articles/215-how-to-log-food-in-macrofactor)
- MyFitnessPal fills a "Frequent" list automatically from how often an item is logged. [X] [Recent and Frequent](https://support.myfitnesspal.com/hc/en-us/articles/360032622071-How-the-Recent-and-Frequent-lists-work)
- **Portion units:** Fitatu offers grams, millilitres and household measures (teaspoon, handful, package). [P] [Add a product](https://www.fitatu.com/en/help/how-do-i-add-a-product-or-meal-to-my-diary)
- **After logging:** MacroFactor defaults to "optimize for speed"; the alternative returns to the plate after each food. [P] [Configure logger](https://help.macrofactorapp.com/en/articles/219-how-to-configure-your-food-logger)

### Quick add without a product

- Fitatu: "+" on the meal, "Quick add", type values, save. The entry does not join the user's own products. [P] [What is quick add](https://www.fitatu.com/en/help/what-is-quick-add)
- MacroFactor: optional name, macros in, calories calculated but editable. "Copy to custom" turns the entry into a reusable food. [P] [Quick add](https://help.macrofactorapp.com/en/articles/41-quick-add-calories-and-macros-to-your-food-log)

### Copying and planning

- Fitatu has "Copy to" and "Copy from" on each meal, with any day and meal as the other end. [P] [Copy a meal](https://www.fitatu.com/en/help/can-i-copy-an-entire-meal) It also has "Copy day". [X] [Copy day](https://www.fitatu.com/en/help/what-is-%22copy-day%22-for)
- MacroFactor copies one food, a selection or a day, then pastes to several dates picked on a calendar. [P] [Copy and paste](https://help.macrofactorapp.com/en/articles/95-copy-and-paste)
- MyFitnessPal copies whole meals to a date, not single items or days. [X] [Copy a meal](https://support.myfitnesspal.com/hc/en-us/articles/360032622131-How-do-I-copy-a-meal-from-one-day-to-another)
- Planning ahead is ordinary logging on a future date. [P] [Future days](https://help.macrofactorapp.com/en/articles/51-log-food-to-future-days) No source showed a separate "planned vs eaten" state. [U]

### Remaining macros and averages

- MacroFactor switches between "consumed" and "remaining" for calories and macros, and can show the whole week against targets. [P] [Dashboard](https://help.macrofactorapp.com/en/articles/22-get-to-know-your-dashboard)
- Averages come with a time-span selector. The page does not say how unlogged days are treated. [P] [Weekly averages](https://help.macrofactorapp.com/en/articles/18-view-weekly-nutrition-averages)
- **Vendors disagree on red.** Fitatu turns the bar red over the limit. [P] [Red indicators](https://www.fitatu.com/en/help/why-are-my-calorie-or-macro-indicators-turning-red) MacroFactor never does, because it does not want to judge the user. [P] [Core philosophy](https://macrofactor.com/macrofactors-algorithms-and-core-philosophy/)

### Weight trend

- MacroFactor fills missing days by linear interpolation, then applies a moving average that favours recent weigh-ins. It does not publish the constant. [P] [Weight trend](https://help.macrofactorapp.com/en/articles/21-weight-trend)
- It is explained as signal versus daily noise. Raw weight is a pale line, trend a strong one, and the trend lags behind real change. [P] Same page.
- Published parameters exist in The Hacker's Diet (the method's author, not one of the listed vendors): `T = T_prev + 0.1 × (W − T_prev)`, starting from the first weight. [P] [Daily trend](https://www.fourmilab.ch/hackdiet/www/subsection1_4_1_0_1.html) Its lag is roughly that of a 20-day simple average. [P] [Signal and noise](https://www.fourmilab.ch/hackdiet/e4/signalnoise.html)
- Suggested here: interpolate gaps, then use the 0.1 formula daily. [U] This combines the two sources; neither prescribes the pair.

**App today:** the portion always starts at 100 g. Recents are the last 20 products regardless of meal. Copying works only from yesterday. There is no multi-add, unit choice or quick add. Remaining is shown for kcal only. The weight chart plots raw points. The 30-day kcal average already skips unlogged days.

## 2. Workout logging

### Previous values

- Hevy shows a PREVIOUS value beside each set during a live workout; tapping it fills the set. [X] [Track exercises](https://www.hevyapp.com/features/track-exercises/)
- A setting chooses the source: any workout, or the same routine only. [X] [Previous vs routine values](https://help.hevyapp.com/hc/en-us/articles/34105442929943-Previous-Workout-Values-Vs-Routine-Values-How-to-Adjust-in-Settings)
- MacroFactor Workouts has the same column, with "No Previous" as its empty state. [P] [Log a workout](https://help.macrofactorapp.com/en/articles/310-how-to-log-a-workout)

### Set types and warm-ups

- The shared pattern is to tap the set number and pick a type. Strong offers warm-up, drop set and failure, and warm-ups are "not included in charts or metrics". [P] [Set tags](https://help.strongapp.io/article/166-set-tags)
- MacroFactor offers standard, W, D, M (myo) and F. [P] [Types of sets](https://help.macrofactorapp.com/en/articles/317-logging-different-types-of-sets)
- Hevy makes it a setting: warm-ups can count toward total sets, volume and PRs, and switching it off recalculates history. [X] [Workout settings](https://help.hevyapp.com/hc/en-us/articles/33882110558743-Workout-Settings-Preferences-Timer-Warm-up-calculator-Plate-Calculator-Smart-Superset-Scrolling)

### Rest timer

- Strong: starts when a set is completed, 2:00 by default, own duration per exercise, separate values for warm-up and working sets, full-screen mode with Skip. [P] [Rest timer](https://help.strongapp.io/article/231-rest-timer)
- Hevy: 5 seconds to 5 minutes per exercise, can be off for an exercise. [X] [Rest timer](https://www.hevyapp.com/features/workout-rest-timer/) It notifies when rest ends. [X] [Account settings](https://help.hevyapp.com/hc/en-us/articles/33845807003671-Account-Settings-Preferences-Profile-Information-Adjust-username-password-or-email-address-Notifications)
- Hevy's lock-screen widget shows the timer, current exercise and next set, with ±15 s and skip. [X] [Live Activity](https://help.hevyapp.com/hc/en-us/articles/35649846517399-How-to-Use-Hevy-s-Live-Activity-on-iOS-and-Android)
- Keeping the screen awake was not confirmed for any vendor. [U]

### Changing the workout while training

- Strong: drag an exercise by its name to reorder. [P] [Perform a workout](https://help.strongapp.io/article/229-my-first-workout)
- MacroFactor: "Swap" offers suggested substitutes first, then search. [X] [Cannot perform an exercise](https://help.macrofactorapp.com/en/articles/383-what-should-i-do-if-i-realize-mid-workout-that-i-cannot-perform-an-exercise)
- Supersets: rest starts only after both exercises are done. [P] [Supersets](https://help.macrofactorapp.com/en/articles/321-supersetting-exercises)
- Plate calculator: opened from the weight field, shows plates per side, includes bar weight. A paid feature in Strong. [P] [Plate calculator](https://help.strongapp.io/article/169-plate-calculator)

### Finishing, records, volume

- If the workout differed from its template, Strong offers: update template, values only, both, or keep the original. [P] [Update template](https://help.strongapp.io/article/177-update-template)
- Hevy asks only after structural changes; weights and reps are saved without asking. [X] [Update routine](https://help.hevyapp.com/hc/en-us/articles/38387296276375-Update-Routine-vs-Keep-Original-Routine)
- MacroFactor's summary shows a muscle map, PRs, total volume, duration, and every set still editable. [P] [Log a workout](https://help.macrofactorapp.com/en/articles/310-how-to-log-a-workout)
- Hevy's PRs: heaviest weight, best estimated 1RM, best set volume, best session volume. [X] [PRs explained](https://help.hevyapp.com/hc/en-us/articles/35649367857175-Personal-Records-PRs-and-Set-Records-Explained-How-They-Work-in-the-Hevy-App) They are announced as the set is ticked. [X] [Live PR](https://www.hevyapp.com/features/live-pr/)
- Strong also keeps the best result for each rep count. [P] [Exercise detail](https://help.strongapp.io/article/237-about-exercise-detail)
- Weekly sets per muscle: Hevy counts 1 for a primary muscle and 0.5 for a secondary one, and includes warm-ups in this count. [X] [Sets per muscle group](https://help.hevyapp.com/hc/en-us/articles/44128140257431-How-Does-Sets-per-Muscle-Group-Work)
- MacroFactor shows sets or volume per muscle by week, month, year or all time. [P] [Sets and volume](https://help.macrofactorapp.com/en/articles/343-viewing-sets-and-volume-over-time)

**App today:** new sets are prefilled from the last session, and one "last time" line sits above the table. The timer starts on completion with sound and vibration. It has one global duration, no system notification, and a page reload loses it. There are no set types, so a warm-up counts toward volume. Exercises can be added or removed, not reordered or swapped. PRs (estimated 1RM or heaviest weight) appear only after finishing.

## 3. Habits

### Streaks and forgiveness

- Streaks: completed adds 1, missed resets to 0, skipped keeps the streak unchanged. Any past day can be set to one of the three. [P] [Edit history](https://streaks.app/help/task_edit_history/)
- Days when a task is not due are safe. Pausing records each day as skipped. [P] [Missed days](https://streaks.app/guides/habit-tracker-missed-days/)
- An optional "2-Day Rule" forgives one missed day if the next one is completed. [P] [2-Day Rule](https://streaks.app/help/n-day-rule/)
- Loop: a skip leaves the score unchanged and does not break the streak. [P] [FAQ](https://github.com/iSoron/uhabits/discussions/689)
- Loop adds a habit score that drops gently after a miss: `m = 0.5^(√frequency / 13)`, `score = previous × m + value × (1 − m)`. [P] [Score.kt](https://raw.githubusercontent.com/iSoron/uhabits/dev/uhabits-core/src/commonMain/kotlin/org/isoron/uhabits/core/models/Score.kt) A perfect daily habit reaches about 80%, 96% and 99% after 1, 2 and 3 months. [P] FAQ above. Loop's code is GPL-3.0, so write our own version instead of copying it.

### Weekly targets, partial progress, notes, statistics

- Streaks supports "any 3 days a week"; week-long tasks count successful weeks, not days. [P] [Task frequency](https://streaks.app/help/task-frequency/)
- Loop supports "x times in y days", measurable habits, "at most" limits and notes on dates. [P] [Releases](https://github.com/iSoron/uhabits/releases)
- How either app draws partial completion on its calendar was not confirmed. [U]
- Habit statistics in Streaks: current streak, best streak, completion frequency, for all time, year or month. [P] [Statistics](https://streaks.app/help/statistics/)

### How the heatmap explains itself

- GitHub: click a day to see it, then Shift-click another day for a range of up to one month. [X] [Viewing contributions](https://docs.github.com/en/account-and-profile/how-tos/contribution-settings/viewing-contributions-on-your-profile)
- GitHub publishes a page listing exactly what counts. [P] [Reference](https://docs.github.com/en/account-and-profile/reference/profile-contributions-reference) The docs read here do not describe the colour legend or tooltips. [U]

**App today:** already strong here. It has a per-habit filter, tooltips, a legend, click-to-edit days, chosen weekdays, partial shading and a written streak rule. Missing: skip or pause, "N times a week", notes, per-habit streaks and completion rate over time.

## 4. First run, empty states, data ownership

- Fitatu: basic details, goal, optional activity level, then calculated limits. [P] [Where to start](https://www.fitatu.com/en/help/where-should-i-start-with-fitatu) Cronometer's web guide walks through targets, weight goal and activity. [X] [Web quick start](https://support.cronometer.com/hc/en-us/articles/360021897491-Web-Quick-Start-Guide)
- Strong ships example templates, so the first workout is not a blank page. [P] [Templates](https://help.strongapp.io/article/105-about-templates) Hevy has a free library of 26 programs. [X] [Library](https://www.hevyapp.com/features/gym-workout-routines/)
- No vendor documents its empty-state design in the pages found. [U]

**Export and restore**

- Loop is the best model: full backup, restore through "Import data", and CSV with one file per habit. [P] [FAQ](https://github.com/iSoron/uhabits/discussions/689)
- Strong exports CSV but cannot import it back. [P] [Export](https://help.strongapp.io/article/235-export-workout-data)
- Hevy exports workouts or measurements, and imports CSV only from Strong, with a way to revert. [X] [Import and export](https://help.hevyapp.com/hc/en-us/articles/38001424401943-How-to-Import-Strong-App-CSV-Files-and-Export-Your-Data-in-Hevy)
- MyFitnessPal's export is paid: a ZIP of CSV files sent by email. [X] [Export](https://support.myfitnesspal.com/hc/en-us/articles/360032273352-Export-your-nutrition-progress-and-exercise-data)

**App today:** a complete JSON export, but no way to load it back. All data sits in one local database, so restore matters more here than in a cloud app.

## 5. Desktop web versions

- **Keyboard:** Cronometer opens food search with Ctrl-Enter or Alt-A. [X] [Crono-Hacks](https://support.cronometer.com/hc/en-us/articles/360020618211-Crono-Hacks-for-Power-Users) Tab picks the top hit and moves to amount, Tab again to unit, Enter adds. [X] [Shortcut keys (vendor forum)](https://forums.cronometer.com/discussion/1805/shortcut-keys)
- Its users have asked for arrow keys in the results list. [X] [Forum request](https://forums.cronometer.com/discussion/2539/food-search-selection-and-arrow-keys-functionality)
- **Bulk edit:** Shift-click several entries, then right-click to copy, delete or make a recipe; drag entries between meals. [X] [Edit diary entries](https://support.cronometer.com/hc/en-us/articles/360018031812-Edit-Diary-Entries)
- **Bigger views:** Hevy sells its web app as a large-screen view for planning routines and reviewing progress. [X] [Home page](https://www.hevyapp.com/)
- **Reports and export:** Cronometer exports CSV by date range from account settings. [X] [Account settings](https://support.cronometer.com/hc/en-us/articles/360018760151-Account-Settings)

**App today:** Enter already works in food search, portions and sets. There are no global shortcuts, arrow-key selection in results, or multi-select.

## 6. Ranked gaps

Value and effort are our judgement [U], based on the current code. H/M/L = high/medium/low; S/M/L = small/medium/large. Order weighs value against effort.

| # | Gap | Value | Effort | Proven by |
| --- | --- | --- | --- | --- |
| 1 | Start the portion at the last-used amount, and add recents with one tap | H | S | MacroFactor |
| 2 | Quick add of kcal and macros without a product | H | S | Fitatu, MacroFactor |
| 3 | Previous result beside each set, tap to fill | H | S | Hevy, MacroFactor |
| 4 | Weight trend line plus weekly rate, raw points kept pale | H | S | MacroFactor |
| 5 | Restore from the JSON export, with preview and confirmation | H | M | Loop |
| 6 | Set types; warm-ups excluded from volume and PRs | H | M | Strong, Hevy |
| 7 | Rest time per exercise, timer survives reload, system notification | H | M | Strong, Hevy |
| 8 | Skip or pause a habit without breaking the streak | H | M | Streaks, Loop |
| 9 | Multi-add: pick several foods, adjust, log once | H | M | MacroFactor, MyFitnessPal |
| 10 | Reorder and swap exercises during a workout | H | M | Strong, MacroFactor |
| 11 | Units such as piece, spoon, package | H | M | Fitatu |
| 12 | Recents ranked by meal or time of day | M | S | MacroFactor |
| 13 | Consumed/remaining switch for all macros | M | S | MacroFactor |
| 14 | Weekly sets per muscle group | M | S | Hevy, MacroFactor |
| 15 | Desktop shortcuts and arrow keys in food search | M | S | Cronometer (shortcuts; arrow keys only requested) |
| 16 | Copy a meal or day to or from any date | M | M | Fitatu, MacroFactor |
| 17 | "N times a week" habits with streaks in weeks | M | M | Streaks, Loop |
| 18 | Habit detail: own streaks, completion rate, score | M | M | Streaks, Loop |
| 19 | Offer to update the plan after a changed workout | M | M | Strong, Hevy |
| 20 | First-run setup: goal, calculated targets, starter plan | M | M | Fitatu, Cronometer, Strong |

**Left out on purpose:** plate calculator, supersets, live PR alerts, habit notes, CSV export and bulk diary edit. All are proven by a vendor above, but matter less for one user than the 20 rows.

**Also worth doing [U]:** an "Undo" action when a diary entry is deleted. It currently disappears at once, and no vendor page confirming this pattern was found.
