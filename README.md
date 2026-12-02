# Tienen – straatvoetbal (3D browsergame)

Live: https://kmhkasper-boop.github.io/tienen/

- `site/` – broncode (HTML/CSS/JS, three.js lokaal in `site/vendor`)
- `tools/build.js` – bouwt `public/` met een nieuw versienummer (service worker ververst vanzelf)
- `tests/` – playwright-tests (toetsenbord, touch iPhone/Android, gesimuleerde Joy-Cons)
- `audio_src/` – ruwe stemopnames (edge-tts) voor buurman en juichende kinderen

Publiceren: `node tools/build.js` en dan de inhoud van `public/` naar de `main`-branch (GitHub Pages, root).

## v2 (december 2026)
- **Leren**: 8 korte stappen (aannemen, hooghouden, overspelen, schieten, kop, hak, omhaal, keepen), met grote knop/veeg-aanwijzing per invoer. Wordt bij eerste start aangeboden en staat in het menu.
- **Trainen**: oefenveld met Schot / Kop / Hak / Omhaal / Keepen (toetsen 1–5, controller "−" wisselt). Score (+3 perfect / +2 goed / +1 matig), reeks en beste reeks.
- **Keepen**: ruime 'magneet' als de richting ongeveer klopt en je op tijd bent; tikken en wegstompen tellen als redding; 2× op rij redden (moeilijk: 3×) of 1× vangen = je bent eruit. Langzamere schoten tegen een menselijke keeper.
- **Computer maakt fouten**: soms mis aannemen, slechte pass, uitbal of naast schieten (meer op makkelijk).
- **Niveau** makkelijk/normaal/moeilijk en **Hulp in beeld** aan/uit onder "meer".
- **Hints**: klein label bij de bal met de knop/veeg voor jouw invoer; verdwijnt na 3× goed; "aan" zet ze terug.
- **Timing**: ruimere marges (extra in de eerste potjes), groen/goud band in de ring + "NU!", te vroeg drukken telt niet maar geeft "te vroeg" en een herkansing (niet op moeilijk), duidelijke foutmeldingen.
- Tests: `tests/drills.js` (MODE=kb|touch), `tests/keeper_rate.js`, `tests/keeper.js`, `tests/shots_v2.js`, plus de bestaande `keyboard.js`, `touch.js`, `gamepad.js` (met hele les op controller).
