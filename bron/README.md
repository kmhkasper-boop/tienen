# Tienen – straatvoetbal (3D browsergame)

Live: https://kmhkasper-boop.github.io/tienen/

- `site/` – broncode (HTML/CSS/JS, three.js lokaal in `site/vendor`)
- `tools/build.js` – bouwt `public/` met een nieuw versienummer (service worker ververst vanzelf)
- `tests/` – playwright-tests (toetsenbord, touch iPhone/Android, gesimuleerde Joy-Cons)
- `audio_src/` – ruwe stemopnames (edge-tts) voor buurman en juichende kinderen

Publiceren: `node tools/build.js` en dan de inhoud van `public/` naar de `main`-branch (GitHub Pages, root).
