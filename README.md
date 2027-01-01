# adammucoffa.com

> **The front door.** Raw data goes in as stone and comes out as monuments: four flagship builds, a trail of upstream patches, and one way to reach me.

**Live:** https://adammucoffa.com

![The hero section of adammucoffa.com](docs/hero.jpg)

![Selected work: Eye of Garuda](docs/work.jpg)

## What's on it

- **The hero.** A chrome bust of a Roman emperor that assembles from 16,000 data points, gets forged from the pedestal up, and then turns its head to follow the cursor.
- **The method.** Veni, vidi, vici as a scroll scene: a block of raw points becomes a bar chart made of Roman columns, then a marble horse.
- **Selected work.** [Eye of Garuda](https://eye-of-garuda.vercel.app), [Talk to the Data](https://talk-to-the-data.streamlit.app), and [Cyber Attack Map ID](https://cyber-attack-map-id.vercel.app), each with a live demo and its source.
- **The standard.** Four virtues every build is held to, each paired with a piece of Greek or Roman sculpture.
- **Open source.** Patches merged into [streamlit-folium](https://github.com/randyzwitch/streamlit-folium) and [deck.gl](https://github.com/visgl/deck.gl), plus the ones still in review at deck.gl and [plotly.py](https://github.com/plotly/plotly.py). The page asks GitHub for the current status, so a pull request flips to "Merged" on its own.
- **Contact.** Email, GitHub, and a CV on request.
- **The Concierge.** A chat in the bottom-right corner that knows every public repo on the account. Ask it about a project, the open source work, or anything else; it answers in English or Indonesian.
- **Accounts.** Anyone can register, add a photo and a short profile, and the Concierge greets them by name.
- **The Emperor's dashboard.** A private page with seven halls: who visited, what they asked, where they came from, and what they opened. One account holds the throne, and registering never makes another.

## How it's built

No framework and no build step: plain HTML, CSS, and JavaScript, plus four serverless functions. The only packages are the Postgres driver and a QR code generator, and both stay on the server.

- **Two languages.** English by default, Bahasa Indonesia one tap away. A small card offers the choice on the first visit and closes itself; the answer is remembered, and `?lang=id` always wins.
- **Roman monument theme.** Black, ivory, and gold. Instrument Serif for headlines, Cinzel for inscriptions, Inter for reading, JetBrains Mono for labels. All fonts are self-hosted.
- **Statues without a 3D library.** `assets/js/patung.js` is a small WebGL engine written for this page. It draws each scanned statue twice, as a point cloud and as a solid surface, and sweeps between the two. Chrome comes from a studio reflection map, marble from three lights and the scan's own normal map.
- **Graceful fallbacks.** Without WebGL or JavaScript, or with reduced motion turned on, the statues become still images and the scroll scene becomes a plain three-step list.
- **Private by default.** No ads, no third-party scripts, and no tracking cookies. Visits are counted without cookies, the code that tells visitors apart changes every day, and Do Not Track is respected. The details are on the [privacy page](https://adammucoffa.com/privacy). A strict Content Security Policy is set in `vercel.json`.
- **Responsive.** Checked at 360, 390, 412, 768, 1024, 1440, and 1920 px.

```
index.html                     the page (English text lives here)
login, register, account       the account pages; key.html opens one-time links
emperor.html                   the dashboard, empty until the server recognises its owner
privacy.html                   what is stored, and for how long
assets/css/                    the theme, the account pages, and the dashboard
assets/js/main.js              language switch, first-visit card, scroll reveal, live PR status
assets/js/patung.js            the WebGL statues: hero bust and the method scroll scene
assets/js/chat.js              the Concierge window
assets/js/sesi.js              the login state in the header
assets/js/jejak.js             counts the visit, without cookies
assets/js/istana*.js           the dashboard: frame, halls, and hand-drawn charts
api/chat.js                    the Concierge's brain (Vercel function)
api/akun.js                    register, login, profile, two-step login
api/jejak.js                   receives visits and clicks
api/istana.js                  everything the dashboard reads; answers the Emperor only
api/_inti/                     shared parts: database, sessions, passwords, reports
api/_pengetahuan.json          what it knows: a summary of every public repo
scripts/bangun_pengetahuan.mjs rebuilds that summary from GitHub
scripts/bangun_patung.py       turns a scanned glTF model into the compact files in assets/sculpt/
scripts/bangun_peta.mjs        draws the dotted world map from Natural Earth
scripts/server_lokal.js        local server with an in-memory database and sample data
tests/                         tests for every function, no network needed
assets/sculpt/                 statue geometry, point samples, and textures
assets/img/                    project screenshots, museum pieces, fallback images
assets/fonts/                  self-hosted woff2
vercel.json                    headers and caching
```

## The Concierge

The chat sends each question to `/api/chat`, which does three things:

1. **Checks the caller.** Requests from other sites are refused, and each IP gets 20 questions per 10 minutes.
2. **Finds the relevant repos.** `api/_pengetahuan.json` holds the hook, summary, stack, and links of every public repo. The closest matches are attached to the question.
3. **Asks a language model.** The rules, a short profile, and the full catalog go into the system prompt, and an OpenAI-compatible API (Groq's free tier) writes the answer. Three models are tried in order.

If there is no API key, or every model is busy, the function answers straight from the same data in "quick answers mode", so the chat never goes dark. Questions and answers are kept for 180 days so the owner can see what people ask, and the chat window says so.

The knowledge file rebuilds itself every Monday through GitHub Actions, so a new repo shows up in the chat without anyone touching this one.

| Environment variable | Purpose |
|---|---|
| `GROQ_API_KEY` | Turns on AI answers. Without it the chat runs in quick answers mode. |
| `CHAT_MODEL` | Optional. Puts one model at the front of the list. |
| `CHAT_ASAL_IZIN` | Optional. Extra origins allowed to call the API, comma-separated. |
| `DATABASE_URL` | Postgres for accounts, visits, and conversations. Without it the page and the chat still work, and nothing is stored. |
| `EMPEROR_KLAIM` | `email\|hash`, where the hash is the base64url SHA-256 of a long random token. Opening `/key#throne=<token>` once sets the Emperor's password. |

## The dashboard

`/emperor` is a closed gate for everyone except one account.

- **One throne.** The role is set only through the one-time link behind `EMPEROR_KLAIM`, and the database refuses a second one. A new hash replaces a lost password.
- **Checked on the server.** `api/istana.js` answers 401 to guests and 403 to citizens before it reads anything. The page itself carries no data.
- **Passwords and sessions.** Passwords are hashed with scrypt, session tokens are stored as hashes, repeated attempts are slowed down, and two-step login works with any authenticator app.
- **People, not noise.** Bots, prefetches, and the Emperor's own visits are left out. Pages opened without any sign of a person are counted separately.

## Run it locally

```bash
npm install
npm run dev              # http://localhost:4173, with sample visitors and no real database
npm test                 # tests for every function
```

## Updating the content

- **Text:** English in `index.html`, Indonesian in the `ID` dictionary at the top of `assets/js/main.js`. Keys match the `data-i18n` attributes.
- **CV:** drop the file at `/cv.pdf`, then point the CV card's `href` to it.
- **Projects:** each one is an `<article class="project">` block; screenshots are 16:10.
- **Statues:** download a model as glTF with its 2k textures, then run `python3 scripts/bangun_patung.py <source folder> assets/sculpt` (needs NumPy and Pillow). The script header lists the files it expects.

## Art credits

Everything on the page is either CC0 or in the public domain.

- **3D scans:** [Marble Bust 01](https://polyhaven.com/a/marble_bust_01) and [Horse Statue 01](https://polyhaven.com/a/horse_statue_01) by Rico Cilliers, and the studio reflections from [Ferndale Studio 07](https://polyhaven.com/a/ferndale_studio_07) by Dimitrios Savva and Greg Zaal, all from Poly Haven (CC0).
- **Museum pieces:** photographs from The Metropolitan Museum of Art's [Open Access](https://www.metmuseum.org/hubs/open-access) collection, regraded to black and white and cut out for this page.

| Piece | Date | Accession no. |
|---|---|---|
| Bronze helmet of Corinthian type | late 6th century BCE | 1992.180.2 |
| Bronze cuirass (body armor) | 4th century BCE | 1992.180.3a, b |
| Marble relief of a horseman | 1st century BCE | 07.286.111 |
| Marble statue of a lion | ca. 400–390 BCE | 09.221.3 |
| Marble portrait of the co-emperor Lucius Verus | 161–169 CE | 13.227.1 |
| Marble portrait of the emperor Caracalla | 212–217 CE | 40.11.1a |
| Marble portrait bust of the emperor Gaius, known as Caligula | 37–41 CE | 14.37 |
| Carle Vernet, *The Triumph of Aemilius Paulus* | 1789 | 06.144 |

## License

Code is [MIT](LICENSE). Fonts are under the SIL Open Font License. The statue scans are CC0 and the museum images are public domain.
