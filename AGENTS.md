<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Working together (shared by every assistant)
This file is the shared rulebook for Claude, ChatGPT/Codex and Lovable; `roadmap.md` is the handover log between them (one numbered section per feature, written in Norwegian). Read both before changing anything.

### Workflow
1. Start from the latest `main`. Mattias runs "Pull origin" in GitHub Desktop first; the Mac folder `Documents/ChatGPT/chess/puzzle-mate-journey-Elo2000` (the clone GitHub Desktop commits from) is the working copy all assistants share, so read the current files there instead of trusting an older copy.
2. Make the change in that folder. An assistant that cannot write to it hands over whole files with full paths, never excerpts.
3. Before calling it done: `bunx tsc --noEmit`, `bunx vitest run`, `bun run build`. Say plainly what was tested and what was not — including when the checks could not be run at all.
4. Add a numbered section to `roadmap.md`, and update this file when the architecture changes.
5. Suggest a short Norwegian commit name (e.g. «Turnering mot bots»). One feature per commit.
6. Mattias commits and pushes in GitHub Desktop, Lovable picks the commit up, and he clicks Publish in Lovable. Assistants do not push.

### Rules
- Never force-push or rewrite pushed history (see the Lovable note above).
- Do not commit `bun.lock`; change `package.json` only — Lovable updates the lockfile.
- Do not edit files Lovable generates: `src/integrations/supabase/types.ts` and the existing files in `drizzle/migrations/` and `supabase/migrations/`.
- New routes: `src/routeTree.gen.ts` is regenerated when the dev server starts (`bun run dev`); include it in the commit.
- Database changes and edge functions: put the SQL/code in the repo and give Mattias a text to paste into the Lovable chat, so Lovable runs the migration or deploys the function.
- API keys live only in Lovable Secrets. Never ask for keys or passwords in chat, and never use credentials pasted there.
- Pure logic goes in `src/lib` with tests alongside; components only render what the logic says.
- Never delete or move a file without naming it in the hand-over.
- Do not change an existing rule in this file as a side effect of other work — propose the change and say why.

### Product principles
- The player is a child (11). Characters are always marked as Goblin-world characters and never presented as real people; no location sharing; daily caps on every reward.
- All UI text is Norwegian. Mike speaks English only.
- Mike's ElevenLabs voice is used only in Ring Mike and in Mike Skolen (lessons, master games, training games, exam); ladder, free play, tournament, rival and friend games are text-only.
- Chess advice comes from engine facts, never from a model's guess.
- Coins are earned three ways – solving puzzles, beating opponents and winning tournaments (`src/lib/economy.ts`, `tour.ts`) – plus the daily chest. Repeating something already solved pays nothing.
- It is one game: the 3D world is the home and the only menu. Monsters and other challengers meet the player in the world; houses lead to what we have built (school, ladder, tournaments, cinema …).

## Architecture rules
- Personal progress stores are built with `createSyncedStore` in `src/lib/cloud-sync.ts`: server table `user_state` (one row per store, optimistic revision via `save_user_state`, conflict merge in pure `sync-merge.ts`) plus a per-user device cache; writes are ignored until an approved user is hydrated — fail-closed and no blind overwrites.
- Route chunks load lazily, so a synced store may be created after the user was activated: `createSyncedStore` then hydrates it at once from the rows fetched at activation (`lastRows`) plus the device cache (`hydrateStore`) – never read or write a store that is still at defaults.
- The game is the world: `GameShell` (in AuthGate) mounts the 3D world once (`components/world/WorldMount.tsx`) and keeps it alive; `/` shows it, and every other route opens on top of it as the inside of a house with one bar (`← Landsbyen`, the house's name, coins). There is no side menu, no bottom bar and no dashboard – a new page must be given a place in the world (`ROUTES` + a card in `world-game.ts`; a test fails otherwise). The level model is `src/lib/world.ts` (seven regions = the seven school classes; gyms = ladder bosses by rating, arenas, Skyggen, the exam gate). Rivals are pure rules in `src/lib/rivals.ts` (fixed cast = Rivalboken, encounters, requests, rematches, rating drift, Skyggen) with the synced store `rivals-store.ts`; their games run in /parti as `opp=rival:<id>&enc=` / `opp=shadow:<n>`, rated like the ladder but never touching `beaten`. Rivals are always marked as Goblin-world characters (👾) – never presented as real people, and kept apart from real friends.
- Access is a closed allowlist (`approved_players`, no client writes, signup disabled) checked by `AuthGate` in __root; only /innlogging and /tilbakestill-passord render without it — RLS is the real boundary, the gate is UX.
- Stockfish runs as the lite single-threaded WASM build from `public/stockfish/` in a Web Worker (`src/lib/engine.ts`) — works without cross-origin isolation headers and stays small for phones.
- Coach explanations are built only from Stockfish facts in `src/lib/coach.ts`; LLM rephrasing and TTS plug in through `src/lib/coach-hooks.ts` (disabled flags) — keeps advice truthful.
- Puzzles use the Lichess puzzle CSV format; import larger sets with `parseLichessCsv` into `src/data/puzzles.json` — one data format end to end.
- Home and win scenes use the reusable CSS/image ChampAvatarScene; load the procedural Hero3D only after an image fails, behind ClientOnly, and retain lazy 3D boss intros — keeps the normal home free of Three.js and the board 2D.
- Pure game rules (Elo, XP, levels, streak) live in `src/lib/rules.ts` with tests in `src/lib/rules.test.ts`.
- All decorative scenes share procedural geometry and stone textures through `stone.tsx`, `GoblinKnight.tsx` and `shared.tsx`; merged static geometry and CSS-derived scene tokens keep mobile draw calls low and the visual identity consistent.
- Coach voice uses the selected Magnus/Hikaru profile via shared CoachAvatar/CoachBubble (head-cropped portraits, neutral fallback); PlayerAvatar is the player's own hero image. Post-game CoachDebrief only judges the engine PV move vs. the game move (pure `src/lib/debrief.ts`) — keeps feedback truthful.
- All content routes render inside `GameShell`'s interior frame (`.game-interior` + `.game-bar`); global semantic tokens and shared Button variants keep presentation consistent without coupling game logic to layout. Settings that used to sit in the side menu (sound, theme, sync status, sign out) are the `settings` sheet, opened from «Huset mitt».
- Daily coach selection and approved facts live in a browser-safe pure module with rule tests; a same-day session-only ladder-win notification supports contextual praise without changing saved progress.
- Virtual trainer profiles, curated advice and chess.js-verified exercises live in pure `src/lib/trainer.ts` (tests alongside); choice and per-day sessions persist in a separate versioned key via `trainer-store.ts` — keeps main progress untouched.
- Adaptive trainer bank is a compact local JSON of selected CC0 Lichess puzzles (`src/data/trainer-bank.json`), with the skill model, selection and repetition as pure functions in `src/lib/adaptive.ts` (tests alongside) and state in versioned `goblin-chess.trainer.v2` migrated from v1 — no runtime API, testable rules, progress untouched.
- Light/dark theme: `.dark`/`.light` class on <html> set by an inline head script before paint from `src/lib/theme.ts` (own localStorage key, default dark); light values only override semantic tokens in `:root.light` — no filters, no per-component colors.
- Real club tournaments (dates for the school's tournament week) are pure rules in `src/lib/tournament.ts` (tests alongside) with their own synced store `tournament-store.ts`; external results never touch progress/rating/XP. Bot tournaments (/turnering) are pure rules in `src/lib/tour.ts` (field from `tour-bots.ts`, Swiss pairing, Elo-simulated boards with staggered reveals, standings with Buchholz, prizes; tests alongside) with the synced store `tour-store.ts`; Tobias's own games run in /parti (`opp=tour:<id>&tour=&round=`) and count on rating/XP like the ladder, never on the ladder's `beaten`.
- Home-screen game loop is pure: `src/lib/quests.ts` (three daily quests from `Progress.dayStats` + daily puzzles, level titles) and `src/lib/mike.ts` (Mike's deterministic English lines by mood) with tests; `src/components/Mike.tsx` is the SVG avatar. Mike is the only voice that speaks English; all UI stays Norwegian. `VITE_LOCAL_DEV=1` with `vite dev` runs the app without Supabase (device-only saves) — never active in production builds.
- Collection, chest, avatar and celebrations are pure modules with tests: `collection.ts` (motifs from Lichess themes), `chest.ts` (seeded variable reward, once per day), `avatar.ts` (parts catalogue, buy/equip), `celebrate.ts` (queue consumed by `<Celebrations/>` in GameShell). Progress fields `motifs`, `coins`, `chests`, `avatar`, `avatarOwned` default via `migrate`. Mike's LLM path is `mike-brain.ts`: system prompt + real-number context → Ollama, with `offlineMike` as the always-available fallback; the model never gets to invent results. SVG components use `useId()` for gradient/filter ids — shared ids break when a hidden copy exists.
- `MikeCompanion` is the one way Mike appears inside a feature (game, training game, tournament day, trainer page). Pure helpers in `mike-game.ts`: `gameReaction` (deterministic, never names a move), context builders, and `MODE_RULES` appended to the system prompt per mode so the LLM cannot hint moves in a rated game. Keep the trainer profiles (Magnus/Hikaru) as the teaching voice and Mike as the companion voice.
- Real games: `games-import.ts` parses chess.com (month JSON + PGN) and Lichess (ndjson) into `ImportedGame` (SAN moves only, capped at 40 in `Progress.importedGames`); analysis reuses `analyseGame`. `notebook.ts` turns engine facts into `LessonId`s and keeps `Progress.notebook` (30 entries + pattern counters) — Mike's long-term memory of Tobias, fed into `mikeContext`. Never infer lessons from anything but engine facts.
- Bots: every bot move goes through `bot.ts` → Maia 3 (`maia.ts`, own encoder: 64×12 tokens, mirrored for Black, 4352-move vocab generated in code, sampling with rating-dependent temperature) when loaded and >8 pieces, else Stockfish at UCI_Elo. The model and worker live in `public/maia3`, `public/maia-worker.js`, `public/ort` (onnxruntime-web, MIT). Maia 3 weights come from the CSSLab maia-platform repo; the platform code is GPL so nothing from it is copied.
- Player avatar: `avatar.ts` is the catalogue + unlock rules (free/coins/level/streak/beat/motifs/wins/games), `PlayerAvatar.tsx` renders Avataaars with the vendored DiceBear core (`src/vendor/dicebear`, MIT; design free for commercial use) — no network, no npm dependency. `Progress.avatar` keys are PartKey ids, `avatarName` is the display name.

- **Contract between the game and the 3D file.** `src/data/bondelandsbyen.html` is a self-contained WebGL 2 scene loaded as a lazy, same-origin srcdoc. It owns graphics, movement, its own mini-games (lessons, friendly games, shop, building plot, the forest adventure) and nothing else. Everything that is a rule of Goblin Chess comes through the host port on the iframe element (`goblinVillage`): `world()` returns the snapshot from pure `src/lib/world-game.ts` (HUD, today's cards, the cards of each house, the challengers in the level, the seven levels), `act(id)` reports a tap (ids are checked by `actionOf`; unknown ids do nothing), `go(key)` opens a known route, `getItem/setItem` save the adventure keys through the guarded `villagePort` (`Progress.village` + the shared `coins`), `reply(fen, level)` gets a friendly move from `botMove` (Maia 3 / Stockfish), `watch(id)` opens a class-checked clip, `failed()` reports that 3D could not start. The app calls `window.goblinWorld.sync()` in the scene whenever the player's numbers changed in a house and `pause(on)` while a house is open. Never compute rewards, unlocks, ratings or destinations inside the HTML, and never add a second menu there; change graphics freely. If 3D cannot start, `WorldFallback` shows the same snapshot as a plain list. Keep the standalone file working (it uses local storage and links out). Refresh the HTML catalogue when `gotham.ts` changes.
- The playable 3D character is selected with chooseHero in WorldMount.tsx. Keep villageHeroOf and withVillageHero in src/lib/village.ts aligned with the free Mike and Fluffy portraits in Avatarverkstedet. Custom portraits stay separate. In the standalone world the choice is stored with the town save. Both characters share movement rules, equipment and rewards. Mike remains the coach.
