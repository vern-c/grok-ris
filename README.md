# Grok-ris

A classic Tetris clone built in a single self-contained HTML file by **Grok** (xAI) in one prompt.

**Play instantly:** https://vern-c.github.io/grok-ris/

## Controls (Keyboard)

| Key          | Action          |
|--------------|-----------------|
| ← / →        | Move left/right |
| ↓            | Soft drop       |
| ↑            | Rotate (CW)     |
| Space        | Hard drop       |
| C or Shift   | Hold piece      |
| P            | Pause / Resume  |
| R            | Restart         |

## Features

- 7-bag randomizer (no piece droughts)
- Hold + next queue preview
- Ghost piece
- Wall kicks
- Classic scoring & level progression
- Sound effects (Web Audio)
- High score saved in localStorage
- Fully responsive canvas

## How it was made

Grok created the entire game (including core game logic that was exhaustively smoke-tested with 19+ unit tests + 50 simulated games) as one self-contained `index.html` file.

The logic was first extracted into a pure Node-testable module, verified, then embedded.

## Run locally

Just open `index.html` in any modern browser. No build step, no dependencies.

```bash
open index.html
```

## Tech

- Vanilla JavaScript + HTML5 Canvas
- No frameworks, no external assets
- ~27 KB total

---

Made live during a demo session with Grok • April 2026

If you like this, go bug @vern-c or try asking Grok to build something ridiculous in one shot.
