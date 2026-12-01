# adammucoffa.com

> **The front door.** Three flagship builds, a trail of upstream patches, and one way to reach me.

**Live:** https://adammucoffa.com

![The hero section of adammucoffa.com](docs/hero.jpg)

![Selected work: Eye of Garuda](docs/work.jpg)

## What's on it

- **Selected work.** [Eye of Garuda](https://eye-of-garuda.vercel.app), [Talk to the Data](https://talk-to-the-data.streamlit.app), and [Cyber Attack Map ID](https://cyber-attack-map-id.vercel.app), each with a live demo and its source.
- **Open source.** Patches merged into [streamlit-folium](https://github.com/randyzwitch/streamlit-folium), plus the ones still in review at [deck.gl](https://github.com/visgl/deck.gl) and [plotly.py](https://github.com/plotly/plotly.py). The page asks GitHub for the current status, so a pull request flips to "Merged" on its own.
- **Contact.** Email, GitHub, and a CV on request.
- **The Concierge.** A chat in the bottom-right corner that knows every public repo on the account. Ask it about a project, the open source work, or anything else; it answers in English or Indonesian.

## How it's built

No framework, no dependencies, and no build step: one HTML file, one stylesheet, two small scripts, and one serverless function for the chat. It loads fast because there is almost nothing to load.

- **Two languages.** English by default, Bahasa Indonesia one tap away. A small card offers the choice on the first visit and closes itself; the answer is remembered, and `?lang=id` always wins.
- **Calm dark theme.** Instrument Serif for headlines, Inter for reading, JetBrains Mono for labels. All fonts are self-hosted.
- **Private by default.** No trackers, no cookies, no third-party scripts. A strict Content Security Policy is set in `vercel.json`.
- **Responsive.** Checked at 360, 390, 412, and 1440 px, with reduced-motion respected.

```
index.html                     the page (English text lives here)
assets/css/style.css           the theme
assets/js/main.js              language switch, first-visit card, scroll reveal, live PR status
assets/js/chat.js              the Concierge window
api/chat.js                    the Concierge's brain (Vercel function)
api/_pengetahuan.json          what it knows: a summary of every public repo
scripts/bangun_pengetahuan.mjs rebuilds that summary from GitHub
tests/uji_chat.js              tests for the chat function, no network needed
assets/img/                    project screenshots (WebP, two sizes)
assets/fonts/                  self-hosted woff2
vercel.json                    headers and caching
```

## The Concierge

The chat sends each question to `/api/chat`, which does three things:

1. **Checks the caller.** Requests from other sites are refused, and each IP gets 20 questions per 10 minutes.
2. **Finds the relevant repos.** `api/_pengetahuan.json` holds the hook, summary, stack, and links of every public repo. The closest matches are attached to the question.
3. **Asks a language model.** The rules, a short profile, and the full catalog go into the system prompt, and an OpenAI-compatible API (Groq's free tier) writes the answer. Three models are tried in order.

If there is no API key, or every model is busy, the function answers straight from the same data in "quick answers mode", so the chat never goes dark. Conversations are not logged.

The knowledge file rebuilds itself every Monday through GitHub Actions, so a new repo shows up in the chat without anyone touching this one.

| Environment variable | Purpose |
|---|---|
| `GROQ_API_KEY` | Turns on AI answers. Without it the chat runs in quick answers mode. |
| `CHAT_MODEL` | Optional. Puts one model at the front of the list. |
| `CHAT_ASAL_IZIN` | Optional. Extra origins allowed to call the API, comma-separated. |

## Run it locally

```bash
npx serve .              # the page; the chat needs the function, so use the next line for that
npx vercel dev           # the page and /api/chat
node tests/uji_chat.js   # tests for the chat function
```

## Updating the content

- **Text:** English in `index.html`, Indonesian in the `ID` dictionary at the top of `assets/js/main.js`. Keys match the `data-i18n` attributes.
- **CV:** drop the file at `/cv.pdf`, then point the CV card's `href` to it.
- **Projects:** each one is an `<article class="project">` block; screenshots are 16:10.

## License

Code is [MIT](LICENSE). Fonts are under the SIL Open Font License.
