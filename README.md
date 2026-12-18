# Da Fei Yu — Animated Sticker Station

A mobile sticker station built around Da Fei Yu, a whale-girl maid character.
Each of the 16 stickers is a short performance — body acting, facial
expression and a scene change — not a static image with a wiggle.

**Core flow:** open the page → pick a sticker (emotion shortcuts or Mood
Match) → save the GIF → send it to a friend in chat.

Live version: https://muse.ai/s/da-fei-yu-biao-qing-bao-xiao-zhan-ww6xdsxqxzxot3k/bfl7yD3-lVtLD27gsIGpXwv_756qu7sf_7_BNO4pTCw

Built for the Merry Shipmas online hackathon (Open build track + Nebius
Power-Up).

## Mood Match

Type one line about your day and the station recommends the sticker that
fits your mood. Two layers:

1. **Local keyword matcher** (live today) — 16 emotion classes with a
   priority order, bilingual keywords, and an honest fallback
   ("没太听懂，先给你一张快乐的") when nothing matches.
2. **Open-model upgrade** (in progress, not live yet) — the sentence will be
   classified by an open model on **Nebius Token Factory**
   (`Qwen/Qwen3-30B-A3B-Instruct-2507`, OpenAI-compatible API at
   `api.tokenfactory.nebius.com/v1`). The model returns one of the 16
   emotions plus a confidence score as JSON. The local result shows first; a
   confident model result refines it. Low confidence, timeouts or errors fall
   back to the local matcher, so the feature never breaks. Status: the proxy
   code in `proxy/worker.js` is ready; activation is waiting on Nebius
   Builder Program credits. The live page currently runs the local matcher
   only and makes no model calls yet.

### Why a proxy

The station is a static page, so the Nebius API key must never ship in
frontend code. `proxy/worker.js` is a small Cloudflare Worker that holds the
key as a secret and exposes `POST /mood {text} -> {emotion, confidence}`.
Once the Nebius credits are active and the Worker is deployed with its
secret, the frontend will call this proxy and Token Factory usage will be
real and visible in the Nebius console. Until then, Mood Match on the live
page is the local matcher described above.

## Layout

- `index.html` — the station (single-file page, mobile-first)
- `assets/` — 16 animated GIF stickers (unified scene backgrounds) + 5 gallery portraits
- `proxy/worker.js` — Nebius Mood Match proxy (Cloudflare Worker)

## Run locally

```sh
python3 -m http.server 8000
# open http://localhost:8000
```

## Deploy the proxy

```sh
cd proxy
wrangler secret put NEBIUS_API_KEY
wrangler deploy
```

## Credits

Character design: whale-girl "Mingyue" by 上善无形； maid version adapted by
ZipZipPipe. Stickers generated and animated with AI image/video tools, then
captioned and looped as GIFs.
