# Decisions

The GAME section of the brief was blank. These are assumptions read from the repository; correct any of them and the work follows.

| Item | Assumed |
|---|---|
| Name, genre | Worlds of Others, grand strategy, turn based with an optional live mode |
| Engine | TypeScript, React 19, three.js globe, Vite; no game engine |
| Platforms, target | Desktop and phone browsers. 60 FPS on a mid-range laptop, 30 on a phone |
| Core fun | Grow one real country into the owner of the whole world by diplomacy, industry and well-timed wars |
| Quality to match | Civilization, Hearts of Iron and Polytopia for readability |
| Never change | The rules and balance pinned by the golden tests, plain-words writing, the no-login start, saves from older versions |

## Log
1. Documents sit at the repository root as the brief names them; `docs/audit/AUDIT.md` stays as history.
2. No engine rule or golden hash changes unless a bug needs it: interface, saves, sound and input come first.
3. Online play was not exercised against the live Supabase project, which players may be using.
4. All sound is original: effects and score are synthesized in the browser from code in `src/audio`. No audio files, no licenses to track.
5. Added one dependency, `fflate` (MIT), to compress save slots and backups. The live autosave keeps its old format, so older saves open.
6. Backups are taken every quarter of game time and whenever a campaign is about to be replaced; the oldest are dropped first.
7. With two tabs open on one game, the newer tab owns the save. The older one says so and offers to take over.
8. The crash screen offers a copy of the save as a file and no longer deletes anything.
9. The globe redraws at 15 frames a second when only dashed lines move and 3 when nothing does; any input or animation returns it to full speed.
10. Controller layout: stick or D-pad moves focus, right stick turns the globe, bumpers change desk, X ends the month, Y picks the country in view.
11. The First steps judge a war by the same forecast the War Room shows, and call 60% good enough for a first fight.
12. A blocked step does not hold up the First steps: research that is more than three months away keeps its advice and the next step leads.
