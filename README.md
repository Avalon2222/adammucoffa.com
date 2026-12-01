# adammucoffa.com

> **The front door.** Three flagship builds, a trail of upstream patches, and one way to reach me.

**Live:** https://adammucoffa.com

![The hero section of adammucoffa.com](docs/hero.jpg)

![Selected work: Eye of Garuda](docs/work.jpg)

## What's on it

- **Selected work.** [Eye of Garuda](https://eye-of-garuda.vercel.app), [Talk to the Data](https://talk-to-the-data.streamlit.app), and the [Data Center Impact Dashboard](https://dc-impact-dashboard.streamlit.app), each with a live demo and its source.
- **Open source.** Patches merged into [streamlit-folium](https://github.com/randyzwitch/streamlit-folium), plus the ones still in review at [deck.gl](https://github.com/visgl/deck.gl) and [plotly.py](https://github.com/plotly/plotly.py). The page asks GitHub for the current status, so a pull request flips to "Merged" on its own.
- **Contact.** Email, GitHub, and a CV on request.

## How it's built

No framework and no build step: one HTML file, one stylesheet, one script. It loads fast because there is almost nothing to load.

- **Two languages.** English by default, Bahasa Indonesia one tap away. A small card offers the choice on the first visit and closes itself; the answer is remembered, and `?lang=id` always wins.
- **Calm dark theme.** Instrument Serif for headlines, Inter for reading, JetBrains Mono for labels. All fonts are self-hosted.
- **Private by default.** No trackers, no cookies, no third-party scripts. A strict Content Security Policy is set in `vercel.json`.
- **Responsive.** Checked at 360, 390, 412, and 1440 px, with reduced-motion respected.

```
index.html            the page (English text lives here)
assets/css/style.css  the theme
assets/js/main.js     language switch, first-visit card, scroll reveal, live PR status
assets/img/           project screenshots (WebP, two sizes)
assets/fonts/         self-hosted woff2
vercel.json           headers and caching
```

## Run it locally

```bash
npx serve .
```

## Updating the content

- **Text:** English in `index.html`, Indonesian in the `ID` dictionary at the top of `assets/js/main.js`. Keys match the `data-i18n` attributes.
- **CV:** drop the file at `/cv.pdf`, then point the CV card's `href` to it.
- **Projects:** each one is an `<article class="project">` block; screenshots are 16:10.

## License

Code is [MIT](LICENSE). Fonts are under the SIL Open Font License.
