# Write Along

A handwriting practice site for kids and grown-ups, made for a tablet and an Apple Pencil (a finger or mouse works too).

## What's inside

**Kids**
- Pick a girl or boy look, each with its own colours, buddy and confetti.
- **Practise**: capital letters, small letters and numbers. Watch the animated stroke order, trace the grey letter and earn up to 3 stars. The letter is checked by itself once it's finished; the star button checks it any time. After a check with at least 1 star, a **Next** button appears beside the star button and goes on to the next character in the current set (capitals, small letters or numbers, wrapping round at the end); **Clear** writes the same one again. The voice reads letters and numbers in the chosen language (English or German), using only a voice installed for that language, so switching between capitals, small letters and numbers never drops back to English.
- **Challenges**: pages laid out like an exercise book, in three groups. Letters: letter rows, A–Z, a–z, big and small (Aa Bb), tricky ones (the child's weakest characters). Numbers: 1–10, count down, skip counting, big numbers, sums. Words: short words, rhyming words, colours, long words (with pictures), sentences, the child's own name. Three levels: trace, trace and copy, or on my own. Finishing a challenge earns a bronze, silver or gold medal.
- **Challenges unlock by practising first**: a challenge opens once every character it writes has at least 1 star in Practise (`KNOW` in `js/app.js`), so a child has learnt how each one is written before doing pages of them. Locked cards show a progress bar; tapping one says which characters to practise. Tricky ones needs a star on 10 characters, letter rows needs the letter it repeats, and My name needs the letters of the name. A challenge with a medal stays open. Word lists only use entries the child can already write. Newly opened challenges are announced like treasures.
- **Treasures**: stars and medals unlock stickers, pens, pen trails, paper styles, buddies, dress-up, backgrounds, confetti styles, sticker scenes, a name card and more (see below).
- **Practice days**: a day counts once a letter or page gets at least 1 star. Days in a row grow a plant (seed, sprout, … sunflower, tree), shown beside the buddy and on the treasures page with a four-week calendar. A streak lasts until the end of the day after the last practice.
- **Sticker scenes**: drag won stickers onto a farm, seaside or space picture (or tap one to drop it in). Tap a placed sticker to change its size; drag it off the picture to take it away. Scenes are saved.
- **Name card**: once every letter of the child's name has 3 stars, a certificate shows the name in the child's own handwriting (their latest 3-star try of each letter; letters won before this feature use the model shape) and can be printed.

**Grown-ups**
- Trace a sentence in a joined, semi-joined or print style on lined paper, then copy it on the line below. Uses the Catppuccin Mocha colour theme.

**Languages**
- English (the default) and German. Switch on the "Pick your look" screen or in Settings. German changes all text, the voice, the word, rhyme, colour and sentence challenges, sticker words and the grown-ups sentences. In German, Ä Ö Ü ä ö ü ß unlock as a fourth practice set once every letter has a star; from then on the word challenges also use words with umlauts and ß (the `…B` lists in `js/i18n.js`). The set and its treasure are hidden in English.

**Settings** (kids only; the grown-ups area has none)
- Language, kids look, icons only or icons with words, star rating (gentle, normal, strict), automatic checking, sound and voice, and the name for the "My name" challenge.
- Progress (stars, medals, look and rating) is saved in the browser. A link or QR code moves it to another device. **Copy code** copies the same data without the address; paste it under Progress in Settings to load it. This is the way into a home-screen app, which keeps its own storage apart from the browser and cannot open a link.

## Running it

It's a static site with no build step. Serve the folder with any static web server, for example:

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000>. On an iPad, use *Add to Home Screen* to run it fullscreen like an app.

It's free, with every feature included. The landing page and the bottom of Settings link to [Ko-fi](https://ko-fi.com/Y3N82C6Z8C) for anyone who wants to support the work.

It makes no requests to other sites: the fonts (`fonts/`, `css/fonts.css`) and the QR code library (`js/vendor/`) are served from the site itself, so once loaded it works offline. Keep it that way, because the privacy policy promises it. The voice uses only voices installed on the device (`localService`) and stays quiet if there are none, so no text goes to an online speech service.

## Legal pages

`#imprint` (or `#impressum`) and `#privacy` (or `#datenschutz`) open the Impressum and the privacy page, in German or English depending on the language setting. The privacy page starts with a short, plain-language summary, followed by the full policy. They are linked from the bottom of the landing page and of Settings. The text lives in `index.html` (`#v-legal`): if the site starts storing, sending or loading anything new, update both languages and both versions there.

## Contact details

The email address and postal address appear nowhere in plain text, not in `index.html` and not in the JavaScript, so bots that scrape the page source or this repository don't find them. They are stored encoded in `CONTACT` in `js/app.js` and written into the `data-c` placeholders (`m` email, `s` street, `c` postcode and town) only when the Impressum or privacy page is shown. Visitors see a normal address and a working mailto link. The Settings "Send feedback" button builds its mailto link only when tapped, with the app version, language, screen size and browser filled in below the message.

To change them, run this and paste the output into `CONTACT`:

```sh
node -e 'const k="wa-letters",d=JSON.stringify({m:"EMAIL",s:"STREET",c:"POSTCODE TOWN"});let o="";for(let i=0;i<d.length;i++)o+=(d.charCodeAt(i)^k.charCodeAt(i%k.length)).toString(36).padStart(2,"0");console.log(o)'
```

## Files

| Path | What it holds |
| --- | --- |
| `index.html` | All views, dialogs and SVG icons |
| `css/app.css` | Styles, kid themes and the grown-ups theme |
| `js/i18n.js` | All interface text in English and German, plus German word lists, sticker words and treasure names. Missing keys fall back to English |
| `js/glyphs.js` | Stroke paths for every letter and number, in drawing order, plus the German bonus letters |
| `js/rewards.js` | Unlockables: stickers, items, what unlocks them, buddy dress-up art, sticker scene pictures |
| `js/rating.js` | Star rating and the checklist of what 3 stars need (see How rating works) |
| `js/app.js` | Drawing pad, stroke animation, challenges, settings and the progress link |
| `tests/` | Rating simulator: `node tests/rating-sim.js` |
| `css/fonts.css`, `fonts/` | Self-hosted fonts (SIL Open Font License) |
| `js/vendor/qrcode.min.js` | QR code library (MIT) |
| `manifest.webmanifest`, `icons/` | Home-screen app icon and metadata |

## How rating works

The rating lives in `js/rating.js`, with no access to the page, so the simulator in `tests/` runs the very same code. Each letter is sampled along its strokes, and every bit of ink is compared with the letter's centre line. Points well inside the tolerance count fully and points well outside count nothing, with a sliding share in between, so a few pixels more or less never turn 3 stars into 1.

| Rule (shown beside the board) | Gentle (ages 3–5) | Normal (ages 5–7) | Strict (ages 7+) |
| --- | --- | --- | --- |
| **Cover**: the ink goes over the whole letter | ✓ | ✓ | ✓ |
| **Stay**: the ink stays on the letter, no scribbling | within 9 units of the line | within 6 | within 5, the edge of the grey letter |
| **Lines**: exactly the letter's number of lines | ✓ | ✓ | ✓ |
| **Start**: each line starts at its dot, in number order | | ✓ | ✓ |
| **Way**: each line goes the way of its arrow | | ✓ | ✓ |

3 stars need every rule of the level. 2 and 1 stars need only enough cover and stay, at lower bars (`RATING` in `js/rating.js`). The list beside the board (and under a challenge page) shows the rules of the chosen level as icons. After a check each one gets a tick, an orange "almost" (good enough for 2 stars) or a cross, and the first one to work on wiggles. Tapping a rule says it out loud. On a challenge page a rule is ticked when every letter on the page did it. Copied letters (when the child isn't tracing) are compared by shape, not by exact position.

**Fair on every device and size.** A fingertip hides the line and lands beside where the child aims, and a mouse is hard to steer. That wobble is a few screen pixels whatever the letter's size, so on a small letter it is many letter units. Each device adds a margin in CSS pixels (`SLACK`: pencil 1.2, mouse 2, finger 5.5), turned into letter units with the letter's size on screen. It is combined with the level's tolerance like the sides of a right-angled triangle, because the device and the hand wobble independently. A pen that lifts for a moment in the middle of a line and lands again where it left off still counts as one line.

**Testing.** `node tests/rating-sim.js` (or `--quick`) writes every character with a simulated pencil, finger and mouse at every size the app uses (the Practise board on a phone and an iPad at Normal, Big and Giant, and challenge pages at each size). It writes from neat to messy, and with typical mistakes: wrong order, lines drawn backwards, an extra or a missing line, a lifted pen, scribbling and a different character. It fails when a level gives the wrong stars, when the device or size changes the stars too much, or when the checklist disagrees with the stars. Run it after changing `js/rating.js` or `js/glyphs.js`.

## Unlockables

Unlocks are never stored: they are worked out from stars and medals each time, so they travel with the progress link. Only the choice of what to use is saved (in the browser). A new unlock is announced once, with a reveal; locked items show what is still needed.

| What | Unlocks when |
| --- | --- |
| Sticker for each letter and number | That character gets 3 stars |
| Red, green, purple, rainbow, glitter pen | 10, 25, 50, 100, 150 stars in total |
| Sparkles, little hearts, footprints pen trail | 20 stars, 3 stars on 20 characters, 5 medals |
| Maths paper, sandy beach, chalkboard, starry night | 3 stars on 10 characters, 3 medals, 75 stars, 2 gold medals |
| Farm, seaside, outer space sticker scenes | 1, 10, 25 stickers |
| Name card | 3 stars on every letter of the name set in Settings |
| Ä Ö Ü ß letters (German only) | A star on every capital and small letter |
| Party hat, glasses, bow tie | A star on every capital letter, small letter, number |
| Crown | 3 stars on all 62 letters and numbers |
| Dino, cat, unicorn buddies | 3 stars on every number, capital letter, small letter |
| Dragon buddy | 3 gold medals |
| Under the sea, jungle, space backgrounds | First medal, first silver, first gold |
| Fireworks, bubbles, snow confetti | 3 stars on 5, 15, 30 characters |
| A challenge | A star on every character it writes (see Challenges above) |
| Long words challenge | A medal in Short words, as well as its letters |
| "On my own" level | 2 medals |

What is kept in this browser only and does **not** travel with the progress link: practice days, sticker scenes and the saved handwriting for the name card. Reset clears them too.

## Releasing a change

GitHub Pages lets browsers cache CSS and JS for 4 hours, but the page itself for only 10 minutes. When you change a file in `css/` or `js/`, raise the `?v=` number on its links at the bottom and top of `index.html`, or browsers may load the new page with the old scripts.

The page also uses these numbers to notice a new version. While it is open (a home-screen app is never reloaded by the browser), it fetches `index.html` about every 15 minutes and whenever it comes back to the foreground, and compares the `?v=` numbers of its CSS and JS with the ones running. If any differ, a banner offers **Reload**, which opens the page with a fresh `?u=` so no cached copy is used. A change to `index.html` alone is not noticed: raise `app.js`'s `?v=` too if it should be.

## Progress link format

`#p-{look}{labels}{rating}{69 star digits}-{medal digits}` (older 36- and 62-digit links still load). The character order is part of the format: new characters or challenges must be **appended** at the end so old links keep loading. The challenges page has its own display order (`ORDER` in `js/app.js`), separate from that list.
