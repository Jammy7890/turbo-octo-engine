# Moonshot Derby ⚾

Moonshot Derby is a open‑source baseball home‑run challenge. It uses HTML, CSS and JavaScript. No framework, build step, account or paid service is needed.

**Play:** https://jammy7890.github.io/turbo-octo-engine/

## Features

- Ten‑pitch Derby challenge and endless Practice mode.

- Multiple pitch types with speed and movement.

- Three difficulty settings: Rookie, Pro and Legend.

- Timing‑based contact grades, aim adjustment, streaks and combo scoring.

- Animated stadium, ball trails, hit effects and generated sound effects.

- Responsive controls for mouse, keyboard, touch and stylus.

- Local personal‑best, longest‑hit and perfect‑swing records.

- Optional sound and reduced‑motion support.

- Dependency‑free gameplay engine with automated unit tests.

## Play

1.. Clone this repository.

2. Open index.html in a browser.

For a web server, run:

python -m http.server 8000

Then visit http://localhost:8000.

## Controls

| Action | Desktop | iPad / mobile |

| --- | --- | --- |

| Swing | Space, Enter or click the field | Tap SWING or the field

| Aim left / right | A / D or arrow keys | Tap the arrow buttons |

| Start a mode | Select it on the screen | Tap the mode button |

Toggle sound | Use the sound button | Tap the sound button |

## Difficulty

- **Rookie:** pitches and a more forgiving contact window.

- **Pro:** the intended default challenge.

- **Legend:** faster. A tighter timing window.

## Project structure

- accessible page structure and game interface.

- style.css. Responsive visual design.

- engine.js. Pure pitch, contact, distance and scoring calculations.

- game.js. Rendering, input, audio, game state and local records.

- test/engine.test.js. Automated tests for the gameplay engine.

-.github/workflows/main.yml. Tests and GitHub Pages deployment.

## Test

Requires Node.js 20 or newer. Run:

node --check engine.js

node --check game.js

node --test

Moonshot Derby does not require Node.js.

## Deploy with GitHub Pages

Moonshot Derbys GitHub Actions workflow runs tests first, then publishes the repo to GitHub Pages when changes reach the branch. In repository settings, choose **Pages → GitHub Actions** as the build and deployment source.

## Privacy

Moonshot Derby stores local gameplay records and preferences in your browsers local storage. Moonshot Derby does not send scores or personal information to a server.

## License

Moonshot Derby is released under the MIT License. See LICENSE for details. Contributions are welcome; see CONTRIBUTING.md.
