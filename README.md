# Moonshot Derby ⚾

A free, open-source baseball home-run challenge built with vanilla HTML, CSS, and JavaScript. No framework, build step, account, or paid service is required.

**Play:** https://jammy7890.github.io/turbo-octo-engine/

## Features

- Ten-pitch Derby challenge and endless Practice mode.
- Multiple pitch types with different speed and movement.
- Three difficulty settings: Rookie, Pro, and Legend.
- Timing-based contact grades, aim adjustment, streaks, and combo scoring.
- Animated stadium, ball trails, hit effects, and generated sound effects.
- Responsive controls for mouse, keyboard, touch, and stylus.
- Local personal-best, longest-hit, and perfect-swing records.
- Optional sound and reduced-motion support.
- Dependency-free gameplay engine with automated unit tests.

## Play locally

1. Download or clone this repository.
2. Open index.html in a modern browser.

For a local web server, run:

    python -m http.server 8000

Then visit http://localhost:8000.

## Controls

| Action | Desktop | iPad / mobile |
| --- | --- | --- |
| Swing | Space, Enter, or click the field | Tap SWING or the field |
| Aim left / right | A / D or arrow keys | Tap the arrow buttons |
| Start a mode | Select it on the welcome screen | Tap the mode button |
| Toggle sound | Use the sound button | Tap the sound button |

## Difficulty

- **Rookie:** slower pitches and a more forgiving contact window.
- **Pro:** the intended default challenge.
- **Legend:** faster pitches and a tighter timing window.

## Project structure

- index.html — accessible page structure and game interface.
- style.css — responsive visual design.
- engine.js — pure pitch, contact, distance, and scoring calculations.
- game.js — rendering, input, audio, game state, and local records.
- test/engine.test.js — automated tests for the gameplay engine.
- .github/workflows/main.yml — tests and GitHub Pages deployment.

## Test

Requires Node.js 20 or newer. Run:

    node --check engine.js
    node --check game.js
    node --test

The game itself does not require Node.js.

## Deploy with GitHub Pages

The included GitHub Actions workflow runs the tests first, then publishes the repository to GitHub Pages when changes reach the main branch. In the repository settings, choose **Pages → GitHub Actions** as the build and deployment source.

## Privacy

The game stores only local gameplay records and preferences in your browser's local storage. It does not send scores or personal information to a server.

## License

Moonshot Derby is released under the MIT License. See LICENSE for details. Contributions are welcome; see CONTRIBUTING.md.
