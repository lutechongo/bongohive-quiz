# BH Fun

BongoHive's own platform for icebreakers, quizzes and party games, in the spirit of Mentimeter. A host puts a game on the big screen. Everyone else plays on their phone: they scan a QR code, or type a 4-digit room code and their name. Players need **no account and no sign-in**. Hosts sign in with their BongoHive Google account.

- **Live site:** https://bh-fun.netlify.app
- **Host pages:** https://bh-fun.netlify.app/#host
- **Firebase project:** `bongohive-quiz`

This is an internal BongoHive project. It is a static website with no build step: plain HTML, CSS and JavaScript on **Netlify**, with **Firebase Realtime Database** for live data and **Firebase Authentication** for sign-in.

---

## Contents

1. [What it does](#what-it-does)
2. [Game types](#game-types)
3. [How it works](#how-it-works)
4. [Files in this repository](#files-in-this-repository)
5. [Setting it up from scratch](#setting-it-up-from-scratch)
6. [Putting a new version live](#putting-a-new-version-live)
7. [Running it on your own computer](#running-it-on-your-own-computer)
8. [Managers and game ideas](#managers-and-game-ideas)
9. [The demo video and the feedback link](#the-demo-video-and-the-feedback-link)
10. [Security](#security)
11. [Testing checklist](#testing-checklist)
12. [Troubleshooting](#troubleshooting)
13. [What's next](#whats-next)

---

## What it does

### For hosts (`/#host`)

- **Sign in with Google.** Only `@bongohive.co.zm` accounts can host.
- **Games library.** Every host sees every published BongoHive game. Each game card shows a status:
  - **Draft** (grey): only you can see it.
  - **Published** (orange): ready to run, anyone at BongoHive can run it.
  - **Played** (green): it has been run at least once.

  Filters: All games, My games, My drafts. You can search by game name or host.
- **New game.** Name it, pick a type (a quiz, one round type, a mix of round types, or a party game), then add questions or rounds. The editor saves as you type.
- **Preview.** See the big screen and a phone side by side, with pretend players. You can step through Lobby, Answering, Results and End, in light or dark.
- **Publish, then Run.** Publishing makes the game show for everyone. Run opens a room with its own room code and QR code. Two hosts can run different games at the same time.
- **Rerun.** Running a played game again starts a fresh session. Results from earlier runs stay saved.
- **Results per game.** Each game has its own page with every run, the winners, and how each round went.
- **History.** Every finished session is saved:
  - Filters: search by game or host, Year, Month, Game type and Hosted by. They're built to stay useful after years of games.
  - Sessions are grouped by month and load 20 at a time.
  - Each session shows the winners, a list of rounds you can open one by one, and a **Download results** spreadsheet (CSV).
- **Game ideas** (`/#host/ideas`):
  - Anyone can suggest a game BH Fun doesn't have yet.
  - Everyone can give each idea a thumbs up or a thumbs down.
  - Managers set each idea's status: New idea, Being built, Ready to play or Not for now. See [Managers and game ideas](#managers-and-game-ideas).
- **Help.** The **?** button opens a short guide and a 1-minute demo with a voiceover and captions.
- **Light or dark.** Host pages and game screens each have a light and a dark look. Phones follow the big screen.

### For players

- Scan the QR code, or open the site and type the room code, then type a name. A team can join as one player using its team name.
- Big buttons, a countdown, and results on the big screen. Places stay hidden until the winners are revealed.
- Any game can start with just one player, which is handy for testing.

### Scoring

- **Quiz:** 20 points for each right answer. Equal scores share a place, and ties for 1st go to tiebreaker questions.
- **Party games** that have right answers (for example Rebus and Who is it?) give points, and the top scorers get a podium.

---

## Game types

**Round types.** Use one type for the whole game, or mix them.

| Type | What happens |
|---|---|
| Quiz | Questions with right answers, a timer and a podium. Questions can have a picture and a description. |
| Poll | Vote on options, no right answer |
| Word cloud | Words grow as more people say them |
| Would you rather | Two choices, see how the room splits |
| This or that | A quick series of pairs |
| Have you ever | Yes or no, see how many have |
| Open answers | Short typed answers on a wall |
| Scale | Rate 1 to 10, see the average |
| Ranking | Put items in order, see the top pick |

**Party games**

| Game | What happens |
|---|---|
| Who is it? | Everyone writes a fact about themselves, then the room guesses who wrote each one |
| Two truths and a lie | Spot the lie |
| Imposter | Everyone gets the same word except one person. Find them. |
| Human bingo | Find colleagues who match each square |
| Most likely to | Vote for the colleague who fits |
| Anonymous gratitude | Thank-you notes, sent anonymously |
| Rebus | Work out the hidden phrase from a picture or text puzzle |

There are no bidding or money questions, on purpose.

---

## How it works

- Hosts sign in with **Google**. Players sign in **anonymously** in the background, so each phone gets a random ID without an account.
- The **database rules** (`firebase/database.rules.json`) run on Google's servers and decide who can read and write what. They are the real protection, not the website code.
- Room codes are 4 digits. A code can be reused 12 hours after its room was opened.

### What's in the database

| Path | What's in it | Who can read | Who can write |
|---|---|---|---|
| `games/<id>` | A saved game: `meta` (owner, status draft or published) plus `quiz` or `deck` (the rounds) | BongoHive hosts | Its owner |
| `sessions/<id>` | A finished session: standings, round results, points | BongoHive hosts | The host who ran it |
| `rooms/<code>/meta` | Who is hosting, which game, when it opened | Everyone signed in | The host |
| `rooms/<code>/quiz` | Copy of the questions **with answers** | That room's host | The host |
| `rooms/<code>/game` | Current phase and question (no answers) | Everyone signed in | The host |
| `rooms/<code>/players/<uid>` | Player names | Everyone signed in | Each player, their own |
| `rooms/<code>/answers`, `resp` | Each player's answers, stamped with the server's time | The host, and each player their own | Each player, while a question is open |
| `rooms/<code>/pts`, `scores` | Points | Everyone signed in | The host |
| `ideas/<id>` | A suggested game: name, description, how to play, what the screens show, status, note | BongoHive hosts | The person who suggested it creates it. Managers change it. The author can remove it while it's still a new idea. |
| `ideaVotes/<id>/<uid>` | `1` for thumbs up, `-1` for thumbs down | BongoHive hosts | Each person, their own vote |
| `managers/<email>` | `true` for each BH Fun manager | Each person can check only themselves | Nobody from the app. Added in the Firebase console. |

---

## Files in this repository

The website files sit at the top level so they can be dropped straight onto Netlify. The `firebase/` folder is **not** part of the website.

| File | What it does |
|---|---|
| `index.html` | The page skeleton, with the loading emblem. Players use `/`, hosts use `/#host`. |
| `main.js` | Starts the app and decides between the player and host pages |
| `firebase-config.js` | The Firebase web app settings (see [Security](#security)) |
| `core.js` | Connection to Firebase, sign-in, rooms, scoring, shared helpers. Also the **demo mode** and the in-memory sandbox used by Preview. |
| `shell.js`, `shell.css` | Host pages: sign-in, games library, new game, publishing, results, history, help |
| `ideas.js` | Game ideas: suggest a game, votes, the manager's status panel |
| `host.js` | The quiz editor and the quiz big screen |
| `redit.js` | The editor for round types and party games |
| `rhost.js` | The big screen for round types and party games |
| `rounds.js` | Every round type and party game: what it saves, sample content, how answers add up |
| `join.js` | The room code screen on phones |
| `player.js`, `rplayer.js` | The phone screens during a quiz, and during rounds and party games |
| `preview.js` | Preview: the real big screen and phone, with pretend players |
| `theme.js` | Light and dark for host pages and game screens |
| `loader.js` | The BongoHive emblem loader |
| `demo.js` | The 1-minute demo: scenes, captions, voiceover, feedback link |
| `fx.js` | Confetti and sounds |
| `qrcode.js` | Makes the QR codes |
| `app.css` | Styles for the big screen and phones |
| `demo-1.jpg` … `demo-7.jpg` | Pictures used by the demo |
| `logo-dark.png`, `logo-white.png`, `mark-white.png` | BongoHive logos |
| `drumroll.mp3` | The drum roll before the winners |
| `netlify.toml` | Netlify settings: no build step, and the `firebase/` folder is never served |
| `firebase/database.rules.json` | The database rules. Paste them into the Firebase console. **Do not upload this to Netlify.** |
| `CHANGELOG.md` | What changed in each version |

---

## Setting it up from scratch

You only need this for a brand-new Firebase project. The live site already runs on `bongohive-quiz`.

### 1. Firebase

1. Go to https://console.firebase.google.com and create a project, or open `bongohive-quiz`.
2. **Authentication** → Sign-in method → turn on **Google** and **Anonymous**.
3. **Authentication** → Settings → **Authorised domains** → add your site's address, for example `bh-fun.netlify.app`.
4. **Realtime Database** → Create database (europe-west1 is fine).
5. **Realtime Database** → **Rules** → delete what's there, paste everything from `firebase/database.rules.json`, and press **Publish**.
6. **Project settings** → General → Your apps → add a **Web app**. Copy its settings into `firebase-config.js`.

### 2. Netlify

Either way works:

- **Drag and drop:** in Netlify, open the site → **Deploys** → drag **all the files at the top level** of this repository onto the drop area. Don't include the `firebase/` folder (Netlify drag and drop skips folders anyway).
- **From GitHub:** in Netlify, choose **Add new site → Import from Git**, pick this repository, leave the build command empty and the publish folder as `.`. Every push to `main` then goes live. `netlify.toml` already blocks the `firebase/` folder from being served.

---

## Putting a new version live

1. Upload the changed files to Netlify (or push to GitHub if Netlify is connected).
2. If `firebase/database.rules.json` changed, copy all of it into Firebase → Realtime Database → **Rules** and press **Publish**. Rules only change in the console, never on Netlify.
3. Open the site and press **Ctrl+Shift+R** (or **Cmd+Shift+R** on a Mac) to skip the old copy in the browser.

---

## Running it on your own computer

You need any simple web server, because the app uses JavaScript modules.

```bash
cd bh-fun
python3 -m http.server 8000
```

Then open http://localhost:8000/#host.

**Demo mode.** If `apiKey` in `firebase-config.js` starts with `PASTE`, the app runs without Firebase. Everything is saved in the browser only, and every tab on that computer shares it. Open the host page in one tab and the join page in another to try a full game. A yellow bar says when demo mode is on, and in demo mode you are always a manager.

To sign in with Google locally, add `localhost` to Firebase → Authentication → Authorised domains.

---

## Managers and game ideas

Managers can change the status of a game idea (New idea, Being built, Ready to play, Not for now), say who's building it, and add a note everyone sees. When the status changes, the person who suggested the idea sees a note on their Games page.

Managers are kept in the database, not in the code, so no email address ends up on GitHub.

**To add a manager:**

1. Firebase console → **Realtime Database** → **Data**.
2. Next to the top of the tree, press **+**. Name: `managers`. Leave the value empty and press **+** again inside it.
3. Name: the manager's email address in lower case, **with every dot changed to a comma**. For example `jane.banda@bongohive.co.zm` becomes `jane,banda@bongohive,co,zm`.
4. Value: `true` (without quotes). Press **Add**.

The commas are there because Firebase doesn't allow dots in names. To remove a manager, delete their line. The change works straight away. They may need to reload the page.

"Ready to play" means a developer has built the game into BH Fun. Changing the status doesn't build anything by itself.

---

## The demo video and the feedback link

The demo (the **?** button → **Watch a 1-minute demo**) has 9 scenes:

1. A welcome
2. Seven steps, from creating a game to rerunning it
3. An ending with **Share feedback** and **Watch again**

The scenes and their spoken lines are in `demo.js` (`SCENES`). The pictures are `demo-1.jpg` to `demo-7.jpg`.

**Voice.** The voiceover uses the browser's own speech. It picks one British voice once and keeps it for the whole demo. It prefers the most natural ones the computer has: Microsoft Sonia or Libby in Edge, or Google UK English Female in Chrome. How natural it sounds depends on the device. People can pause, jump to any step, or turn the voice off.

**Feedback link.** Paste your Google Form link into `FEEDBACK_URL` at the top of `demo.js`:

```js
export const FEEDBACK_URL = 'https://forms.gle/your-form';
```

While it's empty, the Share feedback button stays hidden.

---

## Security

- **The Firebase web settings in `firebase-config.js` are not secret.** Google designs them to be public: every visitor's browser gets them anyway. The database rules and the authorised domains are what protect the data. It's fine for them to be on GitHub.
- **Real secrets never go in this repository.** That includes the AI key planned for later. Secrets go in Netlify → Site configuration → **Environment variables**. `.gitignore` already skips `.env` files.
- Only `@bongohive.co.zm` Google accounts can host, see games, sessions and ideas, or vote. Players only ever see the room they joined, and never the answers before the reveal.
- There's no host PIN any more. Sign-in replaced it.

---

## Testing checklist

Before putting a big change live, run through this on the live site or in demo mode:

- [ ] Sign in with a BongoHive account. A non-BongoHive account is turned away.
- [ ] Create a game, add rounds, **Preview** it, **Publish** it, then **Run** it.
- [ ] Join on a phone with the QR code, and with the room code. Start with one player.
- [ ] Play through to the end. Check the winners, then the game's results page and **History**.
- [ ] Try each History filter, and **Download results**.
- [ ] Suggest a game idea, vote on it, and (as a manager) change its status.
- [ ] Switch light and dark on host pages and on the big screen.
- [ ] Watch the demo with the voice on, then pause and play.

---

## Troubleshooting

| What you see | What to do |
|---|---|
| "This web address is not allowed to sign in yet" | Add the address under Firebase → Authentication → Settings → **Authorised domains**. |
| A page shows nothing, or "permission denied" in the browser console after an update | The new rules aren't in Firebase yet. Paste `firebase/database.rules.json` into Realtime Database → Rules and **Publish**. |
| The Ideas page is empty, or a manager can't save a status | Check the rules are up to date and the manager is added correctly: commas for dots, value `true`. |
| The old version still shows | Reload with **Ctrl+Shift+R** (or **Cmd+Shift+R**). |
| A yellow warning in Netlify's preview pane | That's Netlify's preview blocking navigation. Press **Visit site** and test there. |
| Demo pictures are missing | Upload `demo-1.jpg` to `demo-7.jpg` with the other files. |
| The demo voice sounds robotic | That's the device's built-in voice. Edge on Windows and Chrome usually have the most natural British voices. |

---

## What's next

- **AI drafts:** describe a game and let AI draft the rounds. Its key will live in Netlify environment variables.
- Games from the **Ideas** list, built in order of votes.
