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
