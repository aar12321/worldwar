# Release audit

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
