# Contributing to Moonshot Derby

Thanks for helping make the game better!

## Development setup

Moonshot Derby is a dependency-free HTML, CSS, and JavaScript project. Open index.html in a modern browser, or run a local server:

    python -m http.server 8000

The gameplay calculations live in engine.js. Rendering, input, audio, and game state live in game.js.

## Before opening a pull request

Run the checks:

    node --check engine.js
    node --check game.js
    node --test

Please include a short description of the issue, the change, and how you tested it.

## Contribution guidelines

- Keep the project lightweight and avoid unnecessary dependencies.
- Preserve keyboard, touch, and stylus support.
- Keep interactive controls accessible and usable on small screens.
- Add or update unit tests when gameplay calculations change.
- Respect reduced-motion preferences and don't autoplay audio.
- Use original artwork and sounds. Do not add proprietary game assets, logos, or player likenesses.
- Update the README when controls or gameplay behavior changes.

## Pull request checklist

- [ ] Tests pass.
- [ ] A full Derby round can be completed.
- [ ] Practice mode can be started and ended.
- [ ] Keyboard and touch controls work.
- [ ] The layout works on a narrow screen.
- [ ] No new console errors are introduced.
