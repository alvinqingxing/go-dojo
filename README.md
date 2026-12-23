# Go Dojo — Interactive Go Learning Web App

**Live App:** https://go-dojo.org/

**Go Dojo** is a zero-build, 100% offline web application for learning and practicing the board game **Go (Weiqi / Baduk)**. Learn the fundamentals through interactive drills, play full 9×9 or 13×13 games against a local AI opponent, and get an automated move-by-move strategic breakdown explaining how to improve in your next game.

No build tools, Node.js, Python, or API keys are required.

---

## Features

### 1. Guided Lessons, Patterns & Tactical Puzzles (`Learn`)
Thirteen hands-on interactive modules (30 drills total) directly on the board with instant feedback, visual eye/shape markers, dynamic opponent replies, optional hints, and saved progress:

**Fundamentals**
1. **Liberties & Connections** — Orthogonal breathing room and stopping cuts
2. **Atari & Capturing** — Taking the last liberty of single stones and groups
3. **Escape & Counter-Capture** — Extending out of Atari and rescuing groups via counter-capture
4. **Eyes & Living Groups** — What eyes are, why 1 eye dies while 2 eyes live forever, spotting false eyes, and building Straight Four eye-space early
5. **Suicide & the Ko Rule** — Understanding capture overrides and single-stone Ko fights
6. **Opening & Territory (9×9)** — 3rd/4th-line corners-sides-center openings and sealing borders

**Patterns to Build (Essential Go Shapes & Frameworks)**
7. **Good Shapes: Tiger's Mouth & Bamboo** — Building Tiger's Mouths (*Kake-tsugi*), uncuttable Bamboo Joints (*Takefu*), and avoiding heavy Empty Triangles
8. **Bases & Territory Frameworks** — Corner Enclosures (*Shimari*), Two-Space Bases (*Hiraki*) on the 3rd line, and One-Space Jumps (*Ikken-tobi*)
9. **Combat Shapes: Ponnuki & Hane** — Capturing into a 4-stone diamond (*Ponnuki*) and playing *Hane* at the head of two stones

**Tactical Puzzles (Multi-Turn Interactive Drills)**
10. **Tactics: The Ladder (Shicho)** — Chasing stones in a zig-zag into the corner and spotting ladder breakers
11. **Tactics: Snapback (Uttegaeshi)** — Sacrificing a throw-in stone to sweep a 5-stone group
12. **Tactics: The Net (Geta)** — Trapping enemy stones loosely from a distance without direct contact
13. **Tactics: Double Atari & Squeeze** — Forking two groups at once and exploiting Shortage of Liberties (*Damezumari*)

### 2. Play vs. Local AI (`Play vs AI`)
- **Board Sizes**: `9×9` (default for learning, Komi `5.5`) and `13×13` (club progression, Komi `6.5`)
- **3 AI Difficulty Levels**: *Novice (25k)*, *Club (15k)*, and *Tactician (10k)* powered by a time-sliced UCT Monte Carlo Tree Search engine with Go heuristics
- **In-Game Learning Aids**:
  - Toggleable **Liberty & Atari visualizer** (pulsing Atari rings + hover liberty dots)
  - **Contextual Hint** button highlighting a strong move with a plain-English explanation
  - **Undo**, **Pass**, **Resign & Review**, and **Quick Rules** reference dialog
- **Interactive Chinese Area Scoring**: Automatic playout-based dead-stone estimation with click-to-toggle confirmation before scoring

### 3. Post-Game Strategy Coach (`Strategy Coach`)
After every completed or resigned game, the local coach analyzes the full game and generates:
- **Interactive Advantage Curve**: Click anywhere on the win-probability chart to jump directly to that move
- **Key Turning Points**: Flags missed captures, ignored Atari, self-atari blunders, own-eye fills, early 1st-line moves, heavy shapes, premature passes, and great moves — displaying your move (`?` / `??`) alongside the recommended move (`BEST`) directly on the board
- **5-Pillar Strategic Scorecard**: Scores (0–100) across *Opening*, *Tactics*, *Group Safety*, *Shape & Efficiency*, and *Endgame Discipline*
- **How to Improve Next Game**: 2–3 prioritized habits based on your actual mistakes, with direct links to matching lessons and a **Play Rematch with Focus Goals** button that pins your goals to the sidebar
- **Try Alternative Mode**: Branch off any move on the replay board to test hypothetical variations
- **Local Progress History**: Tracks past games and average skill scores in `localStorage`

---

## Getting Started

### Option 1: Play Online or Install as an Offline App (PWA)
Visit **https://go-dojo.org/** in any modern browser. On Android (Chrome/Brave/Edge) or iOS (Safari → Share → **Add to Home Screen**), you can install Go Dojo directly to your home screen for full-screen, 100% offline play.

### Option 2: Run Locally (Zero Setup)
Double-click [`index.html`](index.html) or open it in any modern browser. All scripts, styles, SVG graphics, and synthesized Web Audio stone sounds run locally without a server.

### Option 3: Run the Included Local Server (Windows / PowerShell)
```powershell
pwsh -NoProfile -ExecutionPolicy Bypass -File .\serve.ps1 -Port 8080
```
Then open `http://localhost:8080` in your browser.

---

## Running Automated Tests

Open [`tests/test.html`](tests/test.html) directly in your browser (or visit `http://localhost:8080/tests/test.html` while running `serve.ps1`) to run the 20 automated unit and integration tests covering:
- Go rules (liberties, captures, suicide, Ko, Undo, consecutive passes, 9×9 & 13×13 coordinates)
- Chinese Area Scoring & dead-stone removal
- Tactical & shape heuristics (true eyes, self-atari, empty triangles)
- Offline MCTS AI legality, tactical captures, and Hint explanations
- Post-Game Strategy Coach diagnostics & 5-pillar scoring
- Guided mini-lesson integrity

---

## Project Structure

```text
go-tutorial/
├── index.html               # App shell (Learn, Play vs AI, Strategy Coach, Rules dialog, PWA tags)
├── 404.html                 # Custom 404 page
├── _headers                 # Cloudflare security headers (CSP, COOP, cache control)
├── .assetsignore            # Excludes dev/test files from Cloudflare static asset deploys
├── wrangler.jsonc           # Cloudflare Workers Static Assets config (serves 404.html)
├── manifest.webmanifest     # PWA Web App Manifest (standalone display, icons, shortcuts)
├── sw.js                    # Offline-capable Service Worker (network-first with cache fallback)
├── serve.ps1                # Zero-dependency PowerShell static HTTP server
├── assets/                  # PWA icons (192, 512, maskable, Apple touch) & Open Graph preview card
├── css/
│   ├── tokens.css           # Kaya wood & Washi light/dark theme tokens
│   ├── layout.css           # Responsive app shell, cards, HUD, charts, modals
│   └── board.css            # SVG board, stones, overlays, and animations
├── js/
│   ├── namespace.js         # Shared window.GoDojo namespace & localStorage helpers
│   ├── audio.js             # Web Audio API stone placement & chime synthesizer
│   ├── engine/
│   │   ├── board.js         # Core Go rules engine (Int8Array board, Ko, Undo, history)
│   │   ├── heuristics.js    # Eye detection, self-atari, empty triangle, move priors
│   │   ├── scoring.js       # Chinese Area Scoring, heavy playouts, dead-stone detection
│   │   ├── ai.js            # Time-sliced UCT MCTS AI (3 tiers) & Hint generator
│   │   └── coach.js         # Post-game analyzer, scorecard, turning points & action plan
│   ├── lessons/
│   │   └── lessons.js       # 6 fundamentals + 3 patterns-to-build + 4 tactical puzzles (30 drills)
│   └── ui/
│       ├── board-view.js    # Reusable interactive SVG Go board renderer
│       ├── lesson-view.js   # Guided lessons UI controller
│       ├── game-view.js     # Play vs AI & dead-stone scoring controller
│       ├── coach-view.js    # Post-game report, momentum chart & replay sandbox
│       └── app.js           # Top-level navigation, theme, sound, and view handoffs
└── tests/
    └── test.html            # Automated in-browser test suite
```

---

## License

This project is licensed under the [MIT License](LICENSE) — Copyright (c) 2026 Alvin Cheng-Hin Lim.
