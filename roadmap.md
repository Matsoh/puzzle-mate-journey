# Premium UI redesign
- [x] Apply shared modern tokens, typography and navigation on every route.
- [x] Redesign overview, coach portraits, ladder, free play and progress.
- [x] Refine puzzle, game, result and review presentation without changing logic.
- [x] Verify all routes, controls and existing tests without altering saved progress; do not publish.

# Goblin visual update
- [x] Rename coach and replace avatar with goblin knight.
- [x] Build shared procedural stone knight, textures and mossy scene elements.
- [x] Update home, boss intro and victory with forest lighting and rear-up animation.
- [x] Apply goblin theme and regenerate install icons; refresh PWA cache.
- [x] Verify desktop/mobile scenes and existing chess flows.

# Daily coach additions
- [x] Add optional portrait with SVG fallback to shared coach avatar.
- [x] Add deterministic context-aware daily peptalk and next goal.
- [x] Add daily rotation of the ten approved chess facts.
- [x] Test daily rules and verify portrait fallback and mobile/desktop home.

# Animated champion scene
- [x] Add reusable image-based avatar scene with tilt, particles and replayable celebration.
- [x] Replace home and win scenes; update round portrait and offline cache.
- [x] Verify real missing-image fallback and replay; verify desktop/mobile image layout.
- [x] Connect the uploaded PNG background and transparent avatar; verify the actual home scene on desktop and mobile.
# Virtuell trener (fase 1)
- [x] /trener med Magnus-/Hikaru-inspirert profil, lagret valg, råd, øvelser og kilder.
- [x] Dagens økt på oversikten med pusler, øvelse, refleksjon og kort økt; XP én gang.
- [x] Verifiser øvelser med chess.js, tester og preview mobil/desktop.

# Mål-tekst og avatar-etikett
- [x] Fjern beregnet "X ratingpoeng til målet på 2000" på hjem og erstatt med "Målet ditt: 2000 i klubb/FIDE" + kort forklaring.
- [x] Samme rammeverk på Fremgang: målkort og graflinje merket "2000" i stedet for "MÅL 2000"; peptalkens neste-mål ikke lenger poengregning.
- [x] Sidebar: "Din trener" → "Din avatar".
- [x] Tester og preview verifisert desktop/mobil; lagret fremgang urørt, ikke publisert.

# Adaptiv trener (fase 2)
- [x] 72 Lichess-oppgaver (CC0) i 8 temaer × 3 nivåer, validert med chess.js; intro-oppgaver som gjensyn.
- [x] Ferdighetsmodell per trener+tema, nivåvalg, nivåtest, repetisjon, ærlig utbrukt-melding.
- [x] Dagens økt bruker samme motor, fast per dato/profil; lagring v2 med migrering; ingen XP for oppgaver.
- [x] Tester + nettlesersjekk (mobil/desktop).

# Browser QA: DOM nesting fix
- [x] Wrap the daily-session label in a div and make the coach/player avatar root an inline-flex span.
- [x] Reproduce the old warning, then verify no nesting or hydration errors on any route, desktop and mobile.

## Turneringsforberedelse (okt 2026)
- [ ] Bygg om /turnering til forberedelse: åpningsplan, åpningsdrill, taktikk, sluttspill, treningsparti med trenerhjelp
- [ ] Bruk offentlige Lichess-filer (raw, ingen konto/connector); Listudy kun inspirasjon; enkel tekst

- [x] Bot never moved in clocked games (clock tick restarted bot turn); engine timeout/restart + Prøv igjen; clock frozen on engine error

# Spillforside og Mike (steg 1)
- [x] Ny forside: Mike med replikk, stor XP-stolpe med nivåtittel, «Spill mot …»-knapp, dagens tre oppdrag (5 oppgaver, spill ett parti, vinn ett parti) med +40 XP bonus én gang per dag.
- [x] Navigasjon ned til Hjem/Spill/Oppgaver/Fremgang + «Mer» (fritt parti, treningsparti, trener, turnering, innstillinger); forklaringstekster fjernet.
- [x] Mike tegnet som SVG fra filtfiguren (chill/happy/think/shock/sleep); engelske, tørre replikker i src/lib/mike.ts som senere kan byttes mot en lokal LLM.
- [x] Dev-modus uten innlogging (VITE_LOCAL_DEV=1, kun `vite dev`); tester for oppdrag, nivåtitler og Mike.

# Monsterboken, kiste, verksted og Mike-chat (steg 2)
- [x] Monsterboken (/samling): 36 taktiske motiver i fire sjeldenheter låses opp fra løste oppgaver; beseirede motstandere. Feiring når nytt motiv finnes.
- [x] Feiring: fullskjerm ved nytt nivå (tittel + Mike), nye merker, kiste. Konfetti og lyd.
- [x] Skattekisten: alle tre oppdrag → én kiste per dag med variabel belønning (70/25/5 %, streak øker oddsen). Mynter i Progress.
- [x] Monsterverkstedet (/avatar): egen filt-monster-avatar i seks deler, gratis grunndeler, resten kjøpes for mynter. Avataren vises overalt.
- [x] Snakk med Mike (/mike): systemprompt, kontekst med ekte tall, Ollama lokalt med innebygd reserve. Innstillinger for adresse/modell. README-oppsett.
- [x] Nav: Samling erstatter Fremgang i hovedmenyen; Mike, verksted og Fremgang under Mer.

# Mike ved brettet (steg 3)
- [x] MikeCompanion: Mike med live-replikk + «Spør Mike»-minichat med sidens kontekst, i parti, treningsparti, turneringsdag og trenersiden.
- [x] Regler per modus: i parti aldri trekkhint (bare vaner og ro); i treningsparti hint tillatt; etter parti kommenterer Mike motorens fakta; turneringsdag = ringside-coach.
- [x] Deterministiske reaksjoner uten nett (slag, sjakk, materiell, klokke, milepæler) og introreplikk per motstander. Tester.

# Forberedelse (forenklet turnering)
- [x] «På turneringsdagen» og turneringsoppsett (navn, dato, runder, tidskontroll) fjernet. Siden heter Forberedelse: Mike + åpninger (trykkbare kort, én hvit + én/to svart) + kjapp økt + taktikk/sluttspill + treningsparti.

# Mine partier og Mikes notatbok
- [x] /partier: hent ekte partier fra chess.com og Lichess (offentlige API-er, kun brukernavn), liste, Stockfish-analyse, Mike-gjennomgang + trenerens gjennomgang. +25 XP per parti første gang; teller som dagens parti-oppdrag.
- [x] Mikes notatbok: motorfakta → lærdommer (hengende brikker, tillot/oversett matt, åpning, sluttspill, taktikk). Mønstre telles over tid, vises på /partier og gis Mike som kontekst; Mike nevner det på forsiden annenhver dag.

# Ekte motstandere (Maia 3)
- [x] Maia 3 (human-like nevralt nett, ONNX 44 MB, caches i IndexedDB) velger botenes trekk i stigen, fritt parti og treningsparti, betinget på botens og Tobias' rating. Stockfish tar over i sluttspill (≤ 8 brikker) og som reserve.
- [x] Menneskelig tidsbruk for svake boter: lange pauser på opplagte trekk, blitzing i vanskelige stillinger, tidsnød-spiral.
- [x] Nedlastingsknapp på stigen/i parti; egen worker (public/maia-worker.js) + vendored onnxruntime-web (MIT). Koding testet; e2e i Chromium.

# Mike er treneren (feedback fra Tobias)
- [x] Magnus/Hikaru fjernet. Én trener: Mike, med alle 8 temaer (72 oppgaver), alle grunnøvelser og samlede råd. Gammel treningshistorikk flettes inn (trainer v3).
- [x] Mikes personlighet skrevet om: ører (ikke horn!), sydd av Tobias, hans egen, elsker sjakk, vil se Tobias nå 2000 og vil at han spiller her. Trenerprinsipper i prompten (sjakk/slag/trusler, kandidattrekk, dårligste brikke, sluttspillregler). Mikes ansikt følger det han sier.
- [x] Bondebytte i parti: velg brikke (som chess.com), aldri automatisk dronning.

# Avatar (Snapchat-stil) og opplåsing
- [x] Egen fane «Avatar»: Avataaars-figur (Pablo Stanley, gratis) rendret lokalt med DiceBear (MIT, vendored i src/vendor/dicebear). 128 deler i 11 kategorier.
- [x] Opplåsing ved å spille: gratis grunndeler, mynter fra kisten, nivå, dager på rad, slåtte motstandere, motiver, seire, partier. «Neste du kan låse opp» som mål.
- [x] Avatarnavn kan endres (vises i meny og Mer). Monsterboken ligger under Avatar og i Mer. Mikes monster-avatar fjernet fra spillerens profil.

## Steg 13 – Partianalyse som chess.com
- `reviewGame` i src/lib/coach.ts: hvert trekk (begge sider) klassifiseres – briljant/flott/best/utmerket/bra/teori/unøyaktig/feil/bom/tabbe – etter tap i vinnsjanse mot motorens beste trekk. Nøyaktighet per side (Lichess-formel), telling per klasse, og de 3 viktigste feilene (samme `Mistake[]` som før, så CoachDebrief/notatboken er uendret).
- Teori = trekkrekken er et prefiks av en linje i src/data/openings.ts (første 16 halvtrekk).
- `Board` har fått `badges` (via react-chessboard `squareRenderer`); `GameReview.tsx` viser evalbar, merke på brettet, grønn pil til beste trekk ved feil, trekkliste med merker, bla-knapper og tabell.
- Brukes i parti, treningsparti og Mine partier (importerte partier).

## Steg 14 – Mike Skolen
- «Treningsparti» og «Trening med Mike» er slått sammen til én side: **Mike Skolen** (/trener). /treningsparti finnes fortsatt som selve partiet, men er ute av menyen.
- Dagens timeplan (src/lib/school.ts): tre leksjoner om dagen – adaptiv oppgave, treningsparti (≥10 halvtrekk) og grunnoppgave – +15 XP hver, +40 XP bonus når alle tre er gjort samme dag. Betales én gang per dag via `credits` (`school:<dag>:<leksjon>`), og teller skoledager.
- Treningsparti startes fra skolen i tre nivåer (Lett/Jevn/Tøff = rating −150/0/+150).
- Monsterboken forklart: intro-kort øverst på /samling («Pokédex for sjakk»), tydeligere hint i menyen og på avatar-siden.

## Steg 15 – Avatar via profilbildet
- «Avatar» er fjernet fra hovedmenyen (4 valg: Hjem, Spill, Oppgaver, Mer). Profilbildet i toppfeltet (mobil), i sidemenyen (desktop), på Hjem og på Mer-siden åpner /avatar.

## Steg 16 – Spill mot venner (runde 1)
- Database (supabase/migrations/20261025120000_online_play.sql): `profiles` (navn, vennekode, avatar, rating, nivå, streak), `friendships`, `challenges`, `live_games`, `game_chat`. Alt bak RLS + `is_approved_player()`. Spill kun mellom venner (`are_friends`). RPC-er: ensure_profile, send_friend_request, respond_friend_request, create_challenge, answer_challenge, play_move (server styrer tur, rekkefølge og klokker), game_action (gi opp, remis, tidsklage, avbryt). Realtime på live_games/game_chat/challenges/friendships.
- Klient: src/lib/online.ts (API + rene hjelpere, testet), src/lib/online-store.ts (venner/utfordringer/pålogget), OnlineHub.tsx (profilspeil, innboks, presence, utfordringspopup, «parti pågår»-banner), /venner (vennekode, legg til, utfordre med tid og farge), /live/$gameId (brett, klokker, remis/gi opp, chat, Mike ved brettet, resultat → rating/XP én gang, analyse med merker, revansj).
- Migrasjonen må kjøres i Lovable (Supabase) – ikke automatisk fra GitHub. types.ts er håndredigert; Lovable regenererer den.

## Steg 17 – Premoves (uendelig kø)
- src/lib/premove.ts (rene regler, testet) + src/components/usePremoves.ts (kø-hook). `Board` tar `premove={queue,onAdd,onClear}`: når det ikke er spillerens tur kan egne brikker (og brikker som allerede ligger i køen) dras; trekkene legges i kø og feltene markeres med `--board-premove`. Første trekk i køen utføres automatisk når det blir hans tur; ulovlig trekk tømmer køen; høyreklikk/trykk på tomt felt tømmer. Forvandling i premove blir dronning.
- Aktivt i parti (bots/stigen), treningsparti og live-partier mot venner.

## Steg 18 – Skoleuka med premie
- Øverst på Mike Skolen: Man–Søn-stripe (`weekStatus` i school.ts) med hake per fullført skoledag og dagens dag markert. Feiring «Skoledag fullført!» når alle tre leksjoner er gjort.
- Full uke (7/7 skoledager, mandag–søndag) gir premie én gang per uke (`school:week:<mandag>`): +100 mynter, +100 XP og feiring. Nye avatar-deler med lås «Full skoleuke» / «N fulle skoleuker» (Unlock kind `weeks` i avatar.ts: Afro med bånd, Resist-trykk, Trist munn ved 1 uke; Dreads deluxe og Skråbryn ved 2; Halvlangt hår ved 3).

## Steg 19 – Partiarkiv som chess.com
- Alle partier i appen lagres nå i samme arkiv som importerte partier (`Progress.importedGames`, Source utvidet med `app` og `venn`, tak 80): bot-partier (parti.tsx), treningspartier (treningsparti.tsx, ikke avbrutte) og venne-partier (live.$gameId.tsx) via `withAppGame` i src/lib/game-log.ts.
- `GameRow` (resultatmerke W/½/L, `MiniBoard` med sluttstilling, motstander/rating, farge, kilde, tid, trekk, «x siden») brukes på Hjem («Siste partier», tre nyeste, lenke «Alle partier») og på /partier med filter Alle / Venner / Bots / chess.com-Lichess. Trykk åpner samme analyse (reviewGame + GameReview + Mike + notatbok, +25 XP første gang). /partier?open=<id> dyplenker til et parti.

## Steg 20 – Levende bot-avatarer
- Nye navn og portretter (public/bots/1–10.png): Neil Down, Bill Board, Chris P. Bacon, Ida Know, Hugh Jass, Jack Pott, Phil Landers, Heidi Claire, Robin Banks, ET. Ids (pelle, kaos …) er beholdt så `beaten` og avatar-låser virker.
- src/lib/bot-mood.ts (rent, testet): humør fra stillingen og siste trekk sett fra boten – idle/think/happy/smug/angry/worried/sad/win/lose/draw – og replikker med personlighet. `BotAvatar` animerer portrettet med CSS (puster, svaier når den tenker, hopper ved slag, rister med rød glød når den mister brikker, henger med hodet og blir grå når den taper, hopper med gull-glød når den vinner), humør-emoji og snakkeboble ved humørskifte.
- Partiet: toppfelt med stort portrett, navn litt mindre, rating/stil, klokke; eget felt med Tobias sin avatar nederst. Intro-skjermen viser portrettet i stedet for 3D-scenen. Stigen og Monsterboken bruker portrettene.

## Steg 21 – 3D-skins
- 250 3D-hoder fra «125 Animoji Style Avatars» (kjøpt pakke, a1–a125 + b1–b125) krympet til 256 px palett-PNG (~15 KB hver) i public/skins. src/lib/skins.ts: 12 gratis startere, resten med lås (mynter 30–80, nivå 2–12, streak, slå hver bot, seire, partier, motiver, skoleuker) – deterministisk fordelt. `Progress.skin` = valgt skin eller null (bygd Avataaars-avatar).
- Avatarverkstedet har fanene «3D-skins» og «Bygg selv». `AvatarImage` tar `AvatarLook` (deler + `skin3d`) og viser skin-bildet når satt; profilen til venner får `skin3d` i avatar-json, så venner ser skinet.

## Steg 22 – Adventurer-bygger (3D-skins fjernet)
- 3D-skinsene er tatt ut igjen (public/skins, skins.ts, Progress.skin). Byggeren bruker nå DiceBear-stilen **Adventurer** (Lisa Wischofsky, CC BY 4.0 – kreditert nederst i verkstedet) i stedet for Avataaars: 45 frisyrer, 14 hårfarger, 26 øyne, 15 bryn, 30 munner, 5 briller, 6 ørepynt, 4 detaljer, 12 bakgrunner – 164 deler, 44 gratis, resten fordelt på mynter/nivå/streak/bots/seire/partier/motiver/skoleuker via `RULES`-lista i avatar.ts.
- Vendoret under src/vendor/dicebear/adventurer (importer peker på ../../core). Gamle avatar-valg (Avataaars-ider) ignoreres av `avatarOf` og faller tilbake til standard.

## Steg 23 – 3D-avatar bygget av kode (Zuri)
- Adventurer er byttet ut med **Zuri** (bright-kumedzro/zuri, MIT), vendoret under src/vendor/zuri (avatar-pakken + core/random; `// @ts-nocheck` fordi upstream ikke følger vårt strenge tsconfig). Memoji-aktige 3D-hoder genereres fra parametre med SDF-mesh i Web Workers (~250–400 ms per hode), ingen bildefiler.
- src/lib/avatar.ts: 16 deler (stil, hud 14, ansiktsform 6, hår 16, hårfarge 12, øyne 6, bryn 5, uttrykk 7, skjegg 5, briller 3, ørepynt 3, detaljer 4, klær 22, klesfarge 14, tilbehør 4, bakgrunn 12) = 135 deler, 59 gratis, resten via `RULES`. `normalizeLook` validerer alt som leses (eget lager og venners profil-json).
- src/lib/avatar-params.ts: look → `AvatarParams` (fast seed så ansiktet ikke hopper; hår-/øyefarge, bryn, fregner/rødme overstyres direkte). src/lib/avatar-render.ts: `flatLook` (øyeblikkelig 2D-plassholder), `renderLook` (3D → PNG, én om gangen, minnecache, egen look i localStorage), `mountLook` (levende 3D-canvas: blunker, svaier, dra for å snu). `PlayerAvatar`/`AvatarImage` bruker `useAvatarImage`; verkstedet viser `LiveAvatar`.

## Steg 24 – Brukernavn og flair
- Migrasjon supabase/migrations/20261027100000_username_flair.sql: `profiles.username` (unik, case-insensitiv, `^[a-z0-9_]{3,16}$`) og `profiles.flair`; RPC `set_username`; `send_friend_request` godtar nå brukernavn (med/uten @) eller vennekode.
- src/lib/flair.ts: 20 flairs (5 gratis, mynter, streak, seire, motiver, skoleuke, nivå, slå bots) med samme `Unlock`-regler; `Progress.flair` synkes til profilen. Vises ved navnet på avatarsiden, i sidemenyen, ved brettet (bot- og venne-partier) og i vennelista.
- Avatarsiden: «Velg brukernavn» under navnet (kun når nettspill er tilgjengelig); Venner-siden viser @brukernavn og tar imot brukernavn i «Legg til».

## 25. Mike som hemmelig sluttboss (#11)
- `opponents.ts`: Mike er nr. 11 etter ET – rating 2250, men vises som «??» (`secret`, `ratingLabel()`), og spiller med ren Stockfish (`brain: "stockfish"`, Maia hoppes over i `bot.ts`).
- Portrett `public/bots/mike.png` (rendret fra Mike-SVG-en). Mike snakker engelsk også ved brettet (`MIKE_QUIPS` i `bot-mood.ts`).
- Ny flair «Slo Mike» 🧌 ved seier. Stigen, Monsterboken og dagens mål bruker `ratingLabel`.

## 26. Ferdige 3D-figurer i avatarverkstedet
- Ny fane «Figur» først i verkstedet: 75 ferdige 3D-figurer (`public/figures/N.png`, Canva-pakke) – 20 gratis, resten låses opp som andre deler. «Egen 3D» (standard) gir Zuri-byggeren som før.
- `avatar.ts`: PartKey `figure` + `figureSrc(look)`; `AvatarImage`/`LiveAvatar`/`PlayerAvatar` viser bildet i stedet for 3D-rendering når en figur er valgt. Synkes til venner via profilens avatar-json.

## 27. Spillerprofiler (som chess.com)
- `/spiller/$id`: avatar/figur, navn, flair, @brukernavn, nivåtittel, «medlem siden», pålogget-prikk, statistikk (rating, partier, seire, remis, tap, streak), bots slått på stigen, innbyrdes score, Utfordre-knapp, og alle ferdige partier mot venner som `GameRow`-rader.
- Et parti åpnes i `/live/$gameId?for=<spiller>`: tilskuere kan analysere («Analyser for X») fra den spillerens side. Navn i vennelista og på brettet lenker til profilen. `ChallengeSheet` er flyttet til egen komponent.
- Migrasjon `20261028100000_profile_stats.sql`: profiles får wins/draws/beaten/xp/created_at (speiles fra egen fremgang i `syncProfile`). RLS fra før: venner kan lese hverandres live_games.

## 28. Ring Mike – samtale med stemme (engelsk)
- «Ring Mike» på Mike-siden åpner en samtaleskjerm (`MikeCall.tsx`): hands-free – appen lytter til Tobias er ferdig (energibasert stillhetsdetektor `Segmenter` i `voice.ts`), sender teksten til Mikes hjerne med `CALL_RULES` (korte, muntlige svar), leser svaret høyt (munnen beveger seg etter lyden), lytter igjen. Demp og Legg på. Samtalen havner i chatloggen.
- Lokale modeller i en worker (`voice-worker.ts`, Transformers.js): Whisper base.en (q8) for tale → tekst og Kokoro-82M (q8, wasm) for tekst → tale. Ca. 170 MB lastes ned fra Hugging Face én gang («Last ned»-kort) og caches i nettleseren; varmes opp automatisk neste gang. Stemmevalg (Puck standard, Fenrir, Michael, Fable, George) i innstillingene.
- Uten nedlasting brukes nettleserens egen talegjenkjenning og stemme (Safari/Chrome) som fallback.

## 29. Mike med ElevenLabs-stemme
- Edge-funksjon `supabase/functions/mike-voice` (hemmelighet `ELEVENLABS_API_KEY` i Lovable): godkjent spiller → ElevenLabs Flash v2.5 → MP3 tilbake; `{list:true}` gir kontoens stemmer. Standardstemme «Charlie».
- `voice.ts`: stemmemotor (ElevenLabs → nedlastet Kokoro → nettleser, med automatisk fallback i samtalen), `speakEleven` dekoder MP3 til PCM for `Player`. Innstillinger: motor, ElevenLabs-stemmeliste + egen Voice ID + Prøv. Fyll-replikker caches per stemme.

## 30. Samtalen forenklet: bare ElevenLabs
- Kokoro/Whisper og stemmepanelet er fjernet (`kokoro-js` ute av package.json, `voice-worker.ts` slettet). Stemmen velges med `ELEVENLABS_VOICE` (env) / standard-ID i `mike-voice`.
- Lytting: egen mikrofon + stillhetsdetektor → ElevenLabs Scribe (`{audio}` base64 WAV til `mike-voice`) – én lydvei som fungerer på iPad. Faller tilbake til nettleserens gjenkjenning, og til sist «Snakk»-knapp. Nøkkelen trenger Text to Speech + Speech to Text.

## 31. Mike Skolen som ekte sjakkskole
- `src/lib/curriculum.ts` (testet): 7 klassetrinn 1500→2000 (`CLASSES`: åpninger, taktikkmotiver, sluttspill-bosser, mesterparti, eksamen), dagens timeplan `timetable()` med fire timer – oppvarming, dagens fag (man/lør åpning, tir taktikk, ons sluttspill-boss, tor/søn gjett mesterens trekk, fre eksamen når den er åpen), treningsparti, lekse fra notatboken. Turneringsuke (siste 7 dager før dato) gir repertoar hver dag.
- Eksamen: `startExam/withExamPuzzle/withExamGame` – N oppgaver med krav + ett parti mot klassens bot (vinn/remis). Bestått → neste klasse, +100 XP, +50 mynter, feiring `classup`. Vitnemål: `grade()` per fag (A–E) fra `schoolScores`.
- Innhold: `src/data/master-games.ts` (Réti–Tartakower, Operapartiet, Evergreen, Immortal – chess.js-verifisert, matt til slutt), `BOSSES` (K+D, K+T, K+B vinn/remis, Lucena) spilt i treningsrommet med `goal`.
- UI: `routes/trener.tsx` (klassekort, karakterer, ukestripe, timeplan med lås, periodevisning, turneringskort), `components/school/{PuzzleSet,OpeningDrill,MasterGame}.tsx`. `treningsparti` tar `period/day/goal/exam` og krediterer timen. Forberedelse er borte fra menyen (nås fra skolen).
- Mikes stemme ved brettet: `lib/mike-voice.ts` (`sayMike`, cache per replikk, 8 s-throttle, høyttalerknapp i `MikeCompanion`, munn følger lyden). Intro, viktige reaksjoner, dom og skoletimenes innledning leses med ElevenLabs.
- Repertoaret velges i skolen («Repertoaret mitt», `RepertoirePicker`), åpningstimene bruker det (klassens forslag til det er valgt), og drillene mates inn i repetisjonsrekordene (`recordDrill`, neste variant). «Treningsparti med hjelp – når du vil» (Lett/Jevn/Tøff rundt klassens bot) står fast i skolen. Turneringskortet har bare dato; Forberedelse-siden er ikke lenger lenket.

## 32. Turnering mot bots
- `/turnering` er nå turneringssiden (den gamle forberedelsessiden og `TournamentPrep.tsx` er borte). Tre nivåer: Begynner 1200–1450, Amatør 1450–1750, Proff 1750–2050 – anbefalt etter rating, neste nivå låses opp med pallplass (eller rating ≥ nivåets minimum). 10 spillere (Tobias + 9 bots trukket fra nivåets pulje), 5 runder sveitsersystem, 10+0 eller 15+10.
- `src/lib/tour-bots.ts`: 71 klubbspillere med navn, klubb, fast rating, stil, replikker og portrett (`public/tour/N.png`, Canva-pakke «Avatar skins-3»). `src/lib/tour.ts` (testet): `drawField`, `pairRound` (runde 1 øvre mot nedre halvdel, deretter poenggrupper uten gjentak, fargebalanse – aldri tre like på rad), `withMyResult` (mitt resultat + Elo-simulerte bord med remisandel per nivå), `revealOffsets` (bord som ble ferdige mens jeg spilte vises straks, resten drypper inn over maks ~50 s), `standings` (poeng, Buchholz, seire), `advance`, `withTourPrize` (🥇 150 XP/60 🪙, 🥈 100/40, 🥉 75/25, ellers 40/10 – betales én gang via credits), `boardIntro`/`mikeTourLine` (Mike på engelsk før partiet, mellom rundene og på pallen).
- Egne partier spilles i `/parti?opp=tour:<id>&tour=<turnering>&round=<n>`: samme Maia/Stockfish, portretter med humør og replikker, rating/XP som stigen, men aldri stigens `beaten`. Resultatet føres i turneringen (`recordTourResult`), og «Til turneringen» tar deg tilbake til bordene som fortsatt spiller.
- Mikes ElevenLabs-stemme brukes bare i Ring Mike og i Mike Skolen (timene, mesterpartiene, treningspartiene og eksamen). Stigen, fritt parti, turneringen og vennepartier er tekst-only – sparer kvoten til det som er læring.
- Tilstand i synkronisert store `tour-store.ts` (`current` + `history`); `Progress` får `tourPlayed/tourWins/tourPodiums`, flair 🥇 «Turneringsvinner», feiring `tour`. Innganger: kort øverst på Spill-siden, hjem-kort når en turnering pågår, lenke i skolen og i Mer-menyen.

## 33. Kinosalen – GothamChess i skolen
- `/kino`: Levy Rozmans videoer og shorts (kuratert liste i `src/data/gotham.ts`, 63 klipp) spilles inne i appen med YouTubes offisielle spiller (`components/YouTube.tsx`, youtube-nocookie, ingen anbefalingsfeed). Lange videoer er klippet etter kapitler (f.eks. Lucena 377–682 s), så en time er 5–15 minutter.
- `src/lib/cinema.ts` (testet): «Dagens video» velges fra samme timeplan som skolen (åpningsdag → åpningen, taktikkdag → motivet, onsdag → sluttspill, torsdag → mesterpartiet), uberørte klipp først. Spilleren rapporterer faktisk sett tid; ved 80 % betales 1 🪙 per 2 min (1–10, shorts 1) + 5 XP, maks 20 🪙 per dag og 5 betalte shorts. «Bevis det du lærte» (3 oppgaver i temaet / åpningsdrill / gjett mesterens trekk) gir +8 🪙 +15 XP én gang. Klipp over klassetrinnet er låst («Kommer i N. klasse»).
- Mike anbefaler fra notatboken (`recommendation`: hengende brikker → forsvar, oversett matt → mattmønstre, osv.). Innganger: kort i Mike Skolen (dagens klipp) og «Kinosalen» i Mer-menyen. `Progress.cinema` = sett/bevist per klipp + mynter per dag.

## 34. Gotham Shorts – scroll-feed i Kinosalen
- Knappen «Gotham Shorts – scroll i vei» i Kinosalen åpner en fullskjerms feed (`components/ShortsFeed.tsx`): sveip opp/ned (eller piltaster, musehjul, ▲▼), trykk for pause. Én YouTube-spiller gjenbrukes med `loadVideoById`, så etter første trykk på videoen starter neste short av seg selv. Hvis nettleseren nekter autoplay, slippes sveipelaget så videoen kan trykkes.
- `src/data/gotham-shorts.ts`: 1209 short-id-er fra kanalen (nyeste først, øyeblikksbilde 2026-11-11; 15 med titler om dating/utseende/alkohol er utelatt). YouTube gir ikke kanalens shorts-liste til innebygde spillere, så lista må oppdateres på forespørsel.
- Regler i `cinema.ts` (testet): `feedOrder` (usette først), `shortWatched` (8 s eller 60 %), `withFeedShort` (1 🪙 første gang en short er sett, maks 15 per dag, aldri to ganger for samme short), `pauseDue`/`withFeedPause` (Mike-pause med én oppgave etter hver 8. short; riktig svar +2 🪙, maks 5 per dag). Leksjonsspilleren avmonteres mens feeden er åpen.

## 35. Verdenskartet, rivaler og Skyggen
- **Kartet**: hjemskjermen viser regionen Tobias står i (vindu på fire steder rundt ham), `/kart` viser hele «Veien til 2000» – sju regioner, én per klassetrinn: Bondelandsbyen, Gaffelskogen, Bindingselva, Kongeveien, Tårnklippene, Tåkefjellet, Mesterborgen. Steder langs veien: Mike Skolen (dagens timer), Oppgavelunden, gymledere (stigens bosser etter rating), Kinosalen, arenaene (turnering), Skyggen og porten (eksamen). Regionen over er dempet, de videre ligger i tåke («???»). `src/lib/world.ts` (testet) er ren visningsmodell; `components/world/Scenery.tsx` tegner landskapet prosedyrisk i SVG (ingen bildefiler), `RegionScene.tsx` stedene, spilleren og utfordrerne.
- **Rivaler** (`src/lib/rivals.ts`, testet; store `rivals-store.ts`): 40 faste figurer med alias, avatar og personlighet (Lynet, Muren, Gambit, Felle, Sluttspill, Den stille, Sprell). «En mystisk spiller har fått øye på deg!» dukker opp på kartet (maks 3 per dag, 10 min mellom), rating og stil er skjult til første parti. Etter et godt parti kan de be om å bli lagt til; rivaler han har godtatt utfordrer til omkamp (maks 2 per dag) med stillingen i replikken, og noen han møtte en tidligere dag kan spørre dagen etter. Rivalene trener mot hans nivå over natta. Varselklokke + innboks på hjemskjermen, Rivalboken (`/rivaler`) med stillingen mot hver, «Utfordre», og silhuetter av dem han ikke har møtt.
- **Skyggen**: venter i hver region han har nådd (rating 1510–2010, skjult). Replikkene er klassens motto vendt på hodet; første seier i en region gir +40 XP, +20 🪙 og et segl (7 totalt). I Mesterborgen avslører den at den var feilene hans.
- Partiene går i `/parti` (`opp=rival:<id>&enc=…`, `opp=shadow:<n>`), teller på rating og XP som stigen, aldri på `beaten`. Rivalene er alltid merket 👾 «Goblin-verdenen» og holdes adskilt fra ekte venner.
- **Feilretting i synk**: stores som opprettes etter innlogging (late lastede sider) ble aldri hentet fra skyen og sto på standardverdier. `createSyncedStore` henter dem nå straks fra radene som ble lastet ved innlogging. Gjaldt turnering, repertoar, turneringsdatoer og trener-stores ved direkte innlasting av en annen side.

## 36. Felles arbeidsflyt for assistentene
- `AGENTS.md` har fått seksjonen «Working together»: arbeidsflyten (Pull origin → endre i Mac-mappa → `bunx tsc --noEmit`, `bunx vitest run`, `bun run build` → roadmap → norsk commit-navn → Mattias pusher i GitHub Desktop og trykker Publish i Lovable), reglene (ingen force-push, ikke commit `bun.lock`, ikke rør Lovable-genererte filer, databaseendringer via Lovable-chatten, nøkler bare i Lovable Secrets) og produktprinsippene (barn som bruker, norsk UI, Mike på engelsk, stemme bare i Ring Mike og Mike Skolen).
- `AGENTS.md` er felles regelbok for Claude og ChatGPT/Codex; denne fila er overleveringsloggen mellom dem. Arkitekturreglene er ikke endret. Ingen kodeendringer.

## 37. Bondelandsbyen, butikk og byggetomt
- På hjemsiden åpnes en 3D-landsby med Mike. Vanlig meny er tilgjengelig med ett trykk, og Bykart lar spilleren åpne stedene direkte. Huset, skolen, spillhuset, turneringshallen og kinoen lenker til de eksisterende sidene i Goblin Chess. Den lokale bygdecupen har tre runder. Den eksisterende turneringen har fem.
- `src/data/bondelandsbyen.html` er et selvstendig WebGL 2-eventyr. Torget, byggetomta, Gaffelskogen og Stjernehavet er spillbare. Det opprinnelige verdenskartet med sju regioner er fortsatt tilgjengelig. Landsbyen har ingen eksterne nettverkskall.
- `src/components/world/Village.tsx` laster spillet ved behov. `src/lib/village.ts` knytter spillet til `Progress.village` og eksisterende myntsaldo på godkjent profil. Separat HTML utenfor appen lagrer bare i nettleseren. Fremgang overføres ikke mellom disse.
- Skoleoppgaver gir 10 mynter per unik oppgave per dag. Ferdigspilte partier gir 10, 13 eller 16, og fullført bygdecup gir 12 i tillegg. Dagsgrensen er 80 fra landsbyen. Ingen ekte penger. Ingen endring av rating eller XP fra disse lokale partiene.
- Kjøp sprettstøvler, lykt, kappe, krone, byggekasse og ekstra klosser. Bygg på 6 × 4 felt i inntil fire etasjer. Gjenbruk varene fritt. Spillfigurene er fiktive. Mike snakker engelsk.
- Testet uten nettleser med simulerte kontroller og en lokal profil. Sjakk, lagring, skole, kjøp, byggeplass, cup, ruter og opprinnelig eventyr er kontrollert. 3D-scenene er rendret separat. Typekontroll av nye moduler er gjort isolert. Full appbygging, Vitest, faktisk innlogging og synkronisering på to enheter gjenstår.

## 38. Veien til 2000 Elo og livet på torget
- Trykk på målet i landsbyen for å se sju regioner, klassetrinn og ratingmål. I hovedspillet viser profilen gjeldende Elo, avstanden til 2000 og neste åpne motstander på stigen. Mike Skolen har fortsatt ansvar for eksamener og progresjon. Ratingpartier åpnes på stigen.
- Postbudet Bris, kinovakten Lumi, byggmesteren Rusk, turneringsverten Iver og eleven Selje har egne ruter og ærender. Snakk med dem ved å trykke på figuren, bruke F i nærheten eller åpne «Folk på torget» i Bykart. Bris viser meldinger om venneforespørsler fra spillfigurer i Rivalboken. Landsbyen husker hvem spilleren har hilst på.
- Mike åpner samtalen og muligheten til å ringe. Kinoen viser GothamChess i to kategorier med 63 klipp til sammen. I hovedspillet åpnes klipp i /kino med klassesjekk. Egne partier ligger i Partiarkivet. Lokale lenker går til YouTube for klipp i første klasse og til Goblin Chess for resten av programmet. Hold katalogen i HTML-filen oppdatert ved endringer i src/data/gotham.ts.
- Vennskapspartier i den integrerte utgaven henter trekk fra botMove med Maia 3 og Stockfish. Vanskelighetsgraden tilpasses spillerens rating. Svar som kommer etter pause eller bytte av stilling, forkastes. Den lokale motoren spiller ved manglende svar og i den frittstående filen. Disse partiene endrer verken rating eller XP.
- Testet fem figurer på 218 turer, dialoger, ruter, gjenopptak, klasser og kontosaldo med simulert profil. Testet fire lovlige svar fra Stockfish 19 i prosjektet og at sene svar forkastes ved pause. Typekontroll kjørt isolert. Full bygging, faktisk innlogging, videoavspilling, Maia 3 med modell og synkronisering mellom enheter gjenstår.

## 39. Fluffy som spillbar 3D-avatar
- Velg Mike eller Fluffy med «Bytt figur» øverst til venstre, H, Bykart eller Huset mitt. Valget følger spilleren gjennom landsbyen, Gaffelskogen og Stjernehavet. Mike er fortsatt sjakktrener.
- Fluffy er en svart og hvit kosekatt med egen 3D-modell, bevegelige ører, hale og poter. Begge kan bruke krone, kappe, lykt og støvler. Figurbytte er gratis og bevarer fremgang, utstyr og mynter.
- Spillfiguren lagres i Progress.villageHero på kontoen. Den frittstående utgaven bruker lokal lagring. Under Avatar → Figur kan spilleren velge en av de to som profilbilde. Et eget profilbilde beholdes ved bytte i verdenen.
- Testet i simulering med figurbytte, omstart, bevegelse i tre områder, bygging, profilvalg, lokalt sjakkspill og Stockfish. 3D-visningen ble rendret separat. Isolert typekontroll av koblingen til hovedspillet er kjørt. Full typekontroll, Vitest og bygging med Bun samt kontroll med innlogget bruker gjenstår.

## 40. Verden er spillet – alt flyttet inn i landsbyen
- **Ett spill, ingen meny.** Appen åpner rett i 3D-verdenen. Sidemenyen, bunnmenyen, «Mer»-siden, det gamle hjemmet, «Vanlig meny» og 2D-kartet (`/kart`) er fjernet. `GameShell` monterer verden én gang og holder den i live; alle andre sider åpnes oppå den som innsiden av et hus, med én linje øverst: «← Landsbyen», husets navn og myntene. Mike står der han sto når man går ut igjen.
- **Alt vi har bygget åpnes fra husene** (kortene kommer fra `src/lib/world-game.ts`): Mike Skolen → skoledagen, eksamen, dagens oppgaver, Mike. Spillhuset → stigen (gymlederne), Rivalboken, fritt parti, venner. Turneringshallen → turneringen. Kinosalen → kino og shorts. Huset mitt → avatar, fremgang, Monsterboken, mine partier, innstillinger (lyd, tema, lagring, logg ut). Postbudet Bris → posten og Rivalboken. Motorene er urørt: Maia 3 og Stockfish, rating, XP, skolen, turneringene og rivalreglene er de samme.
- **Utfordrerne står på torget.** Neste gymleder, mystiske spillere som har fått øye på ham, omkamper, Skyggen og eksamensporten svever over de fire bondestatuene rundt brettet (portrett, eller silhuett når de er ukjente). Trykk → utfordringen → partiet i `/parti` → tilbake til torget. Varselet «En mystisk spiller har fått øye på deg!» vises nå i verden.
- **Dagens gjøremål i verden.** Under «Veien til 2000 Elo» står rekke, oppdrag, kiste og antall utfordrere. Panelet viser de tre dagsoppdragene, kista, skoledagen, utfordrerne og de sju nivåene (gymledere slått per nivå, Skyggen, tåke over nivåene lenger frem). Dagens kiste ligger midt på brettet.
- **Nivåene** er de sju regionene/klassetrinnene mot 2000; eksamen åpner neste. Foreløpig er torget navet for alle nivåene – egne 3D-landskap for nivå 2–7 er neste steg (grafikk).
- **Mynter** (`src/lib/economy.ts`, testet): 3 per riktig dagsoppgave, 8 per seier mot en jevnbyrdig motstander (de fem første seirene hver dag, ikke mot noen mer enn 200 under egen rating), 25 første gang en gymleder faller, pluss turneringspremiene, Skyggen og kista som før. På torget: en øvelse gir 10 mynter første gang den løses (ikke hver dag), treningsparti gir 10 for seier og 3 for remis, bygdecupen 12 bare når den vinnes, og torgets dagstak er 30 (var 80).
- **Kontrakt for 3D-fila** står i AGENTS.md: `bondelandsbyen.html` eier grafikk, bevegelse og sine egne småspill; alt som er regler kommer fra `host.world()` og meldes tilbake med `host.act(id)`. Tester i `world-game.test.ts` feiler hvis en side mangler et sted i verden, hvis 3D-fila lenker til noe som ikke finnes, eller hvis den får tilbake en gammel meny.
- **Rettet underveis:** trykk på skilt, byboere og merker på torget traff ved siden av (knappen flyttet seg mens den ble trykket); «Alle steder» lå over snakkeboblen; lagring i landsbyen feilet etter at mynter var tjent et annet sted.
- **Hvis 3D ikke starter** (ingen WebGL 2) vises de samme stedene som en enkel liste, så ingen blir stengt ute.
- Slettet: `components/AppShell.tsx`, `components/world/{Village,WorldUi,RegionScene,Scenery}.tsx`, `routes/kart.tsx`, `routes/mer.tsx`. Nytt: `components/GameShell.tsx`, `components/world/{WorldMount,WorldSheets,WorldFallback}.tsx`, `lib/{world-game,world-host,world-chest,economy}.ts`.
- Testet: typesjekk, 324 tester, bygg, og gjennomspilling i nettleser uten skjermkort (torget, alle hus, alle 13 sider, kiste, kjøp, utfordring → parti → tilbake, iPad liggende/stående, iPhone, uten WebGL). Ikke testet: ekte iPad/iPhone (flyt og minne med verden i live bak et parti), innlogget konto og synk mellom to enheter.

## 41. Venner i verden – flerspiller
- **Venner ser hverandre i 3D-verdenen samtidig.** Er en venn pålogget og ute i verden, står figuren deres der (Mike eller Fluffy, med støvler, krone og kappe), går mykt rundt og har navneskilt over hodet. «N venner her» står under «Veien til 2000 Elo». Går vennen inn i et hus, forsvinner figuren med en gang og kommer tilbake når de går ut. Vises i landsbyen, skogen og stjernehavet – men bare når dere er på samme sted.
- **Trykk på en venn** → «Vink» (figuren hopper, navneskiltet får 👋) eller «Utfordre til parti» (5+0, 10+0, 15+10). Utfordringen går gjennom det vanlige venne-systemet, så partiet åpner hos begge når den andre sier ja. Ingen fritekst i verden.
- **Bare ekte venner.** Kun venner som er lagt til med vennekode og godtatt, og som står på godkjent-lista, kan se hverandre. Det håndheves i databasen, ikke bare i appen: hver spiller sender på sin egen private kanal `world:<bruker-id>`; bare eieren kan sende der, og bare godkjente venner kan lytte (`docs/world-multiplayer.sql`). Over nettet går bare seks tall (sted, retning, utseende) – aldri navn eller tekst – og alt som kommer inn kontrolleres før verden får se det. Ingenting lagres.
- **Egen bryter:** Huset mitt → Innstillinger → «Venner ser meg i verden» (på som standard, følger kontoen).
- **Sparsomt:** fem meldinger i sekundet mens man går, ett livstegn hvert tredje sekund når man står stille, og ingenting når ingen venner er pålogget eller et hus er åpent.
- Teknisk: regler i `src/lib/world-pals.ts` (testet), linja i `world-net.ts`, tilstand i `world-pals-store.ts`, `components/world/WorldPresence.tsx`. 3D-fila tegner vennene som kopier av heltens modell (`pals`/`posePals`) og får dem fra `host.pals()`; den åpner ingen forbindelse selv.
- **Må gjøres én gang i Lovable:** kjør `docs/world-multiplayer.sql` som databasemigrasjon. Uten den nekter databasen kanalene, og verden er som før (én spiller). *(Gjort 17.12.2026: Lovable la den inn som `drizzle/migrations/0006_world_multiplayer.sql`, commit «Tilgangsregler for venner i verden».)*
- Testet: typesjekk, 346 tester, bygg; databasepolicyen i isolert Postgres (34 kontroller: eier, venn, ventende forespørsel, fremmed, ikke godkjent, utlogget, feil kanalnavn); to og tre nettleservinduer som ser hverandre gå, bytte figur, vinke, gå inn og ut av hus og skru seg usynlige (lokal testlinje mellom vinduer). Ikke testet: den ekte sanntidslinja mot Lovable Cloud med to innloggede kontoer, og flyt på ekte iPad/iPhone.

## 42. Monstre på torget – 3D-figurer for utfordrerne
- **Utfordrerne står nå som skapninger i verden**, ikke bare som merker over bondestatuene: den mystiske spilleren er en ninja, gymlederen sender kjempen sin (en yeti), Skyggen er et spøkelse som svever, og eksamensporten voktes av en liten trollmann. De to første står på hver side av stien foran brettet, de neste bak brettet – alle er synlige der spilleren starter, også på en iPhone som holdes stående.
- **De lever:** hver figur har en hvilebevegelse (puster, vugger, ninjaen vipper sverdet), spretter opp av bakken når den dukker opp, snur seg etter spilleren og gjør et lite hopp når han kommer nær. De ukjente (ninjaen og Skyggen) har svevende gnister rundt seg. Navnet henger over hodet; trykk på navnet **eller på selve figuren** åpner utfordringen som før. Man kan ikke gå gjennom dem, og byboerne går utenom.
- **Hvor de kommer fra:** «Ultimate Monsters» av Quaternius – 50 figurer, CC0 (fri bruk, også uten navngivelse). Fire er tatt i bruk; lisensnotat ligger i `public/monsters/LISENS.txt`. Selve pakka ligger ikke i repoet.
- **Teknisk:** 3D-motoren vår har verken skjelett eller teksturer, så figurene bakes på forhånd: `bun scripts/monsters.ts "<mappa Ultimate Monsters>"` regner ut skjelettet for seks positurer av hvileanimasjonen, legger fargene fra pakkas fargekart i hvert hjørne og skriver `public/monsters/<navn>.gmon` (70–250 kB per figur). Motoren glir mellom to positurer i skyggeleggeren. Hvem som får hvilken figur bestemmes i `src/lib/monsters.ts` og følger med i `world().challengers[i].figure`; 3D-fila ber om figuren med `host.mesh(navn)` og henter aldri noe selv. Mangler en figur (ikke lastet ennå, nettet borte), vises utfordreren som merke over statuen slik som før.
- **Ny figur senere:** én linje i `scripts/monsters.ts`, én i `src/lib/monsters.ts`, kjør skriptet. 46 figurer ligger ubrukt i pakka – naturlig neste steg er at hver rival i Rivalboken og hver gymleder får sin egen skapning, og at nivå 2–7 får egne.
- Nytt: `src/lib/{monster-mesh,monster-gltf,monsters,monster-store}.ts` med tester, `scripts/monsters.ts`, `public/monsters/`. Endret: `bondelandsbyen.html` (seksjonen MONSTERS, positur-glidning i skyggeleggeren), `world-game.ts` (`figure` på utfordrerne), `WorldMount.tsx` (`mesh` i vertsporten).
- Testet: typesjekk, 368 tester, bygg; i nettleser uten skjermkort: alle fire figurer på torget (iPad liggende og stående, iPhone), bevegelse mellom positurer, trykk på figuren → utfordringen, helten stopper mot figuren, skogen uten figurer og tilbake igjen, og de tidligere gjennomspillingene av verden og flerspiller på nytt. Ikke testet: ekte iPad/iPhone (flyt, og at Safari tegner figurene likt).

## 43. Eventyret – seks verdener mot 2000 (Gaffelskogen er første)
- **Bondelandsbyen er som før** (navet: skolen, spillhuset, turneringen, kinoen, huset, utfordrerne på torget). Gjennom porten «Fortsett eventyret» starter eventyret i **Gaffelskogen**. Den gamle skoghistorien (Glime, Tinde, Vesper, prøvene som porter, Stjernehavet) er slått av i appen.
- **Seks verdener, 1500 → 2000:** Gaffelskogen (1500–1580), Bindingselva (–1660), Kongeveien (–1750), Tårnklippene (–1840), Tåkefjellet (–1920), Mesterborgen (–2000). Hver verden har monstre å slå i sjakk, gåter å løse og en minisjef i enden. Sluttsjefen er **Kong Magnus på 2000** – en skapning i Goblin-verdenen, ikke den ekte Magnus Carlsen (ikke bilde, ikke sitater).
- **Elo-regelen (valgt av Mattias): mynter + sjefport.** Elo går bare oppover: +5 for hver 100. mynt han vinner i sjakk (partier, oppgaver, turneringspremier – ikke kista og kinoen). Tallet stopper ved verdens tak til minisjefen er slått; da begynner tellingen på nytt i neste verden. Minisjefene spiller på fast styrke, så 2000 betyr at han har slått en motstander på 2000. Den ekte spillestyrken (`Progress.rating`) måles skjult som før og brukes bare til å velge motstandere: vanlige monstre spiller aldri mer enn 80 over ham, så partiene er til å vinne. Tap koster aldri Elo. Alle starter eventyret på 1500.
- **Gaffelskogen er ferdig og spillbar:** åtte monstre fra «Ultimate Monsters» (Nubb 1250 → Grønn-Gorm 1510), fire gåter hos trollmannen Vims (gafler, bindinger, matt i to, blandet – fem oppgaver, fire riktige på første forsøk), og minisjefen **Soppkongen** (1540), som våkner når Elo står på 1580. Tre stasjoner er åpne om gangen, i rekkefølge langs stien: lett først. Hvert monster har en svakhet, og Mike gir et råd (på engelsk) før partiet – pensumet er 2. klasse: brikker i slag, gafler, bindinger. Første seier gir 90–160 mynter, gåtene 70–90, sjefen 300; omkamp gir 20 (fire om dagen). Å slå alt gir omtrent 80 % av veien til taket; resten er dagens oppgaver og omkamper.
- **I 3D:** monstrene står langs stien, på brua og dypt i skogen, snur seg etter ham og hopper når han kommer nær. Navnet henger over hodet (★ når de er slått). «Vis vei» går til neste. Trykk på figuren eller «Møt …» åpner et ark med portrett, styrke, replikk, Mikes råd og premie → partiet (10+5, sjefen 15+10) eller gåtesiden → tilbake til skogen. Øverst står «Gaffelskogen · ★ 3/13 · Elo 1525 · Neste: Hoppsan».
- **På torget:** «Veien til 2000 Elo» viser eventyrets Elo, hvor mange mynter som mangler til neste +5, neste monster øverst blant dagens gjøremål, og de seks verdenene (sjefene er hemmelige til han kommer dit – bortsett fra Kong Magnus).
- **De fem neste verdenene** står i reglene med navn, Elo og sjef, men har ikke monstre og 3D-landskap ennå. Slår han Soppkongen før Bindingselva er bygget, fortsetter Elo å telle der, og skogen er åpen for omkamper.
- **Å tenke på:** myntene kommer nå mye fortere enn før (et monster gir like mye som flere dager ga tidligere), så prisene i avatarverkstedet og butikken er blitt billige – neste steg kan være drakter per verden, som i Mario Odyssey. Oppgavebanken har bare 60 oppgaver; verden 2 og utover trenger flere (Lichess-databasen er CC0). «Fremgang»-siden viser fortsatt den skjulte spillestyrken som «Parti».
- Nytt: `src/lib/adventure.ts` (+ test), `src/routes/eventyr.tsx`, ni nye figurer og 13 portretter i `public/monsters/`. Endret: `bondelandsbyen.html`, `world-game.ts`, `WorldSheets.tsx`, `WorldMount.tsx`, `parti.tsx`, `pusler.tsx`, `tour.ts`, `progress.ts`, `monsters.ts`, `GameShell.tsx`.
- Testet: typesjekk, 389 tester, bygg; i nettleser uten skjermkort: inn i skogen, navn og «Neste» øverst, trykk på monster → ark → parti (gitt opp: ingen mynter, Elo står), gåtestasjon løst 4 av 5 → +70 mynter og stjerne, ferdig skog med ★-skilt, Soppkongen våken → ark → parti, veipanelet med de seks verdenene, og torget som før. Ikke testet: en vunnet kamp helt gjennom i nettleser (regelen er enhetstestet), gangen helt frem til sjefen (for treg uten skjermkort), ekte iPad/iPhone.

## 44. Roligere landsby – bare turnering i hallen, færre figurer
- **Turneringshallen** viser bare turneringen (ti spillere, fem runder, premie til pallen). «Bygdecup · uten rating» mot Glime, Tinde og Vesper er borte.
- **Ingen utfordrere på torget.** Rivalene (de mystiske spillerne – TømmerTårn, FeltLegen og resten av Rivalboken) og Skyggen er slått av: ingen figurer, ingen «har fått øye på deg»-varsler, ingen kort. Gymlederen står heller ikke på torget; stigen ligger i Spillhuset som før, eksamen på skolen. På torget står nå byboerne, helten, venner og dagens kiste.
- **De tre gamle gjestene er ute av landsbyen** (de var allerede ute av skogen): ingen treningspartier mot dem i Spillhuset, ingen pokaler og Vesenboka i Huset mitt, ikke «Møt vokterne ved bålet». Leirbålet står igjen som pynt. Knappene for Vesenboka og Stjerneboka øverst er skjult, og hjelpeteksten forteller om eventyret.
- **Småting:** Rivalboken er tatt ut av knappene i Bykart; byboerne snakker om turneringen i stedet for bygdecupen; «Fremgang» i Huset mitt viser eventyrets Elo.
- Alt er slått av med én bryter (`VILLAGE_CHALLENGERS` i `world-game.ts`) og `advOn()` i 3D-fila – koden for rivaler, Skyggen og monsterplassene på torget ligger igjen og kan slås på. Rivalboken-siden (`/rivaler`) finnes fortsatt, men ingenting lenker dit.
- Testet: typesjekk, 390 tester, bygg; i nettleser: torget uten utfordrere, kartet (åtte steder), hallen, Spillhuset, Huset mitt, folk på torget, turneringskortet åpner turneringen, og skogen som før.

## 45. Gaffelskogen 2.0 – en ekte 3D-verden å løpe i
- **Ny verden, bygget fra bunnen** i egen motorkode (`src/adventure`, three.js): sol mellom trærne, gress som bøyer seg for føttene, elv, dam og foss, sopper i alle farger, klipper og Soppkongens ruin som man ser helt fra den første bakken. Skogen i `bondelandsbyen.html` brukes ikke lenger av appen (den ligger igjen for den frittstående fila). Vår egen verden og egne figurer – ingenting er hentet fra Nintendo.
- **Styringen er ny – også i Bondelandsbyen.** Stikken betyr alltid «den veien på skjermen». Venstre tommel går (stikken kommer der tommelen lander), høyre side ser seg rundt, og sveip til høyre ser til høyre (det var omvendt før). Kameraet svinger rolig inn bak ham når han løper sideveis, og Mike snur seg ikke lenger mot kameraet av seg selv når han står stille. Han akselererer og bremser mykt. PlayStation-, Xbox- og Switch-kontroller virker. C (eller kameraknappen) stiller kameraet bak ham.
- **Bevegelser:** hopp, tre hopp på rad gir et stort hopp med salto, hopp på røde sopper spretter, og ildflua Glimt kan kastes – i lufta løfter den ham litt.
- **Monstrene lever.** De rusler rundt hjemme, får øye på Mike, kommer løpende og vil spille; Hoppsan hopper i L som en springer, Pigg stormer forbi og blir svimmel, og de man ikke har nådd ennå, sover. Man kan sprette på hodet deres. Er de slått, er de venner og jubler. Trykk på et monster, så løper Mike bort til det. I møtet går kameraet ned på siden, og arket ligger ved siden av figurene.
- **Sjakk åpner verden.** Hvert slått monster og hver løst gåte er en stjerne: 2 ★ reiser Stjernebrua rute for rute, 5 ★ åpner Rotporten, 8 ★ heiser Borgporten. Når han kommer tilbake fra et vunnet parti, flyr stjernen til ham, monsteret jubler ved siden av, myntene spretter – og porten åpner seg på film.
- **Skatter:** 40 blåklokker og fem gullspringere (på toppen av kjempesoppen, bak fossen, på øya, på Springerbrettet og i Lysløypa). De gir drakter – Sopphatten (20) og Bladkappen (40) – **aldri mynter eller Elo**. Springerbrettet er tre små oppgaver der han selv er springeren og skal finne gaffelen; den tredje har en felle.
- **Venner** ser hverandre i skogen også, nå med høyde (hopp og sopper). Meldingen over nettet er derfor sju tall i stedet for seks – begge må ha den nye utgaven for å se hverandre.
- **Figurene** er bakt på nytt med skjelett og opptil elleve bevegelser hver (GMON v2, 2 MB til sammen), og Mike og Fluffy er eksportert fra landsbyen.
- **Skjermen:** sted, stjerner, blåklokker, gullspringere og Elo med mynter til neste +5; knapper for Hopp, Glimt, Vis vei og kamera; meny med hurtigreise, drakter, hint og styring. Fungerer på iPad og iPhone, liggende og stående.
- Nytt: `src/adventure/` (med tester), `components/world/AdventureMount.tsx`, `scripts/{heroes.mjs,hero-pack.ts}`, `public/monsters/{mike,fluffy}.gmon`. Endret: `bondelandsbyen.html` (styring, port), `GameShell`, `WorldMount`, `WorldSheets`, `parti.tsx`, `eventyr.tsx`, `styles.css`, `lib/{adventure,monster-*,monsters,sound,village,world-game,world-pals}.ts`.
- Testet: typesjekk, 442 tester (en robot løper hele stien fra start til ruinen med ekte fysikk), bygg; i nettleser uten skjermkort: berøringsstyring i landsbyen og skogen, gjennom porten og tilbake, monster → parti → gitt opp → tilbake, gåte løst 5 av 5 → stjerne, +70 og Elo 1505, alle tre portene, Springerbrettet, Lysløypa, sjefen, to spillere som ser hverandre og vinker, iPad liggende/stående og iPhone. **Ikke testet:** ekte iPad/iPhone (flyt, varme, minne – spillet senker kvaliteten selv om det går tregt), lyd på ekte enhet, håndkontroll, og en vunnet kamp helt gjennom i nettleser.
- **Videre:** Bindingselva (verden 2) kan nå bygges med de samme delene, og landsbyen kan få det samme lyset og gresset hvis vi vil ha ett uttrykk.

## 46. Levende skog og garderobe
- **Verden lever.** Skyskygger driver over bakken. Sommerfugler flakser rundt blomstene og viker unna Mike, øyenstikkere surrer over dammene, småfugler hopper og hakker langs stien og letter i flokk når han kommer, en flokk sirkler høyt oppe, fisk hopper i elva, ildfluer lyser under de store soppene, og det står en regnbue i skodda foran fossen. Blomster bøyer seg og småsopper klemmes sammen når han løper gjennom dem.
- **Hvert område har sitt eget lys:** Lysningen er klar, Soppskogen grønnblå og glødende, Høydene gylne og Ruinen svakt rosa. Lyset glir over når han går fra ett til et annet.
- **Monstrene har personlighet.** Hver har sine småvaner og faste replikker (Nubb: «Hvor la jeg tårnet?», Pigg: «Utvikling er for pyser!», Storsopp: «Jeg venter.»). To som står nær hverandre, snur seg og prater. De ser opp og roper «Oi!» når han svever forbi. De han har slått, følger etter ham et stykke som fans og vinker ha det. Replikkene er faste – ingen språkmodell (praten med monstrene venter vi med).
- **Mike og Fluffy lever.** Øyet til Mike følger det som er interessant (monstre, skatter – og deg, når han står stille); Fluffy snur hodet. Står han lenge, setter han seg, og etter enda en stund sovner han. Heltene har fått filtstruktur og er lysere i skyggen.
- **Garderoben** (klesknappen øverst, eller Huset mitt → Garderoben): farger på kropp, detaljer og øyne, sju hatter (blant annet nisselue, topplue, trollmannshatt og vikinghjelm), briller, solbriller og bart, sløyfe og skjerf, ryggsekk, ballong og vinger, fem spor som følger ham når han løper, og farge på Glimt. Kameraet stiller seg som et speil, og han kan prøve alt før han kjøper. Bytt mellom Mike og Fluffy øverst.
  - **Betales med mynter (30–400).** Å bruke mynter senker aldri Elo – Elo teller myntene han har vunnet, ikke saldoen.
  - **Noe kan ikke kjøpes:** Sopphatten (20 blåklokker), Bladkappen (40), Gullsporet (alle fem gullspringerne) og Mestermedaljen (slå Soppkongen).
  - **Venner ser utseendet** i skogen. I Bondelandsbyen vises fargene, men ikke hatter og andre ting ennå.
- Teknisk: `src/lib/wardrobe.ts` (regler, med tester), `Progress.closet`, `src/adventure/scene/{life,wear}.ts`, ny `hero.ts`, skyskygger og stemning i `kit.ts`/`game.ts`, vaner i `creature.ts`. Nettformatet for venner er nå åtte tall (utseendet er det åttende) – begge må ha den nye utgaven for å se hverandre. Landsbyens 3D-fil får fargene gjennom `host.tone()`/`host.tint()`.
- Testet: typesjekk, 460 tester, bygg; i nettleser uten skjermkort: alle områdene med nytt lys, fugler som letter, garderoben på iPad liggende/stående og iPhone (prøve, kjøpe, for få mynter, låste ting, bytte helt), farger i landsbyen for begge helter, en venn tegnet med farge, hatt, briller og vinger. **Ikke testet:** ekte iPad/iPhone (flyt med alt det nye – spillet senker kvaliteten selv om det går tregt), lyden av fugler og fisk på ekte enhet, og to ekte kontoer som ser hverandres utseende.
- **Videre:** vise hatter og ting også i landsbyen, flere ting per verden (drakter fra Bindingselva), og praten med monstrene.

## 47. Kveldslys i Bondelandsbyen og mer liv i Gaffelskogen

- **Bondelandsbyen** har fått tømmervegger med årringer, takstein, skodder, blomsterkasser og lykter. Lyset fra vinduene og portalen speiler seg i våt brostein. Skygger følger føttene til helten og byboerne. Røyk stiger fra pipene, vimpler vaier og nordlyset beveger seg bak skyene.
- **Gaffelskogen** har fått lys og skygge under trekronene, bark, mose, løv som daler, siv langs vannkanten og slitte steinmurer i Ruinen. Elva og dammene speiler det kameraet ser. Fossen har skum og striper av vann i bevegelse. Mike og Fluffy har fått tydeligere konturer i motlys.
- **Ytelse.** Landsbyen beregner lyset på torget én gang og kan redusere oppløsningen når spillet går tregt. På laveste kvalitet i skogen slås de nye vannspeilingene og kontaktskyggene av. Ingen endringer i sjakkregler, trener, belønninger eller lagret fremgang.
- **Kontroll.** Typesjekk, 462 tester og produksjonsbygg gikk gjennom. To nye tester dekker skyggen under trærne og hvilke vannflater som skal speile omgivelsene. Begge 3D-scenene ble sjekket lokalt i Chrome, også landsbyen i mobilbredde og skogen i nettbrettbredde. Flyt, varme og minnebruk på fysisk iPhone og iPad gjenstår å teste.

## 48. Mike, Fluffy og det nye prøverommet

- **Figurene.** Mike har fått mykere former, et blankt øye med detaljer i iris, fregner, sømmer og sko med lisser. Fluffy har fått pels som følger kroppen, tydeligere værhår, rosa ører, myke poter og en fyldigere hale. Byboerne har fått mer detaljer i øyne, pels og klær.
- **Garderoben.** Åpne Huset mitt → Garderoben eller trykk på skjorteknappen i Gaffelskogen. I prøverommet kan du snu figuren, zoome inn, bytte helt og kombinere flere ting før du handler. Kjøpsknappen gjelder bare den valgte varen. Plagg du eier kan tas av og på med én gang. Andre ting du prøver forsvinner når du lukker garderoben.
- **Klær.** Vintergenseren koster 60 mynter, skogvokterjakken 120 og stjernefrakken 180. Begge heltene deler garderobe, og ermene følger potene til Fluffy. Hatter, briller, skjerf, ryggsekker og vinger har fått flere detaljer. Å bruke mynter påvirker fortsatt ikke Elo.
- **Begge verdener.** Landsbyen og skogen bruker samme plagg og festepunkter for spilleren og vennene. De nye filene ligger i `src/adventure/scene/` (`tailor.ts`, `fitting-room.ts`, `town-wear.ts` og `wear.test.ts`). Figurene i `public/monsters/` er bygget på nytt. De to nye bitene for klær kommer sist i koden for utseendet. Gamle antrekk fungerer fortsatt. Venner med en eldre spillversjon må oppdatere for å se spillere som bruker de nye klærne.
- **Kontroll.** Typesjekk, 468 tester og produksjonsbygg gikk gjennom. De nye testene dekker blant annet kjøp, gamle antrekk og festepunktene til begge figurene. Prøverommet ble sjekket lokalt i nettleser med begge figurer, kombinasjoner av plagg, rotasjon, zoom og stående og liggende mobilformat. En simulert venn ble sjekket i landsbyen. Ytelse på fysisk iPhone og iPad, kjøp på en ekte konto og samspill mellom to innloggede spillere er ikke testet i denne runden.

## 49. Soppkongen våkner, og portene holder tett
- **Feilen med 1580:** Førstepremiene i Gaffelskogen var til sammen 1300 mynter = 1565 Elo, mens Soppkongen krevde 1580. Den som hadde slått alle, sto fast og måtte samle 300 mynter et annet sted. Det var en regel jeg hadde laget med vilje («resten kommer fra omkamper») – og den var feil.
  - **Ny regel:** Har han slått alle på stien i en verden, står Elo-tallet på taket og minisjefen våkner – uansett hvor mange mynter det ble (`pathCleared` i `adventure.ts`). Tobias trenger ikke gjøre noe: neste gang han åpner spillet, står han på 1580 og Soppkongen er våken.
  - **Premiene er rettet** så de går opp: åtte monstre 100–200 og fire gåter 100–130 = 1600 mynter = nøyaktig 1580. En test krever det samme av hver ny verden.
  - Soppkongen sier nå hva som vekker ham: «alle i skogen er slått – N igjen – eller 1580 Elo».
- **Snarveiene til Ruinen er tettet.** Tre feil i bevegelsen gjorde at man kom opp nesten hvor som helst: man kunne løpe sakte opp en loddrett vegg, bli løftet opp klippen på vei opp i et hopp, og bli skjøvet gjennom fjellet av steinhella over fossen. Dessuten sto begge portene fritt, så man kunne gå rundt dem.
  - **Bratt er bratt:** en skrent som er for bratt til å stå i, er en vegg. Han går ikke inn i den, blir ikke løftet oppover den, sklir ned om han lander i den, og får ikke satset derfra.
  - **Portene står i fjellet:** Rotporten er flyttet opp i kløfta der veien går gjennom klippen, og Borgporten har fått en mur fra hvert tårn inn i bergveggen.
  - **Stjernebrua** lander nå plant på begge bredder (elleve ruter), så man går rett ut på den uten å hoppe.
  - **Stjernesløret:** bak hver stengt port går en linje tvers over hele verden – langs sørbredden av elva, toppen av klippen og toppen av muren – som ingen kommer gjennom før stjernene er vunnet, verken over fjellet eller gjennom lufta. Den synes bare som et svakt slør av stjerner der man kommer borti den, og da står det hvor mange stjerner som mangler. Øya i elva og hula bak fossen er fortsatt hemmeligheter man kan finne.
  - Står han bak en stengt port når spillet åpnes (et gammelt lagret sted), settes han pent tilbake.
- Teknisk: `fences` i `LevelShape` og `Ground.fenced` (`ground.ts`), bratt-regelen og sløret i `stepHero` (`controller.ts`), `DOORS`, `WINGS`, `BRIDGE`, `FENCES` i `gaffelskogen.ts`, `veil` i `forest.ts`.
- Testet: typesjekk, 482 tester, bygg. Roboter løper mot hver stengt port langs hele verdens bredde – rett på, i sikksakk, med hopp, Glimt, støvler og kappe – og ingen kommer gjennom; landskapet holder også uten sløret, bortsett fra ett sted (fra rampen opp på kanten ved Rotporten), og der tar sløret imot. Hovedstien kan gås fra start til arenaen uten ett hopp. I nettleser uten skjermkort: Tobias sin stilling (alle slått, 1300 mynter) gir 1580 og «Utfordre Soppkongen», og seieren gir +300 og 1595. **Ikke testet:** ekte iPad/iPhone, og hvordan de nye bratt-reglene kjennes i fingrene.
- **Videre:** etter Soppkongen står det «Bindingselva åpner snart» – verden 2 er neste store jobb.

## 50. En ny Bondelandsby med Mike-akademiet og Turneringshallen

- **Torget og husene.** Seks nye fasader med tømmer, glassmalerier, skilt og lys. Bykartet viser husene, byggetomta og porten til Gaffelskogen. Skiltene og dørene ute virker fortsatt.
- **Inne i landsbyen.** Mike Skolen, Turneringshallen, Spillhuset, Butikken, Huset mitt og Kinosalen har hvert sitt møblerte 3D-rom. Spilleren kan bevege seg foran møblene med WASD eller trykk på gulvet. Mike og Fluffy tar med klærne sine. Iver, Selje, Rusk, Lumi og Bris ønsker velkommen. Ute på torget fortsetter de der de var. Hjemme står pokaler for opptjente pallplasser, og skapet viser de siste tre som finnes i turneringshistorikken.
- **Mike Skolen.** Skiltet følger dagens timeplan. I akademiet kan man velge taktikk, åpninger, mesterpartier, sluttspill, spill med klokke og oppgaver fra mønstrene i Mikes notatbok. Fri øving gir ingen timepoeng. Vanlige timer, karakterer, eksamen, turneringsuke og repertoar bruker fortsatt skolens regler.
- **Turneringshallen.** Se mulige motstandere, spillestil og tempo før påmelding. Inne i hallen vises bord, farge, motstander, runde og valgt tid. I turneringen kan man bla i tidligere runder og følge antall ferdige bord. Resultater vises først når de er synlige i den vanlige tabellen. De tre nivåene, trekningen, fem runder, Buchholz og premiene er bevart.
- **Teknisk.** Rommene lages ved første besøk i eksisterende WebGL-visning. Kart og snarveier bruker de samme handlingene som før. `village-rooms.ts` henter fakta fra timeplanen og turneringen. `AcademyRooms.tsx` gjenbruker skolens brett og treningspartier. Husene har egne illustrasjoner i `HouseCrest.tsx` og stil i `venues.css`. Ingen endring av sjakkmotorer, tidsbruk, Elo, myntregler, lagring eller Gaffelskogen.
- **Kontrollert lokalt.** Typesjekk, 487 tester og produksjonsbygg bestått. Fem nye tester dekker timeplanen, pokalene, resultatvisningen, botenes rating og tempo og svakere boters ujevne tidsbruk. I nettleseren ble begge avatarene, seks hus, kart, skogport, skoleøvelser og et turneringsparti med overgang til neste runde prøvd. En separat lokal motortest ga lovlige trekk fra Maia 3 med begge farger og fra Stockfish før Maia var klar, for Mike og i et enkelt sluttspill.
- **Gjenstår å prøve i drift.** Fysisk iPad, synkronisering mellom ekte kontoer, vennespill, stemme og YouTube-avspilling. Vite varsler om store filer, blant annet den separat lastede landsbyen. Følg med på ytelsen på eldre nettbrett.

## 51. Soppkongen i Gaffelskogen

- **I ruinen.** Åtte sjakkstjerner åpner borgporten. Kongen våkner når alle stasjonene i skogen er fullført eller eventyrtallet når 1580. Velg «Kjemp i ruinen» eller spill det opprinnelige partiet på 1540 med 15 + 10. Sjakkmotorene, botenes tidsbruk og resten av verdenene er uendret.
- **Tre faser.** Løp unna varslede baner, hopp over brikker og kast Glimt med F eller skjermknappen i de tre sekundene skjoldet er nede. Ni vanlige treff tar kongens ni liv. Tårn og bønder kommer først, deretter løpere, springere og giftsporer. Dronningen kombinerer baner på en smalere arena. Mike og Fluffy kan begge spille. Replikkene er tekst, med eksisterende lyd i skogen.
- **Sjakk under press.** Arenaen stanser når en brikke treffer. Brettet gir 30 sekunder på hele kombinasjonen, med automatiske svar. 18 lokale oppgaver fra 1453 til 1588 har egne forklaringer. Feil eller utløpt tid koster ett hjerte og viser neste riktige trekk. Riktig løsning gir skjold, og en løsning på høyst ti sekunder gir dobbelt treff med Superglimt. Etter tre tapte hjerter kan spilleren starte på nytt fra oppnådd fase.
- **Finalen.** Løs oppgaven på 1539 med dronningoffer og springergaffel. Første seier i arenaen gir 300 mynter og 100 XP. Seieren deler første myntpremie med det klassiske partiet. Kronen og kappen ligger i garderoben, pokalen står hjemme og Lillekongen følger spilleren i skogen. Kronen i ruinen gir adgang til fri øving. Gaffelskogen beholder stjernetallet sitt mens Bindingselva venter.
- **Kontrollert lokalt.** Typesjekk, 498 tester i 46 filer og produksjonsbygg. Elleve nye tester dekker blant annet alle oppgavelinjene, en hel kamp, tap, lagring, belønninger og pokal. Testprofiler i nettleser ble brukt til å prøve begge figurer, Glimt, Superglimt, feiltrekk, tidsavbrudd, fase tre, siste kombinasjon, seier, omkamp og garderobe i ulike vindusstørrelser. Finalen ble også prøvd separat fra en lokal teststilling. Ingen testprofil eller snarvei er lagt inn i spillet. Publisering og test med ekte konto gjenstår hos Mattias.

## 52. Reisen til Bindingselva

- Etter seieren over Soppkongen i arenaen eller i partiet på 1540 Elo åpner det seg en portal bak tronen. Spillere som allerede har vunnet, slipper å slå ham på nytt. Kronen gir fortsatt omkamp.
- Lillekongen og Mike har hver sin tekstreplikk. Reisen går gjennom runeringen og over en månebelyst elvedal med nordlys, fosser, tåke, en skadet hengebro og Elveborgen i det fjerne. Spilleren kan gå videre i dialogen eller hoppe over hele reisen. Redusert bevegelse gir et rolig kamerabilde.
- På Tåkebrygga kan Mike eller Fluffy gå rundt, hoppe og se seg omkring. Send Glimt over vannet med F eller skjermknappen for å få et glimt av det som svømmer under overflaten.
- Etter første ankomst lagres `adventure.riverDock`. Menyen i Gaffelskogen gir da hurtigreise til brygga. Portalen i ruinen spiller fortsatt hele reisen. Fra brygga går turen tilbake til ruinen eller landsbyen. Ingen nye mynter, XP eller endringer i Elo.
- Dette er første del av verden 2. Området på den andre siden av elva, fiendene og sjakkoppgavene kommer i senere deler.
- Kontrollert lokalt med typesjekk, 506 tester i 48 filer og produksjonsbygg. Testet begge avatarene, låst og åpen portal, dialog, hopp over, Glimt, retur, omkampmenyen og lagret hurtigreise i nettleser med lokale testprofiler. Sjekket mobil- og nettbrettstørrelser i nettleseren. Fysisk iPad og publisert Lovable-versjon gjenstår.

## 53. Bindingselva fra Tåkebrygga til Elveborgen

- Mike og Fluffy kan følge en sammenhengende vei langs elva. Send Glimt med F eller stjerneknappen på Tåkebrygga. Tolv runesteiner stiger fra vannet og fører til Den druknede landsbyen.
- I Hviskeskogen blinker øyne mellom røttene. Fra hengebroen ved De tusen fossene går veien ned i Månegrotta, der fisk svømmer over lysende krystaller. I Skyggesumpen skimtes lyn mellom døde trær. Redusert bevegelse slår av lynet.
- Ved De bundne ruinene kan spilleren sende Glimt langs en diagonal på et stort sjakkbrett. Løperen på b6 binder springeren på d4 til kongen på e3. Stillingen er kontrollert med chess.js. Elveborgen er siste stopp. Porten er stengt. Fiender, nye sjakkoppgaver og sjefskamp gjenstår.
- Elvekartet viser sju steder og gir fri reise tilbake til besøkte steder. Månegrotta hører til fossene. Kartet setter reisen på pause. Escape lukker kartet. Høyeste besøkte stopp lagres i `adventure.riverBank` etter ankomst. Utforskning endrer ingen belønninger, sjakkmotorer, klokker eller Elo.
- Typesjekk, 511 tester i 48 filer og produksjonsbygg bestått lokalt. Testene dekker blant annet kamera, ferdsel begge veier, kart, lagring og bindingen. Prøvd med Mike og Fluffy på lokale testprofiler i nettleser med brede og smale vinduer, inkludert retur til et lagret sted etter ny innlasting. Ingen testprofiler eller snarveier ligger i spillkoden. Ekte konto, fysisk iPad og publisert Lovable-versjon er ikke testet.

## 54. Alf – et eksperiment som lever i Gaffelskogen
- **Hva han er:** Ideene fra Alf-prosjektet (kropp med behov, instinkt → vane → prøving, fargen som viser tilstand, dagbok, «språkmodellen bestemmer aldri») sluppet løs i skogen som en egen skapning. Han er ikke en motstander og ikke en del av reglene. Han bor vest i Lysningen.
- **Han lever:** energi, sult og søvn. Han hviler, spiser, går på oppdagelsesferd, leter etter ting, bygger, synger og hilser. Lykta på følehornet er grønn når han har det bra, gul når han er sulten, blå når han sover.
- **Han lærer:** for hver situasjon husker han hvor godt hver handling gikk. Det som har gått godt mange ganger, blir en vane. Alt han kan, har han erfart selv.
- **Han forvandles:** når han har spist nok stjernebær, spinner han seg inn i en puppe og kommer ut med en ny kropp. Det han har gjort mest av siden sist, vokser (gått mye → lengre bein, bygget → armer, sunget → kam, vært sammen med helten → flere øyne, sovet → rundere, ute om kvelden → lysende flekker), og resten krymper. To Alfer blir aldri like, og Tobias former sin ved hvordan han spiller.
- **Han bygger og synger:** byggverkene vokser etter en regel på åtte tall som han selv endrer mellom hvert byggverk og beholder når han liker resultatet bedre. Smaken hans følger kroppen. Sangen skriver han om på samme måte. **Ingen har tegnet eller bestemt hva det blir.**
- **Sjakken er maten:** 20 mynter vunnet ved brettet = ett stjernebær. Uten bær sover han mer og bygger mindre. Han dør aldri, mister aldri noe, og skal aldri brukes til å gi dårlig samvittighet.
- **Han lever videre** når ingen ser på (saktere, og høyst tilsvarende et døgn om gangen), og følger de samme portene som helten.
- **Hils på Alf** åpner et kort med hvordan han har det, hva han har lært og dagboka hans.
- Teknisk: `src/adventure/alf.ts` (ren logikk), `scene/alf.ts` (kropp og byggverk), `Progress.alf` og `Progress.alfFood`, `ALF_PLACES` i `gaffelskogen.ts`, `AlfCard` i `AdventureMount.tsx`.
- Testet: typesjekk og alle 525 tester på den sammenslåtte versjonen (kjørt på Macen). **Bygg og prøving i nettleser er gjort på versjonen før de fire siste oppdateringene (ny landsby, Soppkongen-kampen, reisen og Bindingselva), ikke på den sammenslåtte** – filoverføringen fra Macen ble avvist denne gangen, så sammenslåingen er gjort direkte i mappen. Testene spiller liv om igjen fra samme frø, viser at han ikke dør uten mat, at han får vaner, at kroppen følger livet, at to liv ender ulikt, at alt han bygger kan stå, at han finner fram i den ekte skogen og aldri går bak en stengt port. I nettleser uten skjermkort: fødsel, hilsing, kort, bær etter en seier, lagring. **Ikke testet:** ekte iPad/iPhone, lyden av sangen, og hvordan tempoet kjennes over flere dager – tallene (hvor fort han spiser, vokser og bygger) er mitt første anslag og må trolig justeres.
- **Ærlig om «gjennombrudd»:** dette er et åpent eksperiment, ikke et bevis på noe. Det nye er at alt henger sammen – det han gjør former kroppen, kroppen former hva han liker, og det han liker former hva han bygger – så utfallet er ikke bestemt av oss. Om det blir noe mer enn sjarmerende, vet vi først når han har levd en stund.
- **Videre (ideer):** venner ser hverandres Alf, han bruker ting Tobias gir ham, han lærer av Tobias sine partier (åpninger, motiver), flere Alfer som møtes.

## 55. Alf får en hjerne som vokser, og han drømmer
- **Et ekte nett av nerveceller.** Tabellen han lærte med, er byttet ut. Hjernen har ti sanser (energi, sult, søvn, om han bærer noe, om helten er nær, kveld, bær, glede), sju handlinger, og celler han gror selv imellom. Han blir født med 23 celler og svake, tilfeldige tråder. Ingen har trent nettet.
- **Slik lærer han:** trådene som var med på et valg, styrkes når det gikk bedre enn han pleier å ha det, og svekkes når det gikk dårligere. Instinktet tar bare over når kroppen må (helt utslitt, veldig sulten).
- **Hjernen vokser med kroppen:** ved hver forvandling gror han nye celler der det er mest liv, tråder han ikke bruker visner, og celler ingen lytter til forsvinner. Taket er 302 celler – like mange som rundormen C. elegans.
- **Han drømmer:** når han sover, spiller han om igjen de minnene som gikk best, og lærer av dem en gang til. Samtidig blekner alle tråder en anelse. I skogen vises en tankeboble over ham, og dagboka kan si «Alf drømte om byggverket sitt».
- **Lynnet teller mer:** det han liker i seg selv, gir ham litt ekstra glede. Seks Alfer med samme mat ble til vandrere, soveglade, byggere og sangere.
- **Hjernen kan ses:** kortet viser nettet slik det er akkurat nå, hvor mye som er vane, prøving og instinkt, og om valgene går bedre enn da han var nyfødt.
- **En Alf som levde fra før,** beholder kroppen, byggverkene og sangen, og får en nyfødt hjerne.
- **Målt (16 liv i hver gruppe, 12 000 steg, lite mat):** gjennomsnittlig velvære 0,42 med læring og drømmer, 0,38 med læring uten drømmer, 0,35 uten læring. «Lykke per valg» 0,31 / 0,33 / 0,20. Forvandlinger 10,6 / 10,5 / 9,3. Læringen virker altså; drømmene gir en liten forskjell som kan være tilfeldig. Av tolv Alfer lærte alle å hvile når de er trøtte og spise når de er sultne, ti å bygge inn det de bærer, og elleve av tolv å hilse når helten kommer.
- **Ærlig:** nettet lærer det grove. Det skiller lite mellom nesten like situasjoner ennå, og cellene han gror, brukes mindre enn de direkte trådene fra sans til handling. Det er dette som kan utvikles videre.
- Teknisk: `think`, `teach`, `grow`, `dream`, `sense`, `prefer` i `src/adventure/alf.ts`. Tilstanden er versjon 2 (`cells`, `from`, `to`, `w`, `mem`), 12–17 kB på det meste.
- Testet: typesjekk og alle tester. Ikke bygg og ikke nettleser på den sammenslåtte versjonen (samme grunn som sist), og ikke ekte iPad/iPhone.
- **Videre:** starte med koblingskartet til rundormen i stedet for tilfeldige tråder og måle forskjellen, la hjernen styre beina, egg og arv.

## 56. Vokterne i Bindingselva

- Fra Tåkebrygga leder Elveånden helten mot Myrtrollet, Skyggespinneren, Nattflygeren, Tåkeulven og Den falne ridderen. Elveormen i grotta gir et skjold som tåler ett treff.
- Hver kamp starter med tre hjerter. Gå ut av farefeltet eller hopp like før treffet. Kast Glimt med F eller stjerneknappen når gullringen vises. To eller tre treff bryter lenkene.
- Lilla Bindeglød utløser en av ti sjakkoppgaver fra den lokale oppgavebanken. Spill hele varianten på 30 sekunder fra brettet er klart. Riktig svar gir skjold, og løsning på høyst ti sekunder gir også dobbelt treff med neste Glimt. Feil eller utløpt tid koster ett hjerte. Hver oppgave har en kort forklaring.
- Frie voktere tenner hver sin krystall ved Elveborgen. Velg en som reisefølge eller bruk «Øv» på Elvekartet for en vennskapskamp uten ny belønning. «Utforsk i fred» lar spilleren gå den samme stien uten kamp. Valg av følge og fredelig tur gjelder denne reisen. Frigjorte voktere lagres.
- Porten er fortsatt stengt. Elvetrollet og sjakkstasjonene i verden 2 er egne steg. Sjakkmotorer, botenes tidsbruk, Elo og belønningene fra vanlige partier er uendret.
- Typesjekk, 540 tester i 50 filer og produksjonsbygg bestått. Testene dekker alle fem kampene, tidsfristen, sjakklinjene, lagring, vennskapskamper, krystaller og grafikkbudsjett. Prøvespilt med Mike og Fluffy i lokal nettleser med testprofiler på stor og smal skjerm. Gjenstår å teste på fysisk mobil og med innlogget konto i Lovable.

## 57. Skogstrollet Alf

- Alf har fått en kropp i 3D inspirert av bildet Mattias la ved. Store spisse ører, hvit hårtopp, øyne med fargespill, fregner, smil, nålestripet dress, vest, slips, lenke og sko. Lyset i brosjen følger humøret. Han blunker, ser mot helten, nikker, går, hilser og sover.
- To øyne og to bein gir ham en fast silhuett. Etter forvandlinger endres størrelsen på øynene, lengden på beina, armene, hårkammen, kroppsformen, lysflekkene, halen og hornene. Eksisterende liv, hjernen, drømmene, sangen, byggverkene og lagringsformatet er beholdt.
- I Gaffelskogen kan du hilse på Alf på vanlig måte eller velge «Se Alf i skoglysningen» i menyen. Menyvalget viser kroppen og dagboka uten å gi en hilsen. Dra eller trykk på pilene for å snu ham. Forstørrelsesglasset gir nærbilde. Den lille fuglen er foreløpig en del av kulissene.
- Én figur brukes både i skogen og i lysningen. Smådetaljer i hår og dress utelates på avstand. Ingen nye nedlastede modeller, teksturer eller lydfiler.
- Typesjekk, 544 tester i 51 filer og produksjonsbygg bestod. Fire nye tester sjekker blant annet at livet bevares, at den gamle geometrien frigjøres og at både små og store gener gir gyldige modeller. Prøvespilt lokalt med Mike og Fluffy, hilsen, meny, zoom, rotasjon og retur. Stående og liggende mobilformat er sjekket i nettleser. Fysisk mobil og publisert Lovable er ikke testet.

## 58. Forsøk med to tegn utenfor spillet

- Kjør `bun scripts/alf-signals.ts`. To nyfødte nett låner hver to sanseinnganger og to valg. Bare avsenderen får vite hvilken side som er riktig. Bare mottakeren velger side etter å ha sett et tegn. Begge lærer av samme treff eller bom med Alfs eksisterende `teach`. Ingen av tegnene har en bestemt betydning på forhånd. Vanlig liv, vekst og drømmer er ikke med i testen.
- Etter 2 000 runder for hvert av 64 par ble beregnet forventet treffandel 88,59 % med egen partner, 49,39 % med alle andre partnere, 50 % uten informasjon og 11,41 % med ombyttede tegn. Blant 61 par over 80 % brukte 31 det første tegnet for venstre, mens 30 brukte det andre. Forsøket er deterministisk. Prosentene regnes ut fra valgsannsynlighetene på begge sider med like stor vekt.
- Tegnene, valgene og belønningen ble gitt av forsøket. Dette viser en lært kobling i en enkel oppgave, og sier foreløpig ingenting om hvordan Alf vil samarbeide med Tobias. Skriptet leser ingen spillerdata, kjøres separat og har ingen effekt i spillet.
- Neste idé er å la fuglen og Alf lære å vise vei og teste om de kan gjenbruke eller endre tegnene når kartet eller partneren byttes.

## 59. Alf får muskler, egne mål og egne ferdigheter

- Hjernen i `src/adventure/alf.ts` er skrevet om. De sju ferdige handlingene (hvile, spise, utforske, lete, bygge, synge, hilse) er borte. Alf har fått 46 sanser, tre drifter (lage noe, lage lyd, selskap) og ni muskler (hvile, snu seg mot venstre, snu seg mot høyre, gå dit han ser, ta, sette ned, spise, lage lyd, vinke). Resten finner han ut selv.
- **Celler.** Hver gang han ser at en muskel fører til noe, gror det en celle for akkurat det («ta» → «bærer noe»). Cellen lærer en regel for når det skjer, av bommene regelen ikke forklarer. Eksempel han kommer fram til selv: «Når han setter ned mens han bærer noe og er ved en byggeplass: byggverket vokser.» Å snu seg og å gå har egne celler for hver blikkretning.
- **Tanke.** Han kjeder cellene bakover fra det han vil, til noe han kan gjøre nå. Han går utenom veier han venter seg at koster det han bærer, eller en lang tur. Kortet viser kjeden («Da må han først komme til et funnsted. Derfor: han går mot et funnsted.»).
- **Egne mål.** Målene velger han blant det han selv har fått til å skje: det kroppen og driftene ber om, det han blir flinkere til, det som er nytt, og det han liker fra fødselen. Det som ikke lenger endrer seg, kjeder ham.
- **Egne ferdigheter.** I søvne blir avslutninger som går igjen i rekkene som nådde et mål, til nye handlinger. De kan inngå i neste ferdighet. Eksempel fra et prøveliv: «snur seg mot høyre, så tar, så går dit han ser, så setter ned».
- **Målt** med `bun scripts/alf-brain.ts` (tolv liv på 12 000 steg, flat prøveskog, 60 m mellom områdene). Tallene er snitt per liv:

  | | biter bygget | ferdige byggverk | mål nådd | celler | ferdigheter | lagret |
  |---|---|---|---|---|---|---|
  | hele hjernen | 169 | 6,0 | 93 % | 384 | 11 | 41 kB |
  | uten søvnarbeid | 170 | 5,4 | 92 % | 149 | 0 | 19 kB |
  | uten tanke | 33 | 0,0 | 59 % | 152 | 3 | 19 kB |
  | uten læring | 20 | 0,0 | – | 0 | 0 | 5 kB |

  Tanken gir fem ganger så mange biter som mål uten plan. **Ferdighetene gir ikke flere biter** (169 mot 170). De gir litt flere ferdige byggverk og dobler det som lagres. Det er verdt å se på om de skal brukes annerledes.
- Den forrige hjernen (55), som hadde «bygge» som ferdig handling, bygde 209 biter og 7,8 byggverk i samme forsøk. Den nye ligger på omtrent 80 % av det. Kroppen har det litt dårligere (0,43 mot 0,54 på en skala fra −1 til 1), fordi alt nå gjøres med musklene.
- I den ekte skogen (seks liv): med alle porter åpne bygde han mellom 83 og 336 biter og gjorde ferdig 2–15 byggverk på 30 000 steg. Med bare den første lysningen åpen bygde han 96–274 biter og 3–11 byggverk på 12 000 steg. Første bit kom etter mellom 240 og 1 300 steg. Spredningen er stor: driftene er ulike, og noen liv bruker lang tid på å få regelen for bygging på plass.
- En Alf som er lagret fra før, beholder kropp, byggverk, sang og dagbok, og får en nyfødt hjerne. I prøvelivene kom første bit etter om lag 560 steg. Dagboka sier fra: «Alf fikk en ny og større hjerne. Nå må han finne ut av alt selv – helt fra musklene.»
- Lagret Alf er opptil ca. 45 kB (målt over 40 liv på 20 000 steg). Før var den ca. 13 kB. Taket er 384 celler og 32 ferdigheter.
- `scripts/alf-v2-net.ts` holder på Alfs første nervesystem, så tegn-forsøket (58) kan kjøres om igjen. Det er kontrollert mot den gamle koden på 20 000 kall uten avvik. Selve tegn-forsøket er ikke kjørt på nytt herfra.
- Kortet om Alf viser nå hva han vil, hvordan han tenker, ferdighetene og det han har funnet ut. Hjernetegningen er høyere enn før (46 sanser til venstre). En ny ferdighet gir en tittel i skogen når helten er nær.
- Kontrollert: typesjekk og alle tester i prosjektmappen, Alf-testene med seks ulike frøsett, 40 lange liv med lagring og lasting underveis, og at samme lagring gir samme liv videre.
- Ikke kontrollert: produksjonsbygg (lar seg ikke kjøre i verktøyet jeg har på Macen), kortet og hjernetegningen på skjerm, og iPad og iPhone. Noen må se at tegningen passer i boka til Alf.
- Vurdert, ikke tatt inn: koblingsskjemaet til rundormen C. elegans (OpenWorm ConnectomeToolbox, 302 nerveceller) – lisensen for gjenbruk står ikke på siden, og hjernen har ikke noe sted der et ferdig koblingsskjema gjør nytte. Fluehjerne-prosjektene (eonsystemspbc/fly-brain, ca. 138 000 nerveceller, GPL-2.0; flybody, Apache-2.0) krever Python og grafikkort og kan ikke kjøre i spillet.

## 60. Bindingselva og Vargoth

- Sju områder med hvert sitt segl. Fem voktere, redning av Lillekongen, tre brospenn, båt med strøm og to skjulte brygger, giftfeller og 75 elveperler. Fredelig utforskning og perler gir ingen sjakkseier.
- 12 motstandere fra 1580 til 1635 og åtte gåteserier med fem stillinger hver. Vinn et parti eller klar fire av fem på første forsøk for å få områdets segl. I ruinene må Den falne ridderen slås i et parti.
- Sju segl og minst 1640 eventyr-Elo kreves ved Elveborgen. Unngå vannkanonen, treff tre skjell med Glimt, hopp mellom synkende steiner og løs tre lenker med 30 sekunder per stilling. Faser og løste lenker lagres.
- Bare seier i sluttpartiet mot Vargoth på 1640 med 15 + 10 åpner porten til Kongeveien. Ved tap eller remis kan spilleren prøve partiet på nytt. Samme sjakkmotorer, skjulte spillestyrke og tidsbruk som før.
- Første seier gir 500 mynter, 200 XP, dragerustning, elvekappe, Drageglimt, pokal og et egg som klekkes på tur langs elva. Dagslyset vender tilbake. Portalplassen kobler landsbyen til reisemålene. Selve Kongeveien kommer i neste kapittel.
- Sjekket typesjekk, 557 tester og produksjonsbygg. Lokal prøveprofil i nettleser med 1635 og 1640, lenker, omlasting, sluttparti, oppgivelse og omkamp. Seier og belønninger er testet i logikken og med egen seiersprofil. Ingen fullspilt seier mot motoren eller test på fysisk mobil.

## 61. Alf finner maten sin selv

- **Bærbusker i Gaffelskogen.** Ni busker (`ALF_PLACES.bushes`: tre i Lysningen, to i hvert av de andre områdene), tegnet av `scene/alf-bushes.ts`. Hver busk har tre klaser. En klase han har plukket, vokser ut igjen på om lag 110 steg – fra liten grønn kart til modne røde bær. Buskene er hans; helten kan ikke plukke.
- **Sjakken gir ikke lenger mat.** Hver 20. mynt vunnet ved brettet er ett stjernestøv, og stjernestøv gir bare vekst: nok av det, og han spinner seg inn. Om han er sulten, har ingenting med spilleren å gjøre. Kortet sier «bær i sekken – han finner dem selv på buskene i skogen» og «stjernestøv til neste forvandling – du gir ham stjernestøv ved å vinne i sjakk».
- **Han må finne ut av det selv.** To nye sanser (ser mot bær, ved bærbusk), en sekk med plass til fem bær, og blikket kan snu seg mot busker med modne bær. `ta` ved en slik busk plukker ett bær, `spise` spiser ett fra sekken. Ingen ny refleks, ingen regel og ikke noe mål er lagt inn. En grip-refleks ble prøvd og målt, og tatt ut igjen: den ga ingen tydelig bedring for de livene som strevde.
- **Kart i beina.** Han gikk seg fast bak bekker: minst ett av seks liv ble stående i en lomme og sulte. Nå kjenner beina bakken i halvmeters ruter (alt som henger sammen med stien), han setter bare foten der, går rett fram når det går og finner ellers veien rundt (`wayRound`). En Alf som alt står utenfor kartet, kravler inn igjen (`ashore`). Dette gjelder også den Alf som lever hos spillerne i dag.
- **Tanken bytter ikke lenger det ene mot det andre.** Ett liv sultet ved siden av fulle busker fordi planen ordnet det som manglet med et grep som rev ned det som alt var på plass – og så omvendt, fram og tilbake. Nå velger han aldri en slik vei (`keep` i `thinker`). Å gå bort for å hente noe og komme tilbake er fremdeles lov.
- **Fullt hode kan lære nytt.** Med 384 celler slapp ingenting nytt inn, så en gammel Alf lærte aldri buskene. Nå viker den cellen som er minst verdt (`worth`), aldri en av de 48 nyeste. Står fire uferdige byggverk, viker det minste, så han alltid kan bygge der han står.
- **En Alf fra før beholder alt.** Lagringen går fra v3 til v4: cellene, ferdighetene, byggverkene, kroppen og dagboka er som før, stjernebær han hadde spart, blir stjernestøv, og han får tre bær i sekken. Første utkast av flyttingen forkastet hver eneste v3-lagring (tabellene per hendelse hadde feil lengde). Det ble oppdaget med en ekte lagring før noe var levert, og derfor ligger en ekte v3-lagring i `src/adventure/alf-v3-save.ts` med en test som flytter den.
- **Målt i den ekte skogen**, 30 «dager» à 1200 steg (halvparten mens ingen ser på), seks liv per rad. Biter bygget på 30 dager – før (v3, fire liv per rad): 220 uten mynter, 74 med 40 mynter om dagen, 230 med 120. Nå: 228 (101–335), 339 (214–434) og 345 (219–453); bare Lysningen åpen, 40 mynter: 465 (361–541). Sulten: før 99, 91 og 68 % av tiden; nå 16, 10 og 8 % (i uke fire 15, 6 og 5 %). Skrubbsulten nå: 36 % første dag (14 % i Lysningen), 3–6 % over alle 30 dagene og 1–3 % i uke fire. Alle 24 livene lærte regelen «ta ved bærbusk» (tillit 0,99–1,00), spiser om lag 16 bær om dagen, og de fleste satte selv sammen en ferdighet for det («går dit han ser, så tar, så spiser»).
- **Nyfødte** (96 liv, 6000 steg): første bær etter 105–261 steg i midten, ni av ti innen 770, det tregeste 5132. Regelen sitter etter 850–1000 steg i midten, ni av ti innen 2600. Ett av de 96 livene hadde ikke lært den etter 6000 steg og var skrubbsulten over 80 % av tiden.
- **Gamle Alfer** (ni liv fra v3-koden, tre på 5 dager og seks på 25 dager med fullt hode): alle celler like etter flyttingen, første bær plukket etter 42–878 steg, alle lærte regelen. De første 1–4 dagene var noen skrubbsultne mye av tiden (opptil 100 % en enkelt dag), deretter 0–30 %.
- **Hjernen sammenlignet** (`bun scripts/alf-brain.ts`, flat prøveskog, 12 liv à 12 000 steg, 60 mynter per 1200 steg). Hele hjernen: 121,6 biter, 3,00 ferdige byggverk, 94 % av målene nådd, 384 celler, 12,0 ferdigheter, 162 bær spist, skrubbsulten 4 %, 41,3 kB. Uten søvnarbeid: 138,3 biter, 3,67, 95 %, 188 celler, ingen ferdigheter, 161 bær, 5 %, 24,1 kB. Uten tanke: 26,1 biter, ingen ferdige, 54 %, 117 bær, skrubbsulten 32 %. Uten læring: 13,4 biter, 83 bær, skrubbsulten 50 %. Han trenger altså hjernen for å bli mett. Ferdighetene gir fremdeles ikke mer bygging.
- **Sjekket.** I skyen: typesjekk; de 25 Alf-testene med ti ulike sett frø; 40 liv à 20 000 steg med lagring og lasting hvert 500. steg (ingen ugyldig lagring, samme liv etter lasting, største lagring 44,2 kB, aldri utenfor gangbar grunn, 600 steg borte på 9–18 ms); i nettleser med programvaregrafikk: buskene full, halvvoksen og tom, 2500 steg i spillsløyfa og 7000 steg i spillets skog (88 bær plukket, 91 spist), kortet med nye tekster, ingen feil i konsollen. På Macen: typesjekk og 562 av 562 tester (52 filer), deriblant plasseringen av buskene og veien til dem i skogen slik den er der.
- **Ikke sjekket.** Produksjonsbygg er ikke kjørt (det går ikke i Mac-miljøet mitt). Buskene er sett i en eldre utgave av spillet i skyen, ikke i dagens med trollfiguren, og ikke på iPad eller iPhone. Kortets tekster er satt inn med samme linjer på Macen, men ikke sett der.
- **Kjent svakhet.** En enhet som fremdeles kjører forrige utgave, kjenner ikke igjen en v4-lagring og lar en ny Alf bli født – det samme som ved forrige ombygging. Sammen med sammenslåingen av lagringer fra to enheter (`src/lib/sync-merge.ts`, som kan ødelegge en Alf) er dette ikke rettet.
