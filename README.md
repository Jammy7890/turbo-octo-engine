# Moonshot Derby ⚾

A tiny, free, open-source baseball home-run challenge that runs in a browser. Read the pitch, time your swing, and see how many points you can score in ten pitches.

**No installs, accounts, paid services, game engine, or external art assets required.** The game is built with vanilla HTML, CSS, and JavaScript.

## Play

1. Download or clone this repository.
2. Open `index.html` in a modern browser.
3. Press **Start Derby**.
4. Swing when the ball reaches the plate:
   - **Desktop:** press `Space`, press `Enter`, or click the game.
   - **iPad / mobile:** tap the **SWING** button or tap the game area.
5. You get ten pitches. Your best score is saved locally in your browser.

For local development, you can also run a static server from this folder:

```bash
python -m http.server 8000
```

Then open <http://localhost:8000>.

## Features

- Responsive layout for desktop, tablet, and mobile.
- Touch, pointer, and keyboard controls.
- Four pitch profiles with different speeds and movement.
- Timing and location-based contact quality.
- Animated hit flights, distance, points, and a ten-pitch challenge.
- Local personal-best, longest-hit, and perfect-swing records.
- No dependencies and no third-party runtime services.

## Project structure

```text
moonshot-derby/
├── index.html       # Page structure and game interface
├── style.css        # Responsive visual design
├── game.js          # Rendering, pitch logic, scoring, and controls
├── README.md        # Documentation
├── CONTRIBUTING.md # How to contribute
├── LICENSE          # MIT license
└── .gitignore
```

## Contributing

Issues and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for the lightweight contribution guide.

## License

Released under the [MIT License](LICENSE). You can use, modify, and distribute this project under its terms.

---

Made for the love of baseball. Built to be forked. 🚀

## Publish it with GitHub Pages

1. Create a new GitHub repository named `moonshot-derby`.
2. Upload all files from this folder to the repository's `main` branch.
3. In the repository, open **Settings → Pages** and set the source to **GitHub Actions**.
4. The included workflow deploys the game when you push to `main`. GitHub will show the public site URL under the workflow run and in the Pages settings.
