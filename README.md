# Nebula Strike

A self-contained HTML5 arcade space shooter. No build step, no dependencies, no external assets — just two files.

> This `nebula-strike/` folder is the complete game. You only need to upload this folder.

![status](https://img.shields.io/badge/status-playable-7df9ff)

## Play

- **Locally:** open `index.html` in a browser, or run `python3 -m http.server 8080` and visit `http://localhost:8080`.
- **Controls:** mouse / touch drag / WASD or arrow keys to move. Auto-fire is always on. `P` pauses, `M` mutes.
- Progress (best score and mute setting) is saved in `localStorage`.

## Features

- 4 enemy types: drone, zig-zag, shooter, tank
- **Stage-based run**: every stage ends with a mothership boss — destroy it to advance
- **5-stage weapon evolution** — single shot → twin → triple → spread → five-way barrage, earned by beating bosses
- **Your ship grows and changes shape with every boss**, gaining extra cannons, wings, gold accents and an aura
- Boss fights with aimed volleys, radial bullet rings, escort drones and a live HP bar
- Weapon cores speed up the next boss; rapid fire and shield power-ups
- Difficulty rises each stage: faster enemies, tougher hulls, quicker spawns and aimed-fire upgrades
- **Surge waves** — periodic enemy rushes that keep pressure on between stages
- Particle explosions, screen shake, hit flash
- Procedural sound effects via WebAudio (no audio files)
- Responsive letterboxed canvas, works on desktop and mobile
- Pause on tab blur, restart without reloading

## What's new in v1.2

- Every stage now ends with a **mothership boss**; the run only advances when it is destroyed
- Boss attacks: aimed spreads, expanding bullet rings and (from stage 3) escort drones
- Dedicated boss HUD with a live health bar
- Weapon upgrades are now boss rewards; five visible ship tiers, each with a new silhouette
- Weapon cores add +2 progress toward the next boss (or +50 score during a boss fight)
- Stage-clear celebration, boss explosion and warning siren
- Enemy difficulty rebalanced around stages instead of kill waves

## Files

```
index.html   page shell, CSS, canvas
game.js      all game code
```

## Publish with GitHub Pages

1. Create a **public** repository, e.g. `nebula-strike`.
2. Upload `index.html` and `game.js` (or push with git):

   ```bash
   cd nebula-strike
   git init
   git add index.html game.js README.md
   git commit -m "Nebula Strike v1.2"
   git branch -M main
   git remote add origin https://github.com/<KULLANICI>/nebula-strike.git
   git push -u origin main
   ```

3. In the repository: **Settings → Pages → Build and deployment**
   - Source: **Deploy from a branch**
   - Branch: **main**, folder: **/ (root)**
   - Save.
4. After 1–2 minutes the game is live at:

   ```
   https://<KULLANICI>.github.io/nebula-strike/
   ```

Use that URL as the public "Play link" in the YouTube Playables interest form.

## YouTube Playables notes

This game is a playable prototype, not yet integrated with the Playables SDK. To submit to YouTube Playables later:

1. Add the SDK **before** any game code in `index.html`:

   ```html
   <script src="https://www.youtube.com/game_api/v1"></script>
   ```

2. Integrate the required calls: `ytgame.game.firstFrameReady()`, `ytgame.game.gameReady()`, audio state, pause/resume, and cloud save (`loadData` / `saveData`).
3. Run the [Playables Test Suite](https://developers.google.com/youtube/gaming/playables/test_suite) on desktop, mobile web, Android and iOS.
4. Submit a ZIP bundle through the [Playables Developer Portal](https://www.youtube.com/playables_portal) (invite-only, early access).
5. Fill out the [Playables interest form](https://docs.google.com/forms/d/e/1FAIpQLSdvdQ0lgIq2369aemj1O6w8R8FwGn9O5ARRGODDDUbVINCRJQ/viewform) to request access.

Docs: <https://developers.google.com/youtube/gaming/playables>

## Ideas for v1.3

- Boss variants with different attack patterns
- Bomb power-up and magnet cores
- Daily challenge / seeded runs
- Playables SDK integration and cloud save
- Gamepad support
