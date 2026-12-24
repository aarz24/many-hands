# Many Hands

**Ask a neighbour. Help a neighbour. Everyone in their own language.**

![Two phones side by side. Ana sees the board in Spanish and Omar sees the same board in Arabic.](docs/stage.png)

Many Hands is a noticeboard for a building, a street, a food bank or a repair café. You say what you need, or what you can offer, by speaking or typing. Everyone else reads or hears it in their own language, with the original words one tap away.

There is no price field, because nothing is for sale. There are no ratings, points, profiles, maps, ads or trackers either. It asks for a first name, or any name you like, and nothing else.

[Watch it work](docs/demo.mp4) (one minute, no sound).

It works in Arabic, English, Filipino, French, Hindi, Indonesian, Portuguese, Spanish and Turkish. The app's name changes with the language, to words people already use for pitching in together: *Minga*, *Mutirão*, *Coup de main*, *العونة*, *श्रमदान*, *Gotong Royong*, *Bayanihan*, *İmece*.

![Four screens: asking in Spanish, the board in Hindi, a conversation in English, and a finished job in Arabic.](docs/screens.png)

## Why

Things get thrown away because people don't know that someone two doors down could fix them. The knowledge is there. Language gets in the way.

When someone writes that a thing is broken, the app shows how often volunteers manage to fix one, and what usually stops them. The numbers come from more than 480,000 real repairs at community events. That is Sustainable Development Goal 12, target 12.5: less waste, through prevention, repair and reuse.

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

## Show it on your own

`/stage` puts two working phones and an invite code on one screen. It is the real app, twice, talking through the real server.

| Do this | Say this |
| --- | --- |
| Press **Add example posts**. | This is one building's board. Ana reads it in Spanish, Omar in Arabic. |
| As Ana, tap **Necesito ayuda**, then the microphone: *"Mi hervidor está roto y tengo un bebé en casa. ¿Alguien puede ayudarme a arreglarlo?"* | Ana's kettle is broken. Ana speaks Spanish and would rather talk than type. |
| As Omar, tap the yellow post's blue button. | Omar can help. And look: this is how often volunteers get a kettle working again. |
| As Omar, reply: *"يمكنني إصلاحه غدا بعد العمل."* | Omar can fix it tomorrow after work. Ana reads that in Spanish. |
| As Ana, open the post, then tap **Ya está hecho**. | Done together. No money changed hands. |
| Press **Cut signal**, post something as Ana, press **Reconnect**. | Lost your signal in the stairwell? It waits, then sends itself once. |
| Ask the audience to scan the code. | Join in your own language. |

These sentences were checked with the free translator. It is good, not perfect, so try any new sentence before you say it on stage.

If you refresh by accident, the group is still there. **New group** starts clean.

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

This is a trade-off. With a key, every message is sent to Anthropic, which keeps it for 30 days. Tell your group before you turn it on.

## What it knows about people

| | |
| --- | --- |
| **Stored** | The name you chose, your language, your posts and replies. All of it sits in one folder, `data/`, on the computer that runs the group. |
| **Never asked for** | Legal name, phone number, email, address, location. |
| **Deleted by itself** | Finished posts after 30 days, all others after 60. |
| **Deleted when you leave** | Everything you wrote, at once. |
| **Who can read it** | People in the group. Whoever runs the server could read it too, as with any server. |
| **Your voice** | The app never records or stores sound. Turning speech into text is done by your phone or browser. Chrome sends the sound to Google to do that; Safari may send it to Apple. Typing avoids this. |

## Make it fit another event

The repair feature is a *pack*: one folder that can be swapped without touching the rest. To make another, copy `src/packs/repair`, export a component that takes a post, and change one line in `src/packs/index.ts`. A few that would fit:

- **Food:** what is about to go off, and who is cooking tonight
- **Heat or storms:** who has been checked on today
- **Tools:** what is already in the building before anyone buys one
- **Letters:** someone who understands an official letter sits down with someone who doesn't

To add a language, add a line to `src/i18n/languages.json`, translate `src/i18n/en.json` into a new file and list it in `src/i18n/index.ts`, and add the repair words to `src/packs/repair/words.json`. `npm run typecheck` and `npm test` tell you if anything is missing.

## How it works

```
phone or browser ── posts, replies ──▶ PocketBase (one file, stores everything in data/)
       ▲                                    │
       └────── live updates ────────────────┤
                                            ▼
                                     translator (Mozilla models on this computer, or Claude)
```

- A message appears at once in its own language. Translations land a moment later. Each direction, say Spanish to English, has its own engine, so one message goes into several languages at once and a broken engine can't stop the others.
- With no signal, the app opens and works from what it last saw. Anything you do waits, and is sent exactly once.
- The app is Expo and React Native, so the same code makes the website, the iPhone app and the Android app. So far only the website has been tried by hand. The other two compile, but still need a run on real phones.

| Folder | What is in it |
| --- | --- |
| `src/app` | The screens, and `/stage` |
| `src/lib` | Offline sending, live updates, voice |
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

The first tests the server, the translations and the words. The second drives the real app in a browser: two people without a shared language, lost signal, blocked connections, voice, leaving. It needs `npm run build` first, and `npx playwright install chromium` once.

## What it can't do yet

- **Remove someone.** Anyone with the code can join, and nobody can take them out again. Share the code the way you would share a front door key.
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
