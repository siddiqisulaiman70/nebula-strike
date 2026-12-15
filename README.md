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
- **5-stage weapon progression** — single shot → twin → triple → spread → five-way barrage
- **Your ship grows with every weapon level**, gaining extra cannons, fins, gold accents and an aura
- Weapon XP from every kill plus purple **weapon cores**; rapid fire and shield power-ups
- Endless waves with rising difficulty: faster enemies, tougher hulls, quicker spawns and aimed-fire upgrades
- **Surge waves** — periodic enemy rushes that keep pressure on between waves
- Particle explosions, screen shake, hit flash
- Procedural sound effects via WebAudio (no audio files)
- Responsive letterboxed canvas, works on desktop and mobile
- Pause on tab blur, restart without reloading

## What's new in v1.1

- Weapon levels (1–5) with distinct firing patterns and a HUD power bar / next-level XP readout
- Ship visually scales and gains new parts as the weapon levels up
- Weapon-core pickup adds XP; at max level it converts to bonus score
- Difficulty scales with wave and elapsed time; surge waves and smarter enemy fire
- Weapon-up banners, level chime and burst effect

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
   git commit -m "Nebula Strike v1.1"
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

## Ideas for v1.2

- Boss every 5 waves
- Bomb power-up and magnet cores
- Daily challenge / seeded runs
- Playables SDK integration and cloud save
- Gamepad support
