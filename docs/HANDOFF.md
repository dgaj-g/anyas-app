# Anya's App — handoff

A small web app for Anya (first year). Home screen of ten subjects; Maths has three topics: Angles, Minus numbers, and Times and divide. RE (version 10) has three topics from her class notes: The Bible, The Gospels, Bible stories. Science (version 11) has six topics from her Christmas test revision list (both parts, Chemistry and Physics): Hazard symbols, Solubility, Separating techniques, Acids and bases, Forces, Weight and parachutes. French (version 12) is for her Christmas French reading exam, from her French sheet: My school bag, Numbers 1 to 31, The 12 months, My birthday, Pets, and Exam practice (reading messages like the test). HE (version 13) is for her Christmas HE exam, from her HE sheet: Hygiene and safety, Equipment and the cooker, The Eatwell Guide, First aid, and Exam practice (pictures and everything mixed).
No build step: plain HTML, CSS and JavaScript, served by GitHub Pages. Scores go to a private Google Sheet.

## Where things are
- Repo on this Mac: ~/Sites/anyas-app (GitHub: dgaj-g/anyas-app, Pages from `main`).
- Resources Dad drops in: ~/Desktop/Claude Work/Anyas App/<Subject>/ (photos of her work stay there, never in the repo).
- Design record, progress log: ~/Desktop/Claude Work/Anyas App/_build/SPEC.md and PROGRESS.md.
- Keys: only in the `Keys` tab of the private Sheet "Anya's App scores" (and Script Properties). Never in the repo or in chat.
- The Sheet and the Apps Script project "Anyas App scores backend" live in Dad's school Google Drive (his choice, 15 Nov 2026). Web app: Version 1, Execute as Me, access Anyone.

## Privacy rules (keep)
- The public site and repo carry her first name only. No surname, school, class, photos of her work.
- Every page has `noindex`.

## Files
- `index.html`, `css/app.css` — the pupil app shell and the "twilight rose" style. Fonts in `fonts/` (OFL).
- `js/config.js` — `version` and `api` (the Apps Script web-app address; empty = scores stay on the device). Keep `V` in `sw.js` the same as `version`.
- `js/intro.js`, `js/wordmark-data.js`, `js/fx.js` — the drawn "Anya's App" opening, sparkles, chimes.
- `js/app.js` — screens and routes: `#/` home, `#/s/<subject>`, `#/maths/angles`, `#/maths/angles/<lesson>/<see|try|quiz>`. The lesson `plan` is "Add or take away?" (`#/maths/angles/plan/quiz`): a lesson with a `plan` list opens `Player.plan` instead of the Quiz. Minus numbers: `#/maths/minus`, `#/maths/minus/cheats` (the two cheats card), `#/maths/minus/<m1|m2|m3|mmix>/<see|try|quiz>`.
- `js/minus.js` — the Minus numbers bank: every kind of sum, the checker, the slips, the help steps and the two cheats in their fixed words (runs in Node for its gate). `js/minusplay.js` — its screens (signs that join, coloured number chips, dots, warm-up taps before a quiz). Scores save under topic `minus`, lessons `m1`, `m2`, `m3`, `mmix`; the backend needed no change.
- `js/times.js` — the Times and divide bank (version 5): times and divide with minus numbers, brackets, three numbers, squares and sums with an empty box, each with its checker, slips, help steps and cheats in fixed words (`Times.SAY`); it borrows the add and take-away sums from `js/minus.js` for the Mixed quiz. `js/timesplay.js` — its screens (sign chips, pairs of minus signs, the box, the number that hops across the equals) and the five cheats cards. Routes `#/maths/times`, `#/maths/times/cheats`, `#/maths/times/<t1|t2|t3|t4|t5|tmix>/<see|try|quiz>`. Scores save under topic `times`, lessons `t1` to `t5` and `tmix`; the backend needed no change.
- `js/re.js` — all of RE (version 10): every fact card, activity and quiz question, each one tied to a line of her class notes; makes the Try it sets and the quizzes and marks them (runs in Node for its gate). `js/replay.js` — its screens: See it (cards she turns over), Try it (tap in order, join pairs, sort into boxes, fill the gap; she places everything, then it checks; right ones stay, wrong ones come back) and the Quiz (tap an answer; "Stuck? Show me" crosses one wrong answer out). Routes `#/s/re`, `#/re/<bible|gospels|stories>`, `#/re/<topic>/<lesson>/<see|try|quiz>`. Scores save with subject `re`, topic `bible`, `gospels` or `stories`, lessons `b1`–`b7`, `bmix`, `g1`–`g3`, `gmix`, `s1`–`s3`, `smix`; the backend needed no change. Pictures are emoji only: the textbook pictures in her notes never go in the repo.
- `js/sci.js` — all of Science (version 11), the same shape as `js/re.js`: cards, activities and quiz questions, each tied to a checked fact. It is written by `Claude Work/Anyas App/_build/science/export.py` from the fact list there (`facts.py`), which also feeds her printed revision sheets; edit the content files there and re-export, never `js/sci.js` by hand. `js/replay.js` plays both RE and Science (`makePlay(engine, subject)`). Pictures: `img/ghs/` (the five hazard symbols) and `img/sci/` (diagrams drawn by `dg.py` from numbers); a picture is named in the content as `ghs:<name>` or `dg:<name>` and always shown with an empty alt, so it never gives the answer away.
- `js/fr.js` — all of French (version 12): the lessons (cards, Try it, quiz) and the engine that draws each quiz, each Try it and each reading message. It is written by `Claude Work/Anyas App/_build/french/export.py` from her French sheet (`Anyas App/French/Anya French.docx`, read by `extract.py`; every French word, accent and ’ comes from the sheet by script) and the design in `plan.py`; edit those and re-export, never `js/fr.js` by hand. Played by `js/replay.js` (`makePlay(FR, 'french')`): quoted French is marked `lang="fr"` and hyphenated numbers never split. Routes `#/s/french`, `#/french/<sac|nombres|mois|anniv|animaux|exam>/<lesson>/<see|try|quiz>`. Scores save with subject `french` and these topic ids; the backend needed no change.
- `js/he.js` — all of HE (version 13): the lessons (cards, Try it, quiz) and the engine that draws each quiz and each Try it. It is written by `Claude Work/Anyas App/_build/he/export.py` from her HE sheet (`Anyas App/HE/Anya HE.docx`, read by `extract.py`; every rule, use, cause, step and food group comes from the sheet by script; shown wording changes only through `SHOW_RULES` / `SHOW_EXACT` in `plan.py`) and the design in `plan.py` and `content.py`; edit those and re-export, never `js/he.js` by hand. Played by `js/replay.js` (`makePlay(HE, 'he')`); the Eatwell pie is drawn by code in `replay.js` (`pieSrc`, in her sheet's order); the kitchen pictures in `img/he/` are ARASAAC pictograms (credits in `img/he/CREDITS.md`). Routes `#/s/he`, `#/he/<hyg|equip|eat|aid|hexam>/<lesson>/<see|try|quiz>`. Scores save with subject `he` and these topic ids; the backend needed no change.
- `js/questions.js` — the question bank, checker and slip tags. `js/diagram.js` draws every picture from numbers. `js/ring.js` draws the adding-up ring.
- `js/lessons.js` — "See it" (drag, sort, find the twins). `js/player.js` — "Try it", the Quiz, "Add or take away?" (she picks what to do; the app does the sums) and the score screen they share. `js/store.js` — keys, saving, offline queue.
- `admin/` — Dad's page. `backend/Code.gs` — the Apps Script. `tools/` — icon and wordmark makers, mock server, gates.

## Run it locally
    cd ~/Sites/anyas-app && nohup node tools/mock-server.js 8787 > /dev/null 2>&1 &
Open http://localhost:8787/?fast=1&api=http://localhost:8787/api#k=test-anya (Dad: `#k=test-dad`). `?seed=7` fixes the questions; `?fast=1` skips the intro.

## Gates (run before every deploy)
    cd ~/Sites/anyas-app && node tools/gates/g1-questions.js
    cd ~/Sites/anyas-app && node tools/gates/g1-minus.js
    cd ~/Sites/anyas-app && node tools/gates/g1-times.js
    cd ~/Sites/anyas-app && node tools/gates/g1-re.js
    cd ~/Sites/anyas-app && node tools/gates/g1-sci.js --max 400
    cd ~/Sites/anyas-app && node tools/gates/g1-fr.js
    cd ~/Sites/anyas-app && node tools/gates/g1-he.js
    cd ~/Sites/anyas-app && NODE_PATH=$(npm root -g) node tools/gates/walk.js walk-out 390x844 375x667 820x1180 1180x820
    cd ~/Sites/anyas-app && node tools/gates/g2-backend.js
- G1 checks every question kind: the answer is right, the picture matches, options are sound; the add-or-take-away slips ("mixed", "added", too big) are named; every "Add or take away?" round has one right choice, true sums and a reason on each wrong choice; its planted faults must be caught.
- G1 minus works every sum a second way, checks each help step and each slip reason is true for its sum, that no help prints the answer, and that the help and the working say each cheat in its fixed words; its planted faults must be caught.
- G1 times does the same for Times and divide, and also checks that every one of the 74 questions on Anya's two class sheets (Practice D and E, 23 Nov) is a kind the bank can make and marks right, that every lesson's set has every kind it promises, and that no after-answer screen goes over 25 words; its planted faults must be caught.
- G1 RE reads her class notes (`Claude Work/Anyas App/Religion/Anya RE.docx`, or the file named in `RE_NOTES`) and checks them against `js/re.js`: every fact line in the notes is taught by a card; every card, answer, activity and quiz answer is made only of words from the line it names (plus a short list of plain joining words); every drawn quiz has one right answer and no wrong answer that is also true; its planted faults must be caught. If the notes cannot be read it stops and says nothing was checked. Run it after any change to `js/re.js` or to the notes.
- The walk also plays every RE lesson (cards, each kind of activity right and wrong, each quiz right, wrong and with help) and checks Dad's page names the RE lessons. `ONLY=re` walks RE alone; `ONLY=science` walks Science alone (and checks the words on every diagram are at least 11.5px tall on screen and every hazard symbol at least 40px); `ONLY=french` walks French alone (every lesson, every Try it right and wrong, every quiz with help, every reading kind; the 25-word cap counts English words only, since the French on screen is what she reads). `ONLY=he` walks HE alone (every lesson, every Try it right and wrong with "Stuck? Show me", every quiz with help, the picture and pie questions). `ONLY=controls` runs just the planted faults.
- The walk plays every lesson and quiz, "Add or take away?", all of Minus numbers and all of Times and divide, right and wrong, as a pupil at four screen sizes, checks nothing scrolls or spills, word limits, help steps (a sum with her numbers, the last one left as "= ?"), score saving, the offline case and Dad's page; its planted faults must be caught. Screenshots land in `walk-out/<size>/`. Look at them. It takes about 40 minutes. `ONLY=times` in front of the command walks Times and divide alone.
- G2 runs `backend/Code.gs` against stand-in Google services: setup, keys, saving once only, formula-safe text, Dad-only detail, the wrong-key lock. Run it whenever `Code.gs` changes.

## Deploy
- Front end: commit, push `main`; Pages rebuilds in about a minute. Bump `version` in `js/config.js` and `V` in `sw.js` together so phones pick up the new files.
- Backend (only when `backend/Code.gs` changes): paste into the Apps Script project "Anyas App scores backend", Deploy → Manage deployments → edit → New version. The web-app address stays the same.
- First-time backend setup, in this order:
  1. Name the project first: `Anyas App scores backend` (plain letters only; a dash or apostrophe in the name breaks Google's permission screen).
  2. Paste `backend/Code.gs`, save.
  3. Run `setup` once (it is the first function, so Run picks it). It makes the Sheet "Anya's App scores" and the keys. The permission click is Dad's.
  4. Deploy → New deployment → Web app (Execute as: Me; Who has access: Anyone). Put the `/exec` address in `api` in `js/config.js`, bump the version, push.
- Keys and links are in the `Keys` tab of the Sheet. `newKeys()` makes fresh ones (old ones stop working).
- While `api` is empty the app still works: scores stay on her device and send themselves once `api` and her key are in place.
- On this Mac (`localhost`) `api` is always empty unless the address carries `?api=`: tests never write to the real Sheet.

## Getting in
- Anya: open her ready-made link once, or type her key on the key screen. Spaces, dashes and capitals do not matter.
- An iPhone or iPad Home Screen app keeps its own storage, apart from Safari. After "Add to Home Screen" she types her key once inside the Home Screen app.
- Dad: `admin/` has a "Dad's key" box; his ready-made link fills it. Typing Dad's key on Anya's key screen also opens his page.

## Adding to it
- New topic in Maths: add question kinds + lessons in `js/questions.js`, See-it activities in `js/lessons.js`, a card in `subject()` in `js/app.js`; extend G1.
- New subject: it already has a home button and an "on its way" page; give it a topic list in `js/app.js` and its own lesson files.
- Pupil-screen rules: job line of 14 words or fewer; 25 words of prose at most; a labelled "Stuck? Show me" that shows what to do; nothing scrolls on a work screen; every waiting button shows it is busy.
- "Stuck? Show me" (version 4): each step is 10 words or fewer plus the sum with her own numbers; every sum is worked except the last, which ends "= ?"; the picture marks what to look at. Three steps at most.
- A topic that needs remembering (like Minus numbers): pick the fewest rules, fix their words once in the bank, and use those exact words in the help, the reasons, the warm-up taps and the end screens.
- Minus numbers, fixed words (in `js/minus.js` `SAY`): "Same signs make a plus. Different signs make a minus." / "Same signs: add. Different signs: take away. Bigger wins the sign." / "Cover the signs to see which is bigger." Never say a minus number "is bigger"; the gate fails any help, reason or warm-up that words a cheat another way.
- Times and divide, fixed words (in `js/times.js` `SAY`): "Same signs make a plus. Different signs make a minus." / "Cover the signs. Times the numbers." / "Pair up the minus signs. A pair makes a plus. One left over makes a minus." / "The answer is minus, so the signs are different. The answer is plus, so the signs are the same." / "Change side, change sign." / "Do the brackets first." / "No × or ÷? Add or take away." The sign rule is the same sentence as the touching-signs cheat in Minus numbers on purpose: one sentence to remember, and the last line tells her when it does NOT apply.
- New RE notes: add cards (each with the line of the notes it comes from), activities and questions to `js/re.js`, then run G1 RE until it passes. Where the notes have a slip (a misspelling, a wrong date), teach the right fact or leave the date out, and tell Dad; never copy the slip.
- G1 Science checks `js/sci.js` against the checked fact list (`tools/gates/sci-facts.json`): every fact on the revision list is taught, every card and answer names its fact, word limits, give-aways between questions, and every order activity is one checked by hand (`tools/gates/sci-reviewed.json`).
- New Science: change the content in `Claude Work/Anyas App/_build/science/` (the fact first, then the card), run `python3 export.py` there, then G1 Science and `ONLY=science` walk. Her booklet scans never go in this repo.
- G1 French reads her French sheet itself and checks `js/fr.js`: every French row on the sheet (38 words, 1 to 31, 12 months, key phrases, examples) is on a card exactly as printed; every French and English pair is a row of the sheet; every drawn quiz, Try it and reading message has one right answer and no wrong answer that is also right or that sits next to a word in the message (the `NEVER` pairs in `plan.py`, such as un cahier / a book); word limits; no question gives away another; every memory line is word for word from `plan.py`; its 18 planted faults must be caught. If the sheet cannot be read it stops.
- New French: change `_build/french/plan.py` (or the sheet), run `python3 export.py` there, then G1 French and the `ONLY=french` walk. Where the sheet has a slip, teach nothing from that line and tell Dad. The sheet and the revision list photo never go in this repo.
- G1 HE reads her HE sheet itself and checks `js/he.js`: every line of the sheet is taught by a card; every card, answer and Try it line is the sheet's words (or a `SHOW_RULES` / `SHOW_EXACT` change); every drawn quiz and Try it has one right answer and no wrong answer that is also right (the `NEVER` lists in `plan.py`); picture questions have only names as answers; word limits; no question gives away another; its 22 planted faults must be caught. If the sheet cannot be read it stops.
- New HE: change `_build/he/plan.py` or `content.py` (or the sheet), run `python3 export.py` there, then G1 HE and the `ONLY=he` walk. Small calls made in the build are in `_build/he/small_calls.txt`. Never hand-draw a kitchen object; the palette knife and pot stand have no picture. The sheet and the revision list photo never go in this repo.
- The class sheets and exit tickets live in `Claude Work/Anyas App/Maths/`. They never go in this repo.
