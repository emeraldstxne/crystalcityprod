# Crystal City Productions — Website

Open `index.html` in any browser to preview. Everything is self-contained (one HTML file + the logo).

```
site/
├── index.html
├── README.md
└── assets/
    ├── logo.png              (original, black background)
    └── logo-transparent.png  (used on the site)
```

There are **no prices on the site**. Pricing lives in the quote form instead: visitors answer a few
questions, and you send a custom number. (The last version with pricing cards is saved one level up in
`_archive/index-with-pricing.html`, outside `site/` so it never gets deployed by accident.)

---

## 1. The quote form

Four short steps, mostly one-tap answers (about 90 seconds):

| Step | Questions |
|---|---|
| 1. Your project | What do you need? (multi) · Which best describes you? · Ongoing or one-time? |
| 2. Scope | How many videos? · Who is filming? · Where would we film? (only if you film) · Where will it be posted? |
| 3. Timing & budget | Extras (multi) · When to start? · Budget range |
| 4. Contact | Name · Email · Phone (optional) · Business / @handle · Questions or anything else (optional) |

Why these: they are the things that actually move a video quote: volume, who shoots and where,
turnaround, add-ons, and budget. "Not sure yet" is always an option so nobody stalls.

**Making submissions arrive.** At the top of the form script (search `QUOTE_ENDPOINT`):

```js
const QUOTE_ENDPOINT = "";   // paste your Formspree URL here
const QUOTE_EMAIL    = "crystalcityprod@gmail.com";
```

- **Empty (default):** submitting opens the visitor's email app with every answer pre-filled, addressed to
  `QUOTE_EMAIL`. It works immediately, but only if they have an email app set up and press send.
- **Filled in:** submissions are sent in the background and land in your inbox, no email app needed.
  Create a free form at formspree.io, copy its URL (looks like `https://formspree.io/f/abcdwxyz`),
  and paste it in. Do this before launch.

**Editing questions.** Each question is a `<fieldset class="q">` in the `#quote` section. A choice is one
`<label class="chip">` line, so add, remove or reword options freely. Radio chips are pick-one; checkbox
chips are pick-many. If you rename a question's `name=""`, update the `collect()` function too.

The budget chips show ranges the *client* picks from. They are not your prices. Delete that question if you
would rather not show any dollar figures at all.

## 2. Work section (Google Drive videos)

Each file in Drive must be set to **Share → General access → "Anyone with the link" → Viewer**, or visitors
see a sign-in box instead of the video. Check in an incognito window.

To add or change videos, edit `const WORK = [` near the bottom of `index.html`:

```js
{ id:"PASTE_DRIVE_FILE_ID", tag:"Real Estate", title:"Listing Tour", ratio:"16/9", size:"full" },
```

- **`id`**: the long string in a Drive link, between `/d/` and `/view`.
- **`ratio`**: `"16/9"` horizontal, `"9/16"` vertical.
- **`size`**: `"wide"` = ⅔ width, `"tall"` = ⅓ (pair with 9/16), `"full"` = full width.

Drive works as a host but it is Google's player. Vimeo or Cloudflare Stream is cleaner long-term.

## 3. Contact details & locations

Email is `crystalcityprod@gmail.com`. Search for `instagram.com/crystalcityproductions` and swap in your real
handle. Dallas–Fort Worth, New York and Los Angeles appear in the hero, services, FAQ, contact and footer,
each paired with a worldwide note.

## 4. Typography

The site runs on **Jost**, a Futura-style geometric sans close to the CRYSTAL CITY wordmark. To try another,
change `--display` and `--sans` in `:root` and the Google Fonts `<link>`. Alternatives: Questrial,
Josefin Sans, Montserrat.

## 5. FAQ policies to confirm

The FAQ states a few policies as placeholders. Edit them to match how you actually work:
month-to-month with 14 days' notice, 50% to book / 50% on delivery for one-offs, client owns all footage,
no travel charge inside DFW / NYC / LA.

## Deploying

No build step, no server. Netlify (drag the `site` folder onto app.netlify.com/drop), Vercel, or GitHub Pages
all work. Point `crystalcityprod.com` at whichever you pick.

---

## Cinematic opening (gold emblem → crystal city → Selected Work)

The top of the homepage is one pinned, scroll-driven scene. Scroll position is mapped to film frames, so
the camera stops when you stop and retraces the journey when you scroll back.

**Everything you'd want to adjust is in `assets/cine/config.js`** (comments explain each value):

| What | Where in `config.js` |
|---|---|
| Length of the opening (emblem) scroll | `opening.scroll` (screen heights) and `opening.copyOutBy` |
| The moment the city appears in the emblem | `handoff.desktop / handoff.phone` → `revealFrom`, `holdFrame`; push length `handoff.scroll` |
| Billboard copy | `services[].title` / `services[].desc` |
| Billboard timing | `services[].frames` (`in`, `read`, `out`) and `services[].scroll` (`approach`, `read`) |
| The three signs on the extra scenes (Work / Results / Get a Quote) | `stops[]`, same fields as `services[]` (frames 106–585 are the two extra scenes) |
| How fast the camera travels between signs | the `scroll.approach` value of the sign it is travelling to (bigger = slower) |
| When the city gives way to the portfolio | `release.scroll` (and `release.fadeFrom`) |

Files:
- `assets/cine/config.js`: the single source of truth (copy, timing, tracked billboard corners).
- `assets/cine/cine.js`: the engine (you shouldn't need to edit it).
- `assets/cine/logo/{d,m}/` and `assets/cine/city/{d,m}/`: web frame sequences made from the films
  (`d` = desktop 1920px, `m` = phones 1600px; phones load every other city frame). Only a window of frames around the camera stays in memory. `k###.webp` are the emblem's last
  frames with the dark opening keyed out, used for the hand-off.
- `assets/cine/poster-logo.webp`: the opening frame, shown instantly before anything else loads.
- City frames 0–105 are the original city film; 106–345 is `Crystal-City-Flythrough-2.mp4` and 346–585 is `Crystal-City-Flythrough-3.mp4` (each one starts on the last frame of the one before).
- `_masters/`: the original films and the scripts that made the frames and tracked the billboards.
  (Folders starting with `_` are not published by GitHub Pages.)

Why frames instead of the MP4s: the original encodes have one keyframe roughly every 3.5 seconds, which
stutters when scrubbed (worst when scrolling backwards). Frame sequences are exact in both directions
and let the hand-off use a clean matte of the emblem's opening.

Reduced-motion visitors (and any device where the frames can't load) get a still composition: the
emblem with the headline, a city still, and the five services as a readable list.

### Five-billboard version (Nov 29)
- Signs: 01 Capture + Edit, 02 Reels, 03 Marketing, 04 Client Results, 05 Get a Quote. Content per sign in `assets/cine/config.js` → `signs{}`; positions/frames in `services[]` and `stops[]`. The old 8-sign config is kept at `_masters/tools/config-8signs-backup.js`.
- The city film now ends at frame 301 (extra scene 2 is no longer used); frames above 301 were removed. Regenerate with `_masters/tools/make_hq.py` if you ever restore them.
- Sign videos: short muted loops play on the signs (`video.loop`), the full file plays with sound in the pop-up (`video.src`). New files in `assets/video/`: captureedit-loop, reels-loop, marketing (montage), results (rendered by `_masters/tools/make_results_video.py`), quote (backdrop).

## Opening scroll prompt (Nov 29)
Living logo (glow, light sweep, gold dust), "Scroll to enter the city" cue with mouse icon and chevrons, gold progress line across the top, and an idle camera nudge (after ~4 s without scrolling it eases forward ~30% of a screen and back, max 3 times; stops on any input). Code: `assets/cine/intro.js` plus the `cine-life`, `cine-prog`, `cine-hint` blocks in index.html. Reduced-motion visitors get none of the animation. To remove: delete those blocks and the script tag.

## Audit + polish (Dec 16)
- Sign loop videos re-encoded (1600 wide, crf 24, faststart): captureedit-loop 5.2→3.4 MB, marketing 3.5→2.2 MB, quote 3.2→1.6 MB.
- Social share card `assets/og-image.jpg` (1200×630) and favicon/touch icons; og/twitter tags and alt text updated.
- Phone: floating "Get a quote" bar after the opening (hidden at the form and inside pop-ups). Bigger tap targets on links.
- Pop-up: Tab key now stays inside the pop-up (Esc and focus return already worked).
- sitemap lastmod refreshed.
Measured before changes: LCP ~2.0 s desktop / 0.3 s phone, CLS 0, one H1, no missing alt text, no horizontal overflow, no JS errors. First load ~12.5 MB desktop / 5.6 MB phone (city frames load as you scroll; ~63 MB if you scroll the whole page on desktop).

## Audit + polish (Dec 16)
- Sign loop videos re-encoded (1600 wide, crf 24, faststart): captureedit-loop 5.2→3.4 MB, marketing 3.5→2.2 MB, quote 3.2→1.6 MB.
- Social share card `assets/og-image.jpg` (1200×630) and favicon/touch icons; og/twitter tags and alt text updated.
- Phone: floating "Get a quote" bar after the opening (hidden at the form and inside pop-ups). Bigger tap targets on links.
- Pop-up: Tab key now stays inside the pop-up (Esc and focus return already worked).
- sitemap lastmod refreshed.
Measured before changes: LCP ~2.0 s desktop / 0.3 s phone, CLS 0, one H1, no missing alt text, no horizontal overflow, no JS errors. First load ~12.5 MB desktop / 5.6 MB phone; ~63 MB if you scroll the whole page on desktop.

## Phone scroll smoothness (Dec 16)
- Touch screens: the film glides to the scroll position (~70 ms) instead of jumping with each uneven momentum step (`curU()` in cine.js). Big jumps (menu, dock) snap.
- Frames count as ready only after `img.decode()` finishes, so a scroll never stalls on a decode.
- Phone canvas capped at 2x pixel density (was 2.5x); the 1600px phone frames are already upscaled past that.
- fx.js no longer reads layout on every scroll frame (section positions measured once and on resize). This removed a full-page re-layout per frame.
- Touch devices: no live blur behind the nav, pop-up, or headline; grain and glow layers use normal blending.
- Phone billboard videos: `*-m.mp4` (960 wide; reels 540 wide), picked via `loopM` in config.js.
- Idle nudge now also stops on any click/pointer press.
- Get a Quote billboard now shows `assets/cine/quote-sign.jpg` (the image chosen in the preview on Dec 15).
Measured in a phone emulation at 4x CPU slowdown: main-thread work while scrolling down ~30%, unevenness of the film's motion down ~45% (average) and ~60% (worst 5%).

- Marketing billboard (03) now plays marketing-chart.mp4 (MAGI-2 gold rising chart, Dec 16), with a 0.25 s fade in and 0.4 s fade out for a clean loop; phone version marketing-chart-m.mp4.


## Phone sign shapes
Wide (16:9) video billboards (01, 03, 04) set `phoneAspect: 16 / 9` so phones show the whole frame instead of a cropped square. The 01-05 dock sits lower on phones and the caption is tighter on short screens so they no longer overlap.
