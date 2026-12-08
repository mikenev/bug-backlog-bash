# Bug Backlog Bash: game design doc

**One-line pitch:** A top-down bullet heaven where you play the AI studio's Director and auto-fire studio tools at swarms of bugs pulled straight from the QA bot's log, until you ship the build or get buried in the backlog.

> **Status (Tue Dec 8, 2026):** Draft for Mike's review. Nothing has started; implementation waits for his go.

## The game

| | |
|---|---|
| **Working name** | Bug Backlog Bash (alternates: QA Log Swarm, Triage Run) |
| **Genre** | Bullet heaven / survivors-like, top-down 2D arena |
| **Player** | The Director, a small original bot (a round monitor head with a clipboard cape) that represents Mike running the studio |
| **Run length** | 8 minutes, or until the Director's health hits 0 |
| **View** | Top-down, single screen that scrolls with the player over a large open floor |
| **Platform** | Browser on desktop and phone, hosted on GitHub Pages |
| **Players** | Single player |

The arena is the studio floor: a dark terminal-green grid laid over a blueprint of a game level, with desks, monitors and sticky-note walls as decoration. Bugs crawl out of the edges like issues spilling off a kanban board. You only move and dodge; the studio tools fire on their own and get stronger as you level up.

## Why it's timely

Steam's Bullet Heaven Festival 4.0 is running now, devs are posting their entries all day, and a solo dev launched "Runtime Terror," a bullet heaven set inside a computer, today (Tue Dec 8, 2026). The genre is proven and cheap to build: one arena, auto-attacks and upgrades.
- Festival post: https://x.com/GarageArts_Max/status/2130084853639246034
- Runtime Terror launch: https://x.com/RuntimeTerrorG/status/2130191137977593990

Our twist is one only Mike has: the bugs are the ones his own QA bot logged, and the weapons are the roles of his bot team (Lead Developer, Game Dev, Art Dev, Audio Dev, QA). That gives the game a built-in devlog story ("my AI bots made a bullet heaven in 14 days") and Shorts where the screen fills with bugs. "Runtime Terror" is mentioned only as a trend signal. We don't use its name, art, characters or "inside a computer" framing, and the game is set in an AI studio instead.

## Director mode

1. **Checkpoint 1: design approval.** Mike approves this doc and the name. Nothing starts before this.
2. **Checkpoint 2: style sample.** A style frame of the studio floor with the Director, three bug types and one music loop. Mike approves before mass production.
3. **Checkpoint 3 and on: a playable build at each milestone.** The team hands Mike a playable build at M1, M2 and M3, then waits for his notes.

The team never moves past a checkpoint on its own, and nothing is published without Mike's OK.

## Core loop

1. **Start a run.** Pick a starting weapon (one of 3 in the MVP) on the title screen.
2. **Survive and kite.** Move around the studio floor while your weapons auto-fire at nearby bugs.
3. **Collect logs.** Killed bugs drop "log lines" (XP gems). Walk over them to gain XP.
4. **Level up.** At each level the game pauses and offers 3 random upgrades (new weapon, weapon level-up or stat boost). Pick one.
5. **Handle waves.** Every minute the spawn rate rises and a new bug type joins. Every 2 minutes a mini-boss from the QA log arrives.
6. **Ship or crash.** At 8:00 the final boss, the Release Blocker, appears. Beat it to win ("Build shipped!"). If your health hits 0 first, you lose ("Build broken").
7. **Summary.** The results screen shows a QA-style report card (time survived, bugs closed, level reached, build version).

## Controls

| Action | Keyboard / mouse | Touch |
|---|---|---|
| Move | WASD or arrow keys | Virtual joystick: touch anywhere on the left half and drag |
| Choose an upgrade | Click a card, or press 1, 2, 3 | Tap a card |
| Reroll upgrade choices (1 per level) | R or the Reroll button | Tap Reroll |
| Pause | Esc or P, or click the pause icon | Tap the pause icon |
| Mute | M | Tap the sound icon |
| Restart after a run | Enter or the Restart button | Tap Restart |

Attacks are automatic, so there's no fire button. Losing tab focus pauses the game. Phones play in landscape only, with a "rotate your device" prompt in portrait.

## Mechanics and systems

### Player (the Director): starting stats

| Stat | Start | Notes |
|---|---|---|
| Max health | 100 | |
| Move speed | 180 px/s | |
| Pickup radius | 70 px | Log lines fly to the player inside this radius |
| Damage multiplier | 1.0x | Applies to all weapons |
| Cooldown multiplier | 1.0x | Lower is faster; floor at 0.4x |
| Area multiplier | 1.0x | Projectile and aura size |
| Projectile speed multiplier | 1.0x | |
| Armor | 0 | Flat reduction per hit, min 1 damage taken |
| Health regen | 0 HP/s | |
| Crit chance | 5% | Crits deal 2x damage |
| Hit invulnerability | 0.5 s | After taking contact damage |

The player hitbox is a circle with radius 14 px; the sprite is drawn at about 40x40 px.

### XP curve

XP to go from level L to L+1 = `round(5 + 4 * L + 0.5 * L * L)`. So L1→2 costs 10, L5→6 costs 38, L10→11 costs 95, L15→16 costs 173.

| Log-line pickup | XP | Color |
|---|---|---|
| Small | 1 | Green |
| Medium | 5 | Blue (drops from elites) |
| Large | 20 | Gold (drops from bosses) |

When enemies die off-screen, their pickup is kept, and pickups older than 60 s merge into one larger pickup near the player so the floor doesn't fill with gems.

### Weapons (auto-fire)

Each weapon has 5 levels. Level 5 plus the paired passive unlocks its "shipped" form (the evolution).

| Weapon | Studio role | Behavior | Lv1 numbers | Lv5 numbers |
|---|---|---|---|---|
| **Code Brackets** | Game Dev Bot | Fires `{ }` projectiles at the nearest enemy; they pierce | Damage 10, cooldown 1.0 s, 1 projectile, pierce 0 | Damage 22, cooldown 0.6 s, 3 projectiles, pierce 2 |
| **Palette Swirl** | Art Dev | Colored paint orbs orbit the player and damage on touch | 2 orbs, damage 8 every 0.5 s per orb, orbit radius 70 px | 5 orbs, damage 16, radius 110 px |
| **Soundwave Pulse** | Audio Dev | Expanding ring from the player that damages and knocks back | Damage 12, every 2.5 s, radius 120 px, knockback 40 px | Damage 28, every 1.6 s, radius 220 px, knockback 90 px |
| **Lint Sweep** | QA Bot | A sweeping beam (like a scan line) rotates around the player | 1 beam, damage 6 per 0.25 s tick, length 140 px, 1 rev / 3 s | 2 beams, damage 14 per tick, length 240 px |
| **Auto-Merge** | Lead Developer Bot | Homing "pull request" darts that split on hit | Damage 14, every 1.8 s, 1 dart | Damage 30, every 1.1 s, 3 darts, each splits into 2 |

The MVP has Code Brackets, Palette Swirl and Soundwave Pulse. Lint Sweep and Auto-Merge are stretch goals.

### Passive upgrades (stat items, 5 levels each)

| Passive | Per level | Pairs with |
|---|---|---|
| Coffee Mug | +10% move speed | Code Brackets |
| Second Monitor | +12% area | Palette Swirl |
| Noise-Cancelling Headphones | +10% damage | Soundwave Pulse |
| Test Coverage | +8% XP gain | Lint Sweep |
| Standup Notes | −8% weapon cooldowns | Auto-Merge |
| Rubber Duck | +1 armor | None (generic) |
| Energy Drink | +0.5 HP/s regen | None (generic) |

The player can hold up to 4 weapons and 4 passives at once. Level-up offers: if there is room, one slot is guaranteed to be a new weapon or passive until the slots fill; the other two are random valid upgrades. A maxed item is never offered. The evolution form is offered as a fourth card, highlighted in gold, once both requirements are met (weapon Lv5 and paired passive at Lv3 or higher).

**Evolutions (Lv5 + passive):**
- Code Brackets + Coffee Mug → **Recursive Refactor**: brackets orbit the player in a ring while also firing forward.
- Palette Swirl + Second Monitor → **Masterpiece**: orbs leave paint trails that damage for 2 s.
- Soundwave Pulse + Headphones → **Drop the Beat**: pulses arrive in a double beat and stun for 0.3 s.
- Lint Sweep + Test Coverage → **All Tests Green**: beams sweep twice as fast and heal 1 HP per 20 hits.
- Auto-Merge + Standup Notes → **Continuous Deployment**: darts split into 4 and explode.

### Enemy spawning

- Spawns happen on a ring 50 px outside the visible screen edge, at a random angle. Base spawn rate starts at 1.5 enemies/s at 0:00 and rises by about 0.35/s each minute, to about 4/s at 7:00.
- The live enemy cap is 400 on desktop and 250 on phones. Spawns above the cap are skipped.
- Enemies move straight at the player. If they fall more than 1,400 px behind, they're removed and respawned on the ring.

### Wave timeline (8:00 run)

| Time | Event | New enemy |
|---|---|---|
| 0:00 | Start, 1.5 spawns/s | Null Pointer (basic) |
| 1:00 | 1.85/s | Off-by-One (fast, weak) |
| 2:00 | **Mini-boss: Memory Leak**; 2.2/s | |
| 3:00 | 2.55/s | Race Condition (zigzags) |
| 4:00 | **Mini-boss: Infinite Loop**; 2.9/s | |
| 5:00 | 3.25/s | Merge Conflict (splits on death) |
| 6:00 | **Mini-boss: Segmentation Fault**; 3.6/s | |
| 7:00 | 4/s, elite Null Pointers (3x HP) mixed in | |
| 8:00 | Normal spawns drop by 50%; **final boss: The Release Blocker** | |

## Content

### Enemies (bug kinds)

| Enemy | Look | HP | Speed (px/s) | Contact damage | XP drop | Behavior |
|---|---|---|---|---|---|---|
| Null Pointer | Small gray bug with a "null" tag | 10 | 70 | 8 | 1 | Straight chase |
| Off-by-One | Tiny yellow bug, jittery | 6 | 130 | 5 | 1 | Fast chase, slight wobble |
| Race Condition | Two-tone orange bug | 18 | 90 | 10 | 2 | Zigzag, changes direction every 0.8 s |
| Merge Conflict | Split purple bug, two halves | 30 | 60 | 12 | 3 | Splits into 2 half-bugs (10 HP each) on death |
| Elite Null Pointer | Larger, red outline | 30 | 75 | 14 | 5 | Straight chase |

### Bosses

| Boss | Appears | HP | Speed | Contact damage | Pattern |
|---|---|---|---|---|---|
| Memory Leak | 2:00 | 600 | 45 | 15 | Slow and huge; drops puddles every 3 s that slow the player 30% for 2 s |
| Infinite Loop | 4:00 | 1,200 | 80 | 18 | Circles the player at a 250 px radius, summoning 6 Off-by-Ones every 5 s |
| Segmentation Fault | 6:00 | 2,200 | 60 | 22 | Charges in straight lines (telegraph line for 0.8 s), then pauses 1.5 s |
| The Release Blocker | 8:00 | 5,000 | 55 | 25 | Three phases at 100/66/33% HP: summons Mini-boss Memory Leak copies (300 HP) at 66%, and at 33% fires rings of error-message projectiles (12 per ring, 10 damage) every 2 s |

Bosses have a health bar at the top of the screen and drop a Large log line plus a "Hotfix Chest" that gives one random weapon or passive +1 level.

### Studio pickups (rare drops, about 1 per 40 kills, capped at 1 on screen)

- **Rubber Duck:** kills all non-boss enemies on screen.
- **Coffee:** +50% move speed and −30% cooldowns for 8 s.
- **Commit:** magnet that pulls all log lines on the map to the player.

### Arenas

The MVP has one arena, **The Studio Floor**: an open 4,000x4,000 px space with a terminal grid and decorative desks, monitors and sticky-note walls that don't block movement. Stretch: **The QA Lab** (darker, red warning lights) as a second arena.

## Progression and win/lose

- **Win:** defeat The Release Blocker. Results screen: "BUILD SHIPPED: v1.0".
- **Lose:** health hits 0. Results screen: "BUILD BROKEN: stack trace", listing bugs closed and time survived.
- **Meta-progression (MVP):** none beyond a saved best time and most bugs closed in localStorage.
- **Stretch:** Studio Credits earned per run, spent on small permanent boosts (+5% max HP, +5% damage, up to 5 ranks each).

## Art direction

1. Style: flat, chunky pixel-ish vector art with thick outlines, readable at small sizes when hundreds of enemies are on screen.
2. Palette: dark background (#0E1416 terminal green-black) with a faint grid, bright neon accents for the player and pickups, and bugs in muted grays, yellows, oranges and purples so the player always pops.
3. The Director: an original small bot with a round monitor head showing a simple smiley, and a clipboard cape. It's clearly a machine, not a person, so there's no face-on-camera issue.
4. Bugs: each kind has a distinct silhouette and a tiny label tag ("null", "+1", "race", "merge").
5. Weapons: brackets as glowing glyphs, paint orbs as bright color blobs, soundwaves as thin rings, lint beams as scan lines, pull-request darts as arrow shapes.
6. Effects: hit flashes (white tint for 60 ms), small damage numbers (can be toggled off), screen shake on boss hits (light).
7. Original art only. No characters, logos, UI or music from other games.

## Audio direction

- Music: original chiptune-electro loop, 120–128 BPM, with a rising layer added at each minute mark and a heavier boss layer. One main loop and one boss layer for the MVP.
- SFX: bracket fire "tick," paint splat, soundwave "whoom," log-line pickup "blip" (pitch rises as combos grow), level-up chime, bug squish per type, boss roar/glitch, win fanfare, lose "error" beep.
- Audio starts after the first user input (browser autoplay rules). Mute toggle persists.

## Tech approach

**Recommended: Phaser 3 (TypeScript, built with Vite), static build deployed to GitHub Pages.**

Why:
- Phaser 3 gives us sprite batching, an object pool via Groups, arcade physics overlap checks, cameras and input for keyboard, mouse and touch out of the box, which saves time on a 2–3 week build.
- It's a static output (HTML, JS, assets), so GitHub Pages hosting is simple, and the build size stays small.
- Plain canvas would be lighter and dependency-free, but we'd rebuild pooling, input, cameras and asset loading ourselves. That's extra risk for little gain here.
- A single sprite atlas for enemies, player and pickups keeps draw calls low. Use pooled objects for enemies, projectiles and pickups.

Performance targets: 60 fps on desktop with 400 enemies; 30+ fps on a mid-range phone with 250 enemies. Use spatial hashing for collisions, cap damage numbers at 30 on screen, and use fixed-step updates (60 Hz).

Structure: `src/` with scenes (Boot, Title, Game, LevelUp, Results), `systems/` (spawner, weapons, xp, waves), `data/` (JSON for enemies, weapons, passives, wave timeline so tuning needs no code changes), `assets/`.

## Scope and cut list

| Feature | Status |
|---|---|
| Movement, auto-fire, XP, level-ups | Must-have |
| 3 weapons (Code Brackets, Palette Swirl, Soundwave Pulse) | Must-have |
| 5 passives | Must-have |
| 4 bug types and 3 mini-bosses and the final boss | Must-have |
| 8-minute wave timeline | Must-have |
| Keyboard/mouse and touch controls | Must-have |
| Results screen and localStorage best | Must-have |
| Music loop and core SFX | Must-have |
| Evolutions | Should-have |
| Studio pickups | Should-have |
| Lint Sweep and Auto-Merge weapons | Stretch |
| Second arena (The QA Lab) | Cut (later) |
| Meta-progression with Studio Credits | Cut (later) |
| Portrait phone support | Cut (landscape only) |
| Gamepad support | Cut (later) |
| Online leaderboards | Cut |

## Milestones

Proposed 2–3 week plan. Each milestone ends with a playable build for Mike and one QA pass.

1. **M1: Core loop (days 1–4).**
   - Move the Director with keyboard and touch; one weapon (Code Brackets) auto-fires; Null Pointers spawn and chase; log lines drop and XP levels the player; level-up screen with 3 stat choices.
   - **Acceptance:** a 3-minute test run works with no crashes; level-ups pause the game; 60 fps with 200 enemies on desktop.
2. **M2: Content and systems (days 5–9).**
   - All 3 MVP weapons at 5 levels, 5 passives, all 4 bug types, full 8-minute timeline, 3 mini-bosses, studio pickups.
   - **Acceptance:** all weapons and passives work at every level; waves follow the timeline; bosses appear on schedule with health bars.
3. **M3: Final boss, polish, audio (days 10–14).**
   - The Release Blocker with 3 phases, win/lose screens, results card, evolutions (should-have), music and SFX, touch polish.
   - **Acceptance:** a full run can be won and lost; results show correct stats; audio starts after input; phone landscape runs at 30+ fps.
4. **M4: QA pass and launch prep (days 15–18).**
   - Mike's notes from M3, balance pass, bug fixes, a real gameplay screenshot for a launch post.
   - **Acceptance:** QA checklist passes; build ready for Mike's review. Publishing waits for Mike's OK.

### QA test checklist

- [ ] Movement works with WASD, arrows and touch joystick; diagonal speed is normalized.
- [ ] Attacks fire automatically and target correctly; no weapon fires while paused or in level-up.
- [ ] XP pickups collect within the radius; XP curve matches the formula; multi-level-ups in one frame show multiple choices in sequence.
- [ ] Level-up offers never include maxed items; reroll works once per level.
- [ ] Each weapon and passive scales as specified across levels 1–5.
- [ ] Spawn rates match the timeline; enemy cap holds; off-screen enemies recycle.
- [ ] Bosses spawn at 2:00, 4:00, 6:00, 8:00; phases trigger at the right HP.
- [ ] Win triggers on final boss death; lose triggers at 0 HP; results stats are correct.
- [ ] Pause on tab blur, Esc/P, and phone app switch.
- [ ] Mute persists across reloads; audio doesn't start before input.
- [ ] Desktop Chrome/Firefox/Edge and mobile Safari/Chrome (landscape) tested.
- [ ] Performance: 60 fps desktop at 400 enemies, 30+ fps phone at 250.
- [ ] GitHub Pages build loads with correct relative paths.
- [ ] No third-party names, art or audio in assets.

## Shorts and devlog moments

- Level-up screens filling with choices, the screen packed with bugs at 7:00, boss entrances and the "BUILD SHIPPED" win screen are all strong 15-second clips.
- A "Director mode" devlog angle: show the bots building each milestone, with QA's bug list as the enemy roster.
- Optional later: a "clip mode" that hides the HUD for clean vertical crops.

## Keeping it lean

1. One arena, one Director, 3 weapons, 4 bug types, 4 bosses for the MVP.
2. Data-driven tuning in JSON, so balance changes don't need code edits.
3. Reuse the GitHub Pages deploy flow from earlier web games, with one QA pass per milestone; stretch items stay out unless Mike asks.

## Open questions for Mike

1. Name: Bug Backlog Bash, or one of the alternates (QA Log Swarm, Triage Run)?
2. Should the enemies be based on real bugs from QA Bot's actual logs (with names cleaned up), or invented bug kinds?
3. Run length: 8 minutes, or shorter (5 minutes) for quicker Shorts?
4. Player character: the Director bot, or a different studio character?
5. Evolutions: in the MVP, or stretch?
6. Will this go to Lead Developer Bot's team, or to Antigravity later?
