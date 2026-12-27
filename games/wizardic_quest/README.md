# Wizardic Quest

A short pixel-art roguelite for the browser. Survive nine nights across three haunted lands, each guarded by a boss. A winning run is about six minutes of fighting, plus the time you spend choosing upgrades. Endless nights follow for anyone who wants them.

- **Three staffs.** Ember throws long-range bolts, Rime sprays a slowing cone, Storm strikes at once and leaps between monsters. Each has its own Nova.
- **Three lands.** The Clearing, icy Frostbarrow where you slide, and the Cinder Reach, whose lava burns you and most monsters.
- **Eight monsters and three bosses**, all listed in the in-game bestiary.
- **Fifteen boons and six fusions.** Hold two matching boons with three ranks between them and a fusion joins the next offer.
- **The Grimoire.** Every night and boss leaves stardust, win or lose, which buys permanent perks.
- **A daily trial.** Same lands, staff and twist for everyone that day, without perks, with a result to copy and share.

Canvas 2D and plain ES modules. No libraries, no build step, and every sound is synthesised in the browser.

## Play

```
cd games/wizardic_quest
python3 -m http.server 8080      # then open http://localhost:8080
```

Browsers block ES modules on `file://`, so the game needs a local server.

| | Keyboard and mouse | Touch | Gamepad |
|---|---|---|---|
| Walk | WASD or arrows | Drag anywhere | Left stick |
| Cast | Hold the mouse button, or hold J to auto-aim | Automatic | Right stick, or RT to auto-aim |
| Blink (brief invulnerability) | Space or Shift | Blink button | A or LB |
| Nova (damage, knockback, clears shots) | Q, E or right-click | Nova button | X or RB |
| Forge and boons | 1 to 4, R to redraw | Tap | D-pad, A to choose |
| Start the next night, pause, mute | Enter, Esc, M | On-screen buttons | Y, Start |

Pause also offers sound, music, screen shake and auto-aim settings. Screen shake starts off when the system asks for reduced motion.

## How it is put together

The simulation knows nothing about the page. `sim.js` advances a run by one fixed 1/60 s step and announces what happened through `events.js`. Rendering, particles, audio and the interface listen. That split is why the same code can run in Node, and why the game plays at the same speed on 60 Hz and 120 Hz screens.

| Files | Job |
|---|---|
| `constants.js`, `state.js`, `map.js` | Dimensions, the run object, the three lands |
| `player.js`, `projectiles.js`, `combat.js` | Movement, aiming, hits, loot |
| `staffs.js` | How each staff casts, and its Nova |
| `monsters.js`, `waves.js` | Bestiary, attack patterns, wave director |
| `progress.js`, `boons.js`, `forge.js`, `quests.js` | Levels, boons and fusions, shop, daily quests |
| `grimoire.js`, `trials.js` | Permanent perks, daily trial |
| `render.js`, `paint.js`, `fx.js`, `icons.js` | Drawing, procedural scenery, particles, icons |
| `releases.js`, `releases.html` | Version number and release notes |
| `audio.js`, `input.js`, `ui.js`, `storage.js`, `main.js` | Sound, controls, screens, saves, main loop |
| `bot.js` | Plays the title-screen demo and the balance runs |

**One pixel grid.** The world is drawn at 0.8 art pixels per world pixel, then scaled up by a whole number. `tools/bake_sprites.py` converts the source art in `assets/` to that grid. The painted monsters are downsampled, limited to a small palette and outlined so that they match the pixel-art wizard. The slime, wraith, idol and cinder are drawn by the same script.

**Hitboxes.** A spell hits when its centre is inside the square the renderer draws: 96 px plus 2 px per level, scaled up for bosses and down for the pieces of a slime. Pickup is a circle, 45% of the wizard's height plus half the drop. Both rules come from [this post](https://onurbarut.github.io/blog/wizardic-quest-hitboxes/) and are held in place by tests.

## Test and tune

```
npm test                 # rules, plus 66 bot runs across every staff and trial
npm run balance          # win rate, time and level for four bot skill levels
node tests/balance.js 40 storm      # the same for one staff
```

Add `?debug` to the address for a frame counter and to keep saves untouched. With it, `&wave=9` starts at the last boss with upgrades to match (3 and 6 are the others), `&autoplay` lets the bot play, and `&seed=5` fixes the map. `seed` also works alone.

## Release a version

Every publish gets a version and notes that a player can understand.

1. Add an entry at the top of `releases.js` and set the same `version` in `package.json`. A test fails when they disagree. Use the last number for fixes, the middle one for new content, and the first for a change that remakes the game or resets saves.
2. Run `npm test`, then play a run in the browser.
3. Commit and push to `main`. GitHub Pages deploys it.
4. When the new version shows on the live title screen, publish the notes on GitHub:

```
node tools/release_notes.js | gh release create wizardic-quest-v1.0.0 --target main --title "Wizardic Quest 1.0.0: Nine Nights" --notes-file -
```

## Known limits

- Hitboxes are squares, so shots register in a sprite's transparent corners.
- Monsters steer around rocks by sliding, without pathfinding.
- Each monster has one frame. Hops, leans and squashes are computed.
- Balance was tuned with bots, which aim better than people and choose boons at random.

## Licence

Code: MIT. Fonts: Jacquard 24 and Jersey 15, SIL Open Font License, included in `assets/fonts/`.
