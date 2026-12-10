# Ramupod Habit Tracker

Habit Tracker is a browser-based tool for tracking personal habits and reviewing progress over time. The default flow opens Today, where users can check off simple habits with one action or log a value. Templates and onboarding are optional. The workspace is available in English and Indonesian.

## Product references

| Reference            | Pattern                                                                                                                                                                     | Ramupod decision                                                                   |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Loop Habit Tracker   | Flexible schedules, per-habit reminders, and portable local data. [Publisher listing](https://play.google.com/store/apps/details?hl=en_US&id=org.isoron.uhabits)            | Keep check-ins local and offer both a restorable backup and CSV.                   |
| Habitify             | Free and paid plans differ in habit and reminder limits. [Plan details](https://intercom.help/habitify-app/en/articles/6113487-explore-habitify-plans-free-plus-and-pro)    | Make local habit creation and reminders available in the base tool.                |
| Streaks              | Quick task completion, scheduled tasks, and rest days. [Streaks](https://streaks.app/)                                                                                      | Give each binary habit a single action and display rest days explicitly.           |
| Habitica             | Habits and Dailies are distinct task types in a role-playing system. [Habitica FAQ](https://habitica.com/static/faq)                                                        | Keep optional challenges and milestones private and preserve their completed days. |
| Everyday             | A compact grid shows daily progress with current and longest streaks. [Publisher listing](https://apps.apple.com/us/app/everyday-habit-tracker/id1394150432)                | Give the weekly matrix daily status and use the annual grid for longer trends.     |
| Productive           | Habit templates, challenges, statistics, and reminders. [Productive](https://productiveapp.io/)                                                                             | Offer starters and personal challenges without adding steps to Today.              |
| TickTick             | Habits can appear as events in the calendar. [TickTick Help](https://help.ticktick.com/articles/7055792921664028672)                                                        | Navigate from calendar entries to a dated check-in.                                |
| Notion               | A community template combines an automatically created checklist with a calendar. [Template listing](https://www.notion.com/templates/habits-and-goals-tracker)             | Generate each day's checklist from versioned habit plans.                          |
| GitHub contributions | Date-level detail opens from a grid cell. [GitHub Docs](https://docs.github.com/en/account-and-profile/how-tos/contribution-settings/viewing-contributions-on-your-profile) | Give each annual cell a date and status label and make it selectable.              |
| JellyKit             | Browser utilities emphasize local processing and immediate access. [JellyKit](https://jellykit.site/)                                                                       | Open the tracker directly and make onboarding skippable.                           |
| Delphi Tools         | A collection of utilities published for the browser and other environments. [Project page](https://rmv.fyi/projects/delphitools/)                                           | Use the existing Ramupod catalog, tool shell, and navigation.                      |

Pressing a single check-in control lowers the effort of daily tracking. Scheduled rest, explicit skips, open days, and missed check-ins have different meanings, so they each have a label. Browser storage avoids requiring an account and makes exporting backups important. Reminders can surface while the workspace is open. Closed-tab delivery would require a separate browser or calendar mechanism.

## Dates, schedules, and metrics

- Check-ins are keyed by calendar date in the chosen tracking timezone. Changing the timezone changes the current tracking date while previously recorded date keys stay stable. Calendar arithmetic traverses calendar days across daylight saving time and leap years.
- Schedule, target, and activation changes take effect on their selected date. Older days retain the rules in effect on those dates. Earlier check-ins can be edited and derived metrics update from the changed records.
- A fixed streak counts consecutive successful scheduled opportunities. Rest, skipped days, pauses, vacations, and an unfinished current day are neutral. A past scheduled day with no check-in, or a recorded miss, breaks the active streak. Limit and avoidance habits require a recorded check-in to succeed.
- Weekly and monthly goals count successful eligible days within the period against the configured frequency. An open period can count as soon as the target is met. A closed period scores a miss when the same plan covered it and there were enough opportunities to meet the target. Changing between day-, week-, and month-based goals starts a streak in the new unit.
- Consistency divides successful opportunities by scored opportunities. Fixed schedules use check-ins and flexible schedules use goal periods. Today displays flexible targets separately from fixed checklist totals. The monthly calendar and annual heatmap show recorded flexible check-ins on their dates.

## Storage, reminders, and export

IndexedDB stores a versioned workspace per browser profile and origin. Saves are serialized, and conflicting changes in another tab trigger a recovery message. JSON backup preserves the workspace and is validated before replacing it. CSV exports check-ins. Progress cards and the annual PNG are generated locally. Progress cards default to hiding personal habit names and omit reflection text.

The duration editor links to Ramupod's Pomodoro, Timer, and Stopwatch. Log the elapsed minutes manually after a session. Reminder settings cover habits, the daily check-in, and the weekly review, with snooze in the open workspace. Browser notification delivery, calendar integration, and optional cross-device sync belong in a later phase.

## Performance validation

The automated workload aggregates 45 habits across 1,461 days. It took about 0.87 seconds in a full local test run. This measures the computation in Node, while browser interaction is covered by a separate smoke run. Today derives a short date window and memoizes streaks, and Calendar, Insights, Settings, and the sharing panel load on demand. A workspace currently uses one IndexedDB record. The workload provides a baseline for deciding when per-record indexes or incremental historical totals would improve performance.
