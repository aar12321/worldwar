# Release audit

**Audit 2 is at the bottom.** Audit 1 is kept as the starting point.

Audit 1, 23 December 2026, commit `f4bc52e`. Played on the production build (`vite build` + `vite preview`) in Chromium with
software GL at 1440x900 and 390x844, by a player starting with an empty browser profile. Campaigns to month 48 and beyond were
produced headless with the AI in the player's seat and then opened through the real "Import a file" button.

**Not testable here (UNTESTED):** frame rate on a real GPU, real phones, real gamepads, screen readers, how the sound feels on
speakers, two computers on different networks. The container has no GPU: software GL draws the globe at about 4 frames a second,
which says nothing about a player's machine.

| # | Area | Audit 1 | Evidence |
|---|---|---:|---|
| 1 | Core loop and fun | 7 | Plan, Next turn, report, repeat works and always names a next step. A war against Mexico went case, declaration, War Room, battle, line pushed back, with no dead end. The odds shown for one attack disagreed: the country card said a main force wins ~100%, the War Room said ~85% |
| 2 | Controls, camera, game feel | 6 | Keyboard is complete (desks, tabs, palette, undo). No sound and no response while a turn resolves (0.6 s frozen at month 48). Declaring war says it "cannot be undone" and then offers Undo |
| 3 | Difficulty, balance, progression | 8 | Three tiers, guarded by simulation tests. A bot-run Poland (a "Modest start") falls in month 28 on Hard and month 54 on Medium; idle players last about two years on Medium |
| 4 | Levels and content | 8 | 175 nations, 11 scenarios plus the standard world, seven research branches, events, space, blocs |
| 5 | Enemy AI | 8 | 120-month tests hold: 175 nations fall to 129 by month 48, with alliances, wars and peace. Easy never gangs up (tests) |
| 6 | Story and text | 7 | Plain, consistent voice. "1 countries" in the search window, "−0" war bills, "United Sta." on the globe |
| 7 | Art, animation, effects | 6 | Consistent dark look and drawn effects, but a white glare burns out Scandinavia on every European start, badges pile up over Europe at war, Forces cards touch each other, a progress bar strikes through the live date, and victory is a plain table |
| 8 | Music, sound, mix | 1 | There is no audio of any kind in the project |
| 9 | Menus, HUD, tutorial | 6 | Good briefing and advisor. The checklist sends new players to "Declare war" when they cannot pay for it (60 influence, they hold 30) and never mentions building a case. No settings on the main menu. The title text runs under the right-hand card |
| 10 | Performance, memory, load | 7 | Menu in 1.8 s locally; 2.2 MB of script gzipped to about 1.3 MB. A turn is one 582 ms task at month 48. Real frame rate UNTESTED |
| 11 | Bugs, crashes, edge cases | 7 | No crash or page error in any session. 2,000 tests pass, 30 opt-in skipped, 0 fail |
| 12 | Saves, settings, controller | 4 | Save slots can only be opened from inside a running game, so a player who lost cannot reach them. A new game overwrites the only autosave. The crash screen's one remedy is deleting the save. Saves grow from 0.59 MB to 0.99 MB by month 48, so four of them approach the browser's 5 MB limit. Two tabs overwrite each other silently. No controller support |
| 13 | Accessibility | 7 | Text size, contrast, color-blind palette, reduced motion, focus trapping, live announcements. None can be set before a game starts; phone panels are see-through over the map |
| 14 | Code quality and tests | 9 | Type check and lint clean, seeded golden tests. Vite has a critical advisory (dev server only) |
| 15 | Multiplayer and security | 7 | The host checks that every order belongs to its sender's nation; codes are 5 characters. Rooms are open to anyone with the code. Not replayed in this audit, to stay off the live service |

## Audit 2, after the work

Same method and the same limits as Audit 1, as a first-time player starting from an empty profile as Egypt.

| # | Area | Audit 1 | Audit 2 | Evidence |
|---|---|---:|---:|---|
| 1 | Core loop and fun | 7 | 8 | A player who only follows the First steps takes a country by month 8 in five of six test countries and within a year in all six (`firstWar.test.ts`). The country card and War Room now give the same odds (`countryOdds.test.ts`). Winning and losing end in a proper screen |
| 2 | Controls, camera, game feel | 6 | 8 | "Playing the month" shows while a turn resolves, sounds answer actions, undo is offered once and only for its own step, controller works with a simulated pad |
| 3 | Difficulty, balance, progression | 8 | 8 | No rule or number changed. Pinned rule tests (20) and simulation tests (127) pass |
| 4 | Levels and content | 8 | 8 | Unchanged |
| 5 | Enemy AI | 8 | 8 | Unchanged; simulation tests pass |
| 6 | Story and text | 7 | 8 | Plurals, "−0", cut-off country names and the false "cannot be undone" are gone. A crawl of every desk in a 16-year save found no NaN or undefined |
| 7 | Art, animation, effects | 6 | 8 | Glare gone, badges thinned, readable phone panels, victory and defeat screens, all checked on screenshots |
| 8 | Music, sound, mix | 1 | 7 | Original effects and a score that follows peace and war, with four volume controls. Rendered offline with no clipping (peak 0.92). **Nobody has listened to it: UNTESTED on speakers**, so it does not get an 8 |
| 9 | Menus, HUD, tutorial | 6 | 8 | First steps name a beatable neighbor or the army needed. Settings and Load game are on the main menu. Checked at 1440, 1100 and 390 px wide |
| 10 | Performance, memory, load | 7 | 7 | The globe rests when nothing moves (14.9 frames a second against 21 in a small window under software drawing). **Real frame rate UNTESTED**: the container has no graphics card, so the 60 FPS target is not shown to be met |
| 11 | Bugs, crashes, edge cases | 7 | 8 | No page error in any session of this audit, including a 16-year save on two screen sizes. Eight new defects found and fixed (BACKLOG F1 to F8) |
| 12 | Saves, settings, controller | 4 | 8 | Slots, automatic backups and file import from the main menu; compressed; two tabs handled; a crash deletes nothing. 13 tests, and quit and reload checked in the browser. Real pad UNTESTED |
| 13 | Accessibility | 7 | 8 | All options can be set before a game starts, panels are opaque on phones, Escape always closes the top window. Screen readers UNTESTED |
| 14 | Code quality and tests | 9 | 9 | Type check, lint and build clean, no known advisories (`npm audit`) |
| 15 | Multiplayer and security | 7 | 7 | Unchanged. Not played over the live service, which real players may be using. Open rooms remain the owner's call |

**Below the target of 8:** sound (8), performance (10) and multiplayer (15). Each needs something this container does not have: ears, a
graphics card, and a second player on a service that is safe to test. No critical or major bug is known.
