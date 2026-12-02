# BongoHive Quiz

A live, Mentimeter-style quiz for parties and team events. Everyone plays on their phone, and the host runs it on a big screen. Players need **no account and no sign-in**: they scan a QR code, type their name and play.

Built for the BongoHive 2026 end-of-year party, but the title and questions can be changed for any event.

**Live site:** https://bongohive-quiz.netlify.app (host screen: add `#host` to the end)

---

## What it does

**On the big screen (host)**
- Lobby with a QR code, the join link and a live list of everyone who has joined
- Each question opens with a 3-2-1 "get ready" countdown, then a 30-second timer
- Shows how many people have answered, with an avatar for each player that lights up when they answer
- Reveals the right answer, how many people picked each option, and who was fastest
- "That's a wrap" screen, then a drum roll, then confetti and a podium for 1st, 2nd and 3rd place
- If two or more people tie for 1st, it runs tiebreaker questions that only the tied players answer
- Question editor (like Google Forms) with autosave, protected by a host PIN

**On phones (players)**
- Join with just a name
- Big, easy-to-tap answer buttons and a countdown
- After each question: correct or not, and points earned. Places stay hidden until the end.
- Final place and score after the winners are revealed

**Scoring:** 20 points for each correct answer, plus 10 bonus points for the fastest correct answer on each question. Equal scores share a place ("Tied 2nd").

---

## How it works

The app is a **static website** (plain HTML, CSS and JavaScript, with no build step) that talks to **Firebase Realtime Database**, Google's live, shared database.

```
Phones (players) ──┐
                   ├──►  Firebase Realtime Database  ◄──  Laptop (host, big screen)
Netlify serves  ───┘     (game state, answers, scores)
the website files
```

- When the host presses **Next**, the laptop writes the new question to the database, and every phone sees it within a fraction of a second.
- When a player taps an answer, their phone writes it to the database, stamped with **Google's server clock**, so speed is measured fairly.
- **Firebase Anonymous Authentication** quietly gives each phone a random ID. This lets the security rules say "you can only write your own answer" without anyone creating an account.
- The **database rules** (`database.rules.json`) are enforced on Google's servers:
  - Only someone with the host PIN can start the game, change questions or see the right answers
  - Players can't see the answers before the reveal
  - Each player can answer once per question, and only while the timer is running (plus 2 seconds' grace)

### Data structure

| Path | What's in it | Who can read | Who can write |
|---|---|---|---|
| `hosts/<id>` | Devices that entered the PIN | That device | That device, only with the correct PIN |
| `quiz` | Title, questions **with answers**, tiebreakers, seconds per question | Host | Host |
| `game` | Current phase, current question (no answers), timer, reveal | Everyone | Host |
| `players/<id>` | Player names | Everyone | Each player, their own name only |
| `answers/<question>/<id>` | Each player's choice and timestamp | Host, plus each player their own | Each player, once, while the question is open |
| `scores/<id>` | Points, correct answers, fastest bonuses | Everyone | Host |

---

## Files

| File | What it does |
|---|---|
| `index.html` | The page skeleton. One page serves both players and the host (`#host`). |
| `main.js` | Starts the app: connects to Firebase and loads the player or host screen |
| `core.js` | Connection to Firebase, scoring rules, shared helpers. Also contains a **demo mode** that runs without Firebase. |
| `host.js` | The host screen: lobby, questions, reveal, drum roll, tiebreakers, podium, question editor |
| `player.js` | The phone screen |
| `fx.js` | Confetti, plus a backup drum roll made in the browser |
| `app.css` | All the styling (black and gold) |
| `firebase-config.js` | Which Firebase project to connect to |
| `database.rules.json` | Security rules to paste into Firebase |
| `qrcode.js` | Draws the QR code ([qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator), MIT licence) |
| `drumroll.mp3` | Drum roll sound played before the winners are revealed |
| `logo-white.png`, `mark-white.png` | BongoHive logo and logo mark |
| `netlify.toml` | Tells Netlify to publish this folder as it is (no build step) |

---

## Running it yourself

### 1. Try it with no setup (demo mode)

If `apiKey` in `firebase-config.js` starts with `PASTE`, the app runs in **demo mode**. It saves everything in the browser and only works between tabs on one computer. That's handy for trying out changes.

Browsers block parts of this app when it's opened straight from a file, so serve the folder with any simple local web server:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000/#host` in one tab (the demo PIN is `2026`) and `http://localhost:8000` in another.

### 2. Set up Firebase

1. Go to [console.firebase.google.com](https://console.firebase.google.com) and create a project. You can turn Google Analytics off.
2. **Realtime Database:** create a database (europe-west1 is closest to Zambia) in **locked mode**.
3. **Rules:** open the database's **Rules** tab and paste in the contents of `database.rules.json`. Replace `CHANGE-THIS-PIN` with your own host PIN, keeping the single quotes, then click **Publish**.
4. **Authentication:** go to **Get started → Sign-in method → Anonymous → Enable**.
5. **Web app:** on the project's home page, click the `</>` icon and register a web app. Copy the settings it gives you into `firebase-config.js`.
6. **Authorized domains:** under **Authentication → Settings → Authorized domains**, add the address where the site will live, for example `your-site.netlify.app`.

The Firebase settings in `firebase-config.js` are **not secret**: every visitor's browser receives them anyway. What protects the data is the database rules. Never put the host PIN anywhere in this repo.

### 3. Put it online

Pick one:

- **Netlify drag and drop:** at [app.netlify.com](https://app.netlify.com), drop this folder (or a zip of it) onto your project. To update, use **Drop new files**.
- **Netlify linked to GitHub:** in Netlify, choose **Import from Git** and pick this repository. Every push to `main` then goes live automatically. `netlify.toml` already tells Netlify there's nothing to build.

After the first upload, make the site **Public** in Netlify (**Manage → Who can see it**).

---

## Running a quiz

1. On the laptop connected to the screen, open `https://<your-site>/#host` and enter the PIN.
2. **Questions tab:**
   - Set the **quiz title** and the **seconds per question**
   - Add questions with options A to D, and tick **Correct** on the right answer. You can tick more than one.
   - Add a few **tiebreaker** questions, in case of a tie for 1st
   - To add many questions at once, use **Paste questions from text** with this format:
     ```
     Q: Where did we hold the Q2 meeting?
     A: Lusaka
     *B: Siavonga
     C: Livingstone

     Q: True or false: we ran more than 50 events this year.
     *A: True
     B: False
     ```
     Put a `*` before each right answer, and leave a blank line between questions.
3. **Run quiz tab:** players scan the QR code and join. Press **Start quiz**.
4. Press **Next question** after each reveal. The right arrow key or the space bar also works.
5. After the last question, press **Finish quiz**, then **Reveal the winners**. Turn the sound up for the drum roll.

**Tips**
- Open the host page a few minutes early, so the drum roll sound has time to load.
- Always host from the main address, not a Netlify preview address, because the QR code points to whatever address the host page is on.
- Do a short rehearsal with two or three phones and the speakers before the event.

---

## Changing things

| To change… | Edit |
|---|---|
| Points per correct answer and the speed bonus | `POINTS` and `BONUS` in `core.js` |
| The get-ready countdown length | `LEAD_MS` in `core.js` |
| The drum roll sound | Replace `drumroll.mp3`, then set `DRUM_MS` in `core.js` to the moment the cymbal hits, in milliseconds |
| Colours and fonts | `app.css` (the colour variables are at the top) |
| Confetti colours | `cols` in `fx.js` |

---

## Credits

- Built for BongoHive, Lusaka, Zambia
- QR codes: [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) by Kazuhiko Arase (MIT licence)
- Drum roll sound: "Drum Roll 2" by lazychillzone. Check the licence on the site you downloaded it from before reusing it elsewhere.
- Fonts: Ubuntu and Roboto from Google Fonts
