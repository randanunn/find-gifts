# The North Pole Ice Maze 🎄

A 3D Christmas maze plus real-world scavenger hunt for Gwen (13), Beck (11), Prescott (9) and Coco (7).
It runs in the browser and has no backend. Progress saves in `localStorage`.

## Grown-ups start here

1. Open the game with **`#grownups`** at the end of the URL (e.g. `https://your-site.netlify.app/#grownups`).
2. Click **Print all clue cards** (7 pages) and hide them where the checklist says.
3. Use **Erase saved progress** if you tested on the same computer, then open the game and hand the kids the Agent Envelope.

The master code (opens any gate or skips any mini-game) is in `src/config.js`.

## Customize

Everything a grown-up would want to change is in **`src/config.js`**: names, hiding spots and riddles, hint timing, the master code, and the finale message.
The puzzle answers and printed-card content are in `src/puzzles.js`. Run `npm run verify` after editing them.

## Develop

```bash
npm install
npm run dev      # http://localhost:5173
npm run verify   # checks chess puzzles (against chess.js), jumble, math, lake path
npm run build    # → dist/index.html (single self-contained file)
```

`dist/index.html` works on Netlify (`netlify.toml` is included) and also by double-clicking it with no server.

## Structure

| Path | What |
|---|---|
| `src/main.js` | Game flow: HUD, gates, hints, mini-game launching, lake, finale |
| `src/world/` | three.js scene, maze generator (fixed seed), player movement |
| `src/games/` | Mini-games: paint-by-number, snow soccer, chess puzzles, elf workshop |
| `src/grownups.js` | Grown-up guide and printable cards |
| `src/progress.js` | Stage order, objectives, hint text, test "jump to stage" |

Emoji graphics: [Twemoji](https://github.com/jdecked/twemoji), CC-BY 4.0 (inlined by `scripts/gen-emoji.mjs`).
