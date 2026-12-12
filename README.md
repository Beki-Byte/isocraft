# Block-Welt VR 🎉 – Geburtstagsgeschenk für Ismail Eymen

Erweiterung von [minecraft-threejs](https://github.com/Vyse12138/minecraft-threejs) (MIT, Yulei Zhu):

- **VR-Modus** für Karton-VR-Brillen: geteilter Bildschirm (ein Bild pro Auge), Umschauen per Gyroskop,
  Regler für Augenabstand und Zoom im Menü „Einstellungen“
- **Joy-Con-Steuerung** (Gamepad API), ein oder zwei Joy-Cons, mit Testbildschirm und „Belegung lernen“
- Vollbild, Querformat-Sperre, Bildschirm bleibt an (Wake Lock)
- Leistung: Pixel-Verhältnis begrenzt, Sichtweite 2 auf dem Handy, Nebel

Neue Dateien: `src/vr/*` (Stereo, Gyro, CSS), `src/gamepad/*` (Joy-Con + Test), `src/device.ts`, `src/settings.ts`, `src/state.ts`.
Veröffentlichung: `.github/workflows/pages.yml` baut bei jedem Push auf `main` und stellt es auf GitHub Pages.

Lokal: `npm install` und dann `npm run dev`

---

# minecraft-threejs

English ｜ [中文](https://github.com/vyse12138/minecraft-threejs/blob/main/README_ZH.md)

Minecraft clone made with Three.js and TypeScript

Recommend to use Chrome to get the best experience

![preview](https://user-images.githubusercontent.com/88306344/154383952-9b33bad4-eebb-4a98-a12e-f5f137422d06.gif)

## Features:

- Destroy block and place block
- Mouse wheel (or number key) to select different block types
- Movement and collision detection
- Random terrain / blocks / tree generations
- Infinite world
- Game save / load
- Sound effect and BGM
- Highlight the block at crosshair
- Basic UI and settings
- Mobile friendly

## Working on:

- Multiplayer
- Generates water
- Higher performance algorithm
