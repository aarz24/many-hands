# Many Hands

**Ask a neighbour. Help a neighbour. Everyone in their own language.**

![Two phones side by side with the same board, in Indonesian for Sari and in English for Ben. Sari's post has a picture of a broken fan. Below it is the spare fan that Ben offers.](docs/stage.png)

Many Hands is a noticeboard for a building, a street, a food bank or a repair café. You say what you need, or what you can offer, by speaking or typing. Everyone else reads or hears it in their own language, with the original words one tap away. You can add a photo, which needs no translation at all.

There is no price field, because nothing is for sale. There are no ratings, points, profiles, maps, ads or trackers either. It asks for a first name, or any name you like, and nothing else.

[Watch it work](docs/demo.mp4) (just over a minute, no sound).

It works in Arabic, English, Filipino, French, Hindi, Indonesian, Portuguese, Spanish and Turkish. The app's name changes with the language, to words people already use for pitching in together: *Minga*, *Mutirão*, *Coup de main*, *العونة*, *श्रमदान*, *Gotong Royong*, *Bayanihan*, *İmece*.

![Four screens: asking in Indonesian with a photo, the board in Hindi, a conversation in English with the chances of a repair, and a neighbour's ladder that goes with a post in Arabic.](docs/screens.png)

## Why

Things get thrown away because people don't know that someone two doors down could fix them. The knowledge is there. Language gets in the way.

When someone writes that a thing is broken, the app shows how often volunteers manage to fix one, and what usually stops them. The numbers come from more than 480,000 real repairs at community events. That is Sustainable Development Goal 12, target 12.5: less waste, through prevention, repair and reuse.

If it can't be fixed, or you only need it for a day, a neighbour may have one. When someone's offer goes with your post, it appears right there, whatever language each of you wrote in. Nobody has to buy a ladder for one Saturday.

## Run it

You need [Node.js](https://nodejs.org) 22.18 or newer and about 2 GB of free memory.

```bash
npm install
```

```bash
npm start
```

Then open <http://localhost:8090/stage>.

The first start downloads the database program (13 MB). Each language is 45 to 75 MB and is fetched the first time someone uses it. To fetch them before you go somewhere with bad Wi-Fi:

```bash
npm run languages
```

After that it runs with no internet at all.

To get a newer version later, stop it with Ctrl+C, then:

```bash
git pull --autostash
```

```bash
npm install
```

```bash
npm start
```

It notices what changed and builds the app again by itself.

## Show it on your own

`/stage` puts two working phones and an invite code on one screen. It is the real app, twice, talking through the real server.

| Do this | Say this |
| --- | --- |
| Press **Add example posts**. | This is one street's board. Neighbours wrote in Arabic, Spanish and French. Sari reads it all in Indonesian, Ben in English. |
| As Sari, tap **Saya butuh bantuan**, then **Bicara**: *"Ada yang bisa bantu memperbaiki mesin jahit saya yang rusak?"* | Sari's sewing machine is broken. Sari speaks Indonesian and would rather talk than type. |
| Tap **Bicara** again: *"Itu sumber penghasilan saya."* Then **Pasang di papan**. | Ben reads it in English a moment later. |
| As Ben, tap **I can help** on the yellow post. | Ben can help. And look: volunteers get about 7 in 10 sewing machines working again. This one is worth fixing. |
| As Ben, reply: *"I can fix it tomorrow after work."* | Sari reads that in Indonesian. |
| As Sari, open the post, then tap **Sudah selesai**. | Done together. No money changed hands. |
| As Ben, tap **I can help** at the bottom: *"I have a ladder you can borrow."* Then **Put it on the board**. | Ben offers a ladder, and sees at once that Ana needs one on Saturday. Ana asked in Spanish. That is one ladder nobody has to buy. |
| Press **Cut signal** above Sari's phone, post *"Saya butuh tumpangan ke puskesmas hari Jumat."*, then press **Reconnect**. | Lost your signal in the stairwell? It waits, then sends itself once. |
| Change Ben's language in the menu above the phone. | Nine languages, including ones that read from right to left. |
| Scan the code with your own phone, join, and post something broken, with a photo of it. | Not sure what it's called? Show it. A photo needs no translation. |
| Ask the audience to scan the code. | Join in your own language. |

These sentences were checked with the free translator. It is good, not perfect, so try any new sentence before you say it on stage. One sentence at a time works best when you speak. If the button **Ini pertanyaan?** ("Is this a question?") appears, the app wasn't sure what you meant: tap it if you asked something.

If you refresh by accident, the group is still there. Anyone who scans the code can post words and photos, and they show up on your screen. **New group** gives you an empty board with a new code.

## Put it on real phones

Phones only allow the microphone on an `https://` address, so the server needs one. A free way that needs no account is a [Cloudflare quick tunnel](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/). Install `cloudflared`, then:

```bash
cloudflared tunnel --url http://localhost:8090
```

It prints an address ending in `trycloudflare.com`. Put that in a file called `.env` next to this README, and run `npm start` again:

```
PUBLIC_URL=https://your-address.trycloudflare.com
```

Now the code on `/stage` works for any phone. The address changes each time you restart the tunnel. These tunnels block live connections, so the app checks for news every two seconds instead of at once.

To keep it like an app, open it on the phone and choose **Add to Home Screen**.

Without a tunnel, phones on the same Wi-Fi can still use the address that `npm start` prints. Everything works there except the microphone and opening the app with no signal.

Speaking works in Chrome, Edge and Safari. Firefox has no speech recognition, so people type there.

## Better translation (optional)

The translator runs on your own computer with Mozilla's open models. It is free, private, and sometimes clumsy.

If you have a Claude API key, add it to `.env` and the app uses Claude, falling back to the free models if anything goes wrong:

```
ANTHROPIC_API_KEY=your-key
```

```bash
npm run check:ai
```

This is a trade-off. With a key, every message is sent to Anthropic, which keeps it for 30 days. Photos are never sent there. Tell your group before you turn it on.

## What it knows about people

| | |
| --- | --- |
| **Stored** | The name you chose, your language, your posts, photos and replies. All of it sits in one folder, `data/`, on the computer that runs the group. |
| **Never asked for** | Legal name, phone number, email, address, location. |
| **Deleted by itself** | Finished posts after 30 days, all others after 60. |
| **Deleted when you leave** | Everything you wrote, at once. |
| **Who can read it** | People in the group. Whoever runs the server could read it too, as with any server. |
| **Your photos** | Your phone makes a small copy and sends only that. The copy leaves out what cameras hide in a photo, such as where and when it was taken. What the picture itself shows, everyone in the group can see. |
| **Your voice** | The app never records or stores sound. Turning speech into text is done by your phone or browser. Chrome sends the sound to Google to do that; Safari may send it to Apple. Typing avoids this. |

## Make it fit another event

The repair feature is a *pack*: one folder that can be swapped without touching the rest. To make another, copy `src/packs/repair`, export a component that takes a post, and change one line in `src/packs/index.ts`. A few that would fit:

- **Food:** what is about to go off, and who is cooking tonight
- **Heat or storms:** who has been checked on today
- **Letters:** someone who understands an official letter sits down with someone who doesn't

To add a language, add a line to `src/i18n/languages.json`, translate `src/i18n/en.json` into a new file and list it in `src/i18n/index.ts`, add the repair words to `src/packs/repair/words.json`, and add the words its questions are made of to `src/lib/punctuate.mjs`. `npm run typecheck` and `npm test` tell you if anything is missing.

## How it works

```
phone or browser ── posts, replies ──▶ PocketBase (one file, stores everything in data/)
       ▲                                    │
       └────── live updates ────────────────┤
                                            ▼
                                     translator (Mozilla models on this computer, or Claude)
```

- A message appears at once in its own language. Translations land a moment later. Each direction, say Spanish to English, has its own engine, so one message goes into several languages at once and a broken engine can't stop the others.
- Phones write speech down without question marks, and the free translator then takes "can anyone help" for "someone can help". `src/lib/punctuate.mjs` puts the marks back. When it isn't sure, it leaves the sentence alone and shows whoever spoke a button: "Is this a question?"
- The free Indonesian model learned written Indonesian, not the way neighbours talk: "kipas saya mati" (my electric fan stopped working) became "my fan is off", and every child a son. `server/translator/indonesian.mjs` gives it words it knows and corrects what it always gets wrong. Found another one? Add a line there and a test in `tests/translator.test.mjs`. The post itself keeps the words that were said, one tap away for everyone.
- English has traps of its own, and every translation passes through it: "my fan died" became "my admirers passed away". `server/translator/household.mjs` swaps such words for clearer ones before the English goes on to the next language. Nobody sees that wording.
- A need and an offer find each other on the phone itself, so nothing extra is sent or stored. `src/lib/match.ts` compares the English versions, whatever the two were written in. It knows common things by several names, and takes any other thing by its own name. It can miss one or be wrong, so it only shows you what the neighbour wrote, never that it fits.
- With no signal, the app opens and works from what it last saw. Anything you do waits, and is sent exactly once.
- Before a photo goes anywhere, the phone draws it again at 1280 pixels or less. That turns 5 MB into about 200 KB. It waits for signal together with its post. Photos you have seen stay on your phone, so you can look at them with no signal, and are deleted there when the post is.
- The app is Expo and React Native, so the same code makes the website, the iPhone app and the Android app. So far only the website has been tried by hand. The other two compile, but still need a run on real phones.

| Folder | What is in it |
| --- | --- |
| `src/app` | The screens, and `/stage` |
| `src/lib` | Offline sending, live updates, voice, photos |
| `src/i18n` | All the words, one file per language |
| `src/packs` | The swappable feature |
| `server` | Rules about who can see what, and the translator |

## Check it

```bash
npm test
```

```bash
npm run test:e2e
```

The first tests the server, the translations and the words. The second drives the real app in a browser: two people without a shared language, lost signal, blocked connections, voice, photos, leaving. It needs `npm run build` first, and `npx playwright install chromium` once.

For an extra offline translation check, run `node --test tests/multilingual.mjs`. It downloads any missing language packs, checks the word for a fan in all 72 directions, and checks selected schedules and borrowing requests. It does not measure overall translation accuracy.

## What it can't do yet

- **Remove someone, or what they post.** Anyone with the code can join, and nobody can take them out again. Words and photos can only be deleted by whoever posted them. Share the code the way you would share a front door key.
- **Notify you** when the app is closed.
- **Be in two groups** on the same phone.
- **Translate perfectly.** For anything medical, legal or about money, find a person.

## Where things come from

- Repair numbers: [Open Repair Alliance](https://github.com/openrepair/data), July 2026 release, 619,873 records, CC BY-SA 4.0. The app uses the 481,738 that are about one of its 31 kinds of things and have a clear result. "n in 10" is how many of those were marked *Fixed*, the rest being *Repairable* or *End of life*. `src/packs/repair/stats.json` is shared under the same licence. `npm run repair-data` builds it again from the source.
- Translation: [Mozilla's Firefox translation models](https://github.com/mozilla/firefox-translations-models) and [Bergamot](https://browser.mt), MPL 2.0.
- Database: [PocketBase](https://pocketbase.io), MIT.
- Typefaces: Rubik and Anek Devanagari, SIL Open Font License.
- Built with help from Claude Code, an AI coding tool.

## Licence

[AGPL 3.0 or later](LICENSE). Use it, change it, run it for your own street. If you run a changed version for other people, share your changes with them.
