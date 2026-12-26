# LEED v5 Trainer

Study and exam simulator for LEED Green Associate v5, based on four lectures. Independent study tool, not affiliated with USGBC, GBCI or Prometric.

Open `index.html` in a browser (no build step or server needed).

| Path | Purpose |
|---|---|
| `content/*.txt` | Question bank source: concepts, questions, a reason for every option (English and Arabic), slide references |
| `content/vocab.txt`, `content/extra.json` | Vocabulary, exam phrases, similar terms, slide differences, sources |
| `tools/build.py` | Validates the content and writes `data/*.js`. Run it after every content edit |
| `js/engine.js` | Storage, statistics, spaced repetition, question selection, calculation drills |
| `js/sync.js` | Account sync, only when the page runs as a claude.ai artifact |
| `js/app.js`, `css/app.css` | Interface |
| `tests/engine.js`, `tests/ui.js` | Logic tests (`node tests/engine.js`) and browser tests (`node tests/ui.js`, needs Playwright) |

Progress is stored in the browser. Use Settings to download and restore a backup.
