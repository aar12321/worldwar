# Backlog, by player impact

Status: `[ ]` open, `[x]` done and checked, `[~]` done but part is UNTESTED (says which).

## 1. Crashes and lost saves
- [x] S1 Save slots and files can be opened from the main menu
- [x] S2 A new game, a loss or a crash never destroys the last campaign: automatic backups, and recovery on the crash screen
- [x] S3 Slots and backups are compressed, so a long campaign cannot fill the browser's storage
- [x] S4 Two tabs with the same game: the older one says so instead of overwriting
- [x] S5 Replace the browser's own pop-up when starting over a saved game

## 2. Core gameplay
- [x] C1 The country card and the War Room show the same odds for the same force
- [x] C2 "Declare war" says what is true about undoing it
- [x] C3 At war, "Plan an attack" is the main button

## 3. Performance
- [x] P1 Show that a turn is resolving instead of freezing without a word
- [~] P2 Do not redraw an unchanged globe (frame rate on a real graphics card UNTESTED)

## 4. Onboarding
- [x] O1 First steps teach the real way into a war: build a case, then declare
- [x] O2 Settings on the main menu

## 5. Polish
- [~] A1 Sound effects, music, volume controls (the mix was measured, never heard: UNTESTED on speakers)
- [~] A2 Controller support (UNTESTED with a real pad)
- [x] V1 Globe glare
- [x] V2 Badges piling up on the globe, and cut-off names
- [x] V3 Live date struck through by the month bar
- [x] V4 Forces cards touching
- [x] V5 Main menu title under the card
- [x] V6 Phone panels too see-through
- [x] V7 Victory and defeat deserve a moment
- [x] V8 "1 countries", "−0"
- [x] V9 Undo offered twice, covering buttons
- [x] D1 Vite advisory

## 6. Found while fixing and in the second audit
- [x] F1 Undo after a turn-mode battle could hand the battle back; the undo history now ends at a fight
- [x] F2 An old Undo message could take back a newer order; it now acts only on its own
- [x] F3 The First steps led most new players into a war with a 0% chance: only 13 of 175 countries were pointed at a neighbor they could beat. They now use the War Room's odds or say how many divisions are missing (`firstWar.test.ts` plays six countries by the guide alone)
- [x] F4 The First steps stopped at "Research" for about 20 months in countries without a university
- [x] F5 The countdown on a case said "1 month" twice
- [x] F6 Escape did nothing on the opening help window when the Briefing had taken the keyboard
- [x] F7 The 4x speed button ran off the screen in windows about 1100 px wide
- [x] F8 "Goods +0.0" was shown as a warning; Cyprus "belonged to Cyprus"

## 7. Open
- [ ] N1 The Diplomacy desk works out every nation's strength when it opens: about 0.45 s of script on the slow test machine at year 16
- [ ] N2 Room codes are 5 characters and rooms are open to whoever has one (see NEEDS_OWNER.md)
