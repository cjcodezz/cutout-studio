# ✂️ Cutout Studio — AI Background Remover

**Live demo → https://cj-cutout-studio.vercel.app**

Remove image backgrounds **100% in the browser** — the AI segmentation model runs on the
user's device, so **no image is ever uploaded**. That privacy angle is the product's main
selling point vs. remove.bg / Canva (which upload everything to their servers).

## Run locally
Serve over HTTP (ES modules won't run from `file://`):
```bash
python3 -m http.server 8778   # → http://localhost:8778
```
Use **Chrome / Edge / Firefox**. First cutout downloads the model (~cached afterwards).

## Features
- Drag / drop / paste / browse · **batch** queue
- AI cutout with clean **hair & edge** detail (ISNet segmentation model)
- **Touch-up brush** — manually erase or restore areas the AI missed (with undo)
- **Background studio** — transparent, colour (+ custom picker), gradient presets, your own uploaded image, or a blur of the original
- **Drop shadow** for pro-looking product cutouts
- **Marketplace export sizes** — one click to Amazon 2000², Instagram, Story/Reel, LinkedIn PFP, passport, etc.
- **Batch ZIP** download of every cutout at once
- Before/after **slider**, side-by-side, and result views · light & dark themes
- Private: nothing leaves the browser

## Files
| File | Purpose |
|------|---------|
| `index.html`, `styles.css`, `app.js` | The UI |
| `bg-engine.js` | Bundled in-browser background-removal engine (`@imgly/background-removal`, MIT) |
| `samples/` | A sample portrait to try instantly |

The model + WASM assets are fetched from the engine's CDN on first use, then cached by the browser.
For a fully self-hosted deploy, host the `@imgly/background-removal-data` assets yourself and set
`publicPath` in `app.js` `CONFIG`.

---

## 💸 How to publish & earn from this (the clean, no-baggage version)

Unlike a watermark remover, background removal has **no ToS / provenance problem** and a proven
willingness to pay (remove.bg, Canva, PhotoRoom are all businesses). Paths:

**1. Host it (cheap/free)**
- Static site → **Cloudflare Pages / Netlify / Vercel**. Drag the `app/` folder in, done.
- Buy a clear domain (e.g. `*cutout*`, `*bgerase*`, `*clearcut*`).

**2. Monetize**
- **Freemium:** free for N images/day or standard resolution; **Pro** unlocks unlimited batch,
  full-resolution export, and priority. Add auth+billing with **Stripe + Lemon Squeezy / Paddle**
  (Paddle/LS act as merchant-of-record, simplest for solo/India creators).
- **Ads:** privacy-friendly display ads for free tier (works because it's client-side & high traffic).
- **One-off / credits:** sell credit packs for batch jobs.
- **API / white-label:** later, offer the same engine as an API to other apps.

**3. Get traffic (this decides success, not the code)**
- SEO around high-intent queries: "remove background from image free", "transparent PNG maker",
  "profile picture background", "product photo white background".
- Niche landing pages: e-commerce sellers (white-bg product shots), resume/LinkedIn headshots,
  designers, printing/merch.
- Free tools drive signups → upsell Pro. Lead with **"your photos never leave your device."**

**4. Differentiators to add (raise price/retention)**
- Batch ZIP export, background *templates* (studio gradients, office, brand colours),
  auto-resize to marketplace sizes (Amazon/Etsy/LinkedIn), bulk API, team seats.

**Reality check:** the tech is commoditized — your edge is **distribution + a sharp niche + the
privacy story**, not the algorithm. Pick one audience (e.g. Etsy/Amazon sellers) and own it.

## Credits
Background-removal engine © [IMG.LY](https://github.com/imgly/background-removal-js) (MIT).
UI built as an original wrapper.
