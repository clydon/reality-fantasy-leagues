# Plan: free and do-it-yourself, so a couch never depends on one person or on our bot

> **Status (December 31, 2026):** e3-midseason is merged and live, with Check the results and a show's own sources in it. Round 1, results with your own ChatGPT, still has to be wired up.
>
> *Before that:* **Status (2026-12-14): Discovery done and the direction settled with the user (12 decisions). Round 1, episode results, is
> designed; its screens are built on made-up states and the link code is built and tested; none of it is wired to the
> server. Committed on e3-midseason, not pushed. What's left is listed under "Round 1 ... what's built and what's left".** The inventory and the research below are
> facts as of this date; "The shape" is a proposal; "Decisions" fills in as the user answers. Takes over the do-it-yourself half
> of [PLAN-ai-access.md](PLAN-ai-access.md) (parked: its money, tiers and ads stay parked there).

## Why (the user, 2026-12-13)

"Right now we have a lot that relies on my own automation. Which without my upkeep, could break and force users to do research
themselves. We have a nice temp url generator and open chatgpt, but we need a much more casual appropriate way for users to add
new shows, research episode results, create a game gpt feature, anything and everything on their own. We want it to get as
close to 'so easy grandma who can't open a PDF can do it'."

- **Every AI use gets a consistent do-it-yourself way**, for the future free users.
- **Anyone on the couch can bring results in**, not only the couch's or the game's owner: "If they abandon or are afk for an
  extended period the couch becomes dead."
- **Tamper precautions if they come cheap**, else a level of trust: "this is casual first."
- **Then a layer on top: results crowd-sourced**, so not every couch and game needs someone to run the prompt.
- "Design and simplicity is probably the most important here." Any screen goes through the three skills
  ([DESIGN-PROCESS.md](DESIGN-PROCESS.md)) and a human walkthrough with mistakes, undo and mis-taps
  ([HUMAN-WALKTHROUGH-DESIGN.md](HUMAN-WALKTHROUGH-DESIGN.md)).
- "Tell me if and when you can think of an easier workflow than our current short url, chatgpt link, copy and paste."

## What exists today (inventory, 2026-12-13; re-checkable by grep)

### The plumbing every AI feature shares

- **Our bot:** `src/lib/server/ask-bot.ts` calls the separate llm-browser-api service (ChatGPT in a real browser on a VM, with
  Codex and Claude's CLI as other routes). Off unless `LLM_BROWSER_API_URL` and `LLM_BROWSER_API_KEY` are set. When it's down
  each feature hides its bot button or answers 503.
- **The clock:** `src/app/api/cron/bot-research/route.ts`, called by the bot VM's own timer (there is no Vercel cron). One call
  runs one due job (scheduled research, Getting it ready, the catch-up, write-ups) **and also refreshes the TV listings and
  moves keep-up shows along**. So if the VM stops, things that need no AI stop too.
- **The do-it-yourself link:** the app builds the question, parks it at `/b/<code>` for 7 days (`src/lib/server/ai-briefs.ts`),
  and opens `chatgpt.com/?hints=search&q=<one line pointing at the link>` (`src/lib/ai-brief.ts`). The person waits, copies
  ChatGPT's whole answer, comes back and pastes. The sheet is `src/new/backstage/ask-ai.tsx` (Open · It answers · Paste it
  back; "Another AI? Copy the question"). The paste is read as JSON for free; a bad one is refused.
- **Paid keys:** nothing a person can reach spends one (the standing rule).

### Each job: how it runs, the free way, and who may do it

| Job | Runs by itself? | Do-it-yourself today | Who may do it | One answer serves |
|---|---|---|---|---|
| **Add a show** | No AI: TVmaze and TMDB | n/a | Anyone signed in (10 new shows a day) | Everyone |
| **Make it a game** (how the show works, who's in it) | Our bot | Yes: two pastes, then "Looks right" | Anyone signed in (5 a day) | Everyone (the rulebook stays "unreviewed") |
| **Getting it ready** (rules, what scores, cast, episodes) | Our bot, on the clock | Yes for each step, a paste each; its episodes paste fills write-ups only, results are queued for the bot | Whoever follows or plays the season | Everyone |
| **Who went home** | Our bot, only on seasons the site admin switched on | Yes: the link and a paste, or picked by hand | **Only whoever runs a game** on that couch | Every couch on the season |
| **Full results** | The same | Yes: the link and a paste | Anyone who plays on the couch and has revealed the episode (a couch can limit it to runners) | Every couch on the season |
| **Write-ups and headlines** | The clock, 2 h after an episode | Copy-only (no link), only for episodes you've watched; never editable | Followers and players | Everyone |
| **Describe a game, a typed change** | Our bot, while you wait | **None** (the gallery's taps and Randomize work) | Anyone on the couch (10 a day) | One person |
| **Bingo squares, researched trivia, the bot's card and calls** | The bot's schedule, admin-switched seasons only | **None** (the desk can paste bingo) | Site admin | Everyone |
| **A moment added to a game** | The scheduled full run | **None** | n/a | The season |
| **A show's rules changed mid-season** | Runners vote, then the bot writes the edit | **None** | Runners, then the bot | The season |
| **What scores, on a couch's own rulebook copy** | The bot | Yes: a paste | A runner | The couch |
| **Sports** (scores, stats, standings) | ESPN, no AI | n/a | n/a | Everyone |
| **Score it, community scoring** | No AI: the couch taps | n/a | The couch | The couch, and only as a draft: never a final score |
| **Randomize a game** | No AI | n/a | Anyone on the couch | One person |

### What only the site admin can do, that a show needs to keep going

- Switch a season's scheduled research on (`show_seasons.bot_research_on`, false by default). Without it nothing arrives by
  itself: no results, bingo or trivia.
- Settle a disputed result the bot didn't (the tie-break run is a desk switch, off by default; what's left sits in the desk's
  Inbox).
- Change a cast after setup (someone who joins mid-season, a name, the groups).
- Fix air dates, the episode count, or a wrong TV listing.
- Fix a rulebook ("Suggest a fix" only reaches the desk's Inbox), mark a player-made rulebook reviewed.
- Bingo banks, suggested moments, made-for games.
- Keep the bot's VM ticking (see The clock).
- Nobody at all can fix a wrong write-up (BACKLOG 259).

### How results are trusted today

- Results are **the season's**, not a couch's: one row an episode in `episode_research`, with who sent it, from which couch and
  how (`paste | quick | hand | bot | autopilot | tiebreak | catchup`). Every league on the season reads them.
- Each sender is one voice (`src/lib/game/fact-status.ts`): one voice nobody disputes is **reported** and already counts in
  every game on every couch; two that agree are **confirmed**; a disagreement or a player's flag is **disputed** and nothing
  moves until it's settled; an admin's call is locked.
- A paste is only checked for shape (it's JSON, it's this episode). **Anyone allowed can paste any text, and one person's
  paste is live on every couch that plays the season**, until someone flags it or takes it back. Undo withdraws it everywhere.
- A couch can keep its own ruling for its own games (`rulings.ts`).

### What the first look at the screens showed (2026-12-13, `scripts/dev-test/check-new-results-ways.js` at 390)

- Results live inside **Games you run**, a place a plain player never opens. (Tonight has "Full scores need one paste" for
  players.)
- The page sells three ways with prices (Copy and paste, free; One tap, $1 a season; Autopilot, $5, coming soon).
- The paste sheet has to say "If you haven't watched, copy it without reading": ChatGPT's answer names who went home, so the
  person doing the favour is the one spoiled.
- The human walk of today's flows (bot away, owner away) is `walkthrough.js --world=diy`; its round is in
  [WALKTHROUGH.md](WALKTHROUGH.md).

## Easier than link, copy and paste? (web research, 2026-12-13: read, not yet tried on a phone)

| Idea | What the research found | Verdict |
|---|---|---|
| **Our own GPT that sends the answer back** (PLAN-ai-access's stage 2) | Custom GPTs were retired on every plan on 2026-12-11; their Actions don't carry over | Dead |
| **A ChatGPT plugin** (the replacement: an MCP server ChatGPT calls with the answer) | Free accounts can use plugins, on phones too. Publishing needs identity and domain checks, a privacy policy and terms, test cases, a demo video and a review. No documented link that opens a plugin with the question typed. Whether it can search and then send in one go is unproven | Possible, heavy, unproven. A later bet |
| **A link at the end of ChatGPT's answer that carries the answer back** | ChatGPT strips or warns on links it built itself ("Check this link is safe"). A link that appears word for word on the page it read should show | Only works where the answer is a choice from a list: **who went home** is one (a link per cast member, in codes). Needs a 30-minute phone test |
| **Read the clipboard when they come back** | Android: the app can read it on return after one permission. iPhone: one tap, then the system's Paste bubble | Small, real: saves the paste step |
| **Share to the app from ChatGPT** | Android only, installed app only | Not worth leading with |
| **Another free AI by link** | Perplexity runs from a link signed out on Android; the rest need sign-in or drop the question | ChatGPT stays the one link |
| **A free API with web search, called by the server** | Google's free search grounding survives only on its older 2.5 models (500 a day); most other free ones closed this year | A sturdier *bot* than a browser, still ours to keep up. Not do-it-yourself |

### The phone test (kit: `scripts/dev-test/diy-phone-test.js`; two questions parked on production 2026-12-13, gone by 12-20)

**Test 1, who went home as a link back: passed on Android** (the user, 2026-12-13, the ChatGPT app on a free account, Survivor 51
Episode 10). ChatGPT read the parked page, named nobody, and replied with tappable "Send the result" links that opened the app
with the right codes (Maggie Nestor and Carter Krull, the episode's double elimination, both right). What it taught:
- **Two people out came back as two links with the same words.** A person wouldn't know to tap both, and two links give away
  that two left. One link has to carry the whole answer: the page lists a link for each pair of people still in as well.
- **ChatGPT adds `&utm_source=chatgpt.com`** to the link. The way back has to ignore anything extra.
- Still to try: signed out in a private tab, an iPhone, whether the tap shows a warning, whether it lands in the installed app
  or a browser where the person isn't signed in (so the code alone must be enough to take the answer).

**Test 2, results as one line of codes: passed on Android** (the same phone and account). Five moments, 21 people: ChatGPT
replied with one small code block (its own Copy button), named nobody, and every code matched the accepted results for Episode
10 (two immunity wins, four on the reward, six who got votes, the two who left; nothing missing, nothing made up).

**Signed out (an incognito tab, the same phone, 2026-12-13):** both questions sent by themselves, no sign-in asked. Test 1's
link opened the website, not the installed app (incognito never opens it; a signed-out browser is what an iPhone will give too,
so the answer must be taken from the code alone). **Test 2 came back worse: the code for leaving the game was missing from both
people who left, and one person's votes.** Two possible causes, not yet told apart: signed-out ChatGPT is a weaker model that
searches less, or the question's "never write ... how anyone left" read as a ban on that code. The kit's wording now says words
are banned and codes are safe; the re-run decides. Either way: **a signed-out answer is the weakest voice**, which is what the
offer-then-automatic rule and a second carrier are for.

**On the web, signed in (a normal tab, and this PC's ChatGPT bot, which is the same situation; 2026-12-13):**
- The question doesn't send by itself there: the person taps Send. (Signed out, and in the ChatGPT app, it sends.)
- **ChatGPT sometimes refused the link question**: "I can't help submit elimination results to a fantasy or prediction app";
  "...a fantasy prediction or gambling service". 2 of 7 asks through the PC's bot, and the user's own tab. The words that set it
  off were ours: "a fantasy app", "Tap to send it to Game Your Show", "Send the result". **Neutral wording** (the user: "We
  should avoid explicitly saying this is sending to an app. It's filler text anyways"): the one line says only "Please open
  this page and follow it closely…", the reply is "Found it." and a link labelled "Continue". 5 of 5 answered, no refusal (the
  question in the message, not yet from a parked page). `src/lib/ai-brief.ts briefLine` carries the old words today, on every ask.
- **Codes, five moments, three asks:** two right in every code; one missed that the second person left and gave two people
  votes they didn't get.
- **The real checklist in codes, three asks (9 people, 21 questions each, about 25 s an ask against the JSON ask's two minutes):**
  162 to 172 of 189 answers the same as the stored research. Who left and how, who was at tribal, the vote counts and individual
  immunity were right in all three. What differed: "learned of an advantage" (no against the stored "unknown", 9 an ask), who
  voted for whom (the episode had two votes and the checklist has one answer for it), the reward's fine print, and challenge
  places the stored answer left empty. One reply put commas between people and a space inside one person's answers: the reader
  has to find people by their codes, not by the spaces (the kit's does now).
- `--bot=<code>` in the kit asks the PC's bot any parked question N times, so a wording is counted, not guessed.
- **One link for the whole answer** (`--pairs`: a link for each person still in and for each pair, 9 people and 36 pairs, 4,070
  characters; the neutral line; read from its parked page): 5 of 5 answered "Found it." with a single Continue, no refusal.
  Which link it chose needs a phone (the right one ends `VVS5K`).

**Today's long questions with the neutral line** (the user's question, 2026-12-13): the real 41,157-character full-results
question for Survivor 51 Episode 10 (production's own, parked again), asked 3 times through the PC's bot: 3 of 3 came back as
whole JSON for all 9 people in 40 to 50 s, with the right two exits and both immunity wins. So the neutral line carries the long
questions too. Not tried with it: how it works (21,000), what scores (13,800), who's in it.

**ChatGPT's words around the link, polished** (the user: "found results with high confidence ... click here to send results
back"; `--pairs --say=polished-app`): the reply is `Found Episode 10's results with high confidence.` and one link as a
heading, `Tap here to send the results back to Game Your Show`. 10 of 10 through the PC's bot (5 naming the app, 5 not), no
refusal: it was "a fantasy app" in the one line that set the refusals off, not "send". How the heading looks on a phone, and
which link it picks, need a phone.

**Full scores by link: it works** (the user's phone, 2026-12-13, the web signed in; `--real --link`, and `--frag`). The
question asks ChatGPT to spell the whole coded answer into an address it builds itself
(`…/?r=<run>&a=EP_XR,SD.M6Q_XJ,TW1,BP-HMT.…`). OpenAI is said to block or warn on links ChatGPT writes; it did neither: the
big link showed, the tap opened the app, and the address carried every person's answers, both after `&a=` (338 characters) and
after `#a=` (341). 6 of 6 through the PC's bot wrote the two lines. Read back and compared with the stored research: 166 and
165 of 189 answers the same. Both exits, their vote counts and (in one of the two) both immunity wins were right; the second
missed one immunity win and left the episode's own two answers out. ChatGPT wrote **two** votes for each person (the episode
had two councils), which the checklist's one answer can't hold: the real format takes a repeated answer. So:
- **One way back for everything.** Who went home and the full scores both come back by one tap on a link. No copy, no paste.
  Pasting is kept only as the way round when a link won't open (press and hold the link, Copy, paste: the reader takes an
  address).
- **Length:** about 340 characters for 9 people, so about 650 for a premiere's 18; the safe ceiling is about 2,000.
- **`&a=` over `#a=`:** the server reads the first by itself; the second needs the page's script. ChatGPT adds
  `&utm_source=chatgpt.com` after it either way.
- **Not known yet:** an iPhone, signed out, the ChatGPT app with a built link, and a season with 18 people.
- **Noticed on the phone:** ChatGPT shows source cards under its answer. A recap's headline there could name who went home;
  the link sits above them and the sheet says only "tap its link".

**Numbers and a couch's own moments** (the user's question, 2026-12-13): they already ride. A count is a code and its digits
(`TW7`, seven votes; `ST3`, third place: both came back in the user's links). A season's added moments are checklist
questions like any other, so they get codes with no code written for them: Survivor 51's nine (chosen for a reward, sat out,
learned of an advantage…), Below Deck 13's fourteen (most counted "each time", so numbers; 16 questions a person, 10 people),
The Traitors 5 (38 questions a person, 20 people, 8,800 characters). What a code can't carry: an answer in free words (what an
idol was called, a job title, anything else notable) and a couch's own free-text question. The prototype missed one question
that names another person (The Traitors' round-table vote): the real one reads the question's type, not its wording.

**"Search more sites, start from trusted ones, only answer when sure" (the user's idea, measured 2026-12-13; `--thorough`,
`--agree`):** the same Episode 10 checklist asked 5 times as it is and 5 times with the show's six stored research sites
(`shows.research_domains`), a three-page floor and "write a code only when pages agree". **It didn't help.** Against the stored
answer (the two-vote question left out): 170 to 174 of 180 as it is, 169 to 176 thorough. The same in all five runs: 172 of
189 as it is, 156 thorough. About 8 s slower. And every one of the 16 replies that day said "with high confidence", the ones
with mistakes included: the phrase reassures, it doesn't measure.
- **Where the runs differ is a handful of questions, not the whole answer:** challenge places (21 of the 35 differences as it
  is), chosen for a reward, votes for someone who got one or two, learned of an advantage (our own rating: patchy), and "on the
  tribe that won reward" after the merge. Who left and how, who was at tribal, the big vote counts, immunity, journeys and
  idols were the same in all ten (one immunity slip).
- **So what raises confidence is ours to do, not ChatGPT's:** (1) fix the questions that can be read two ways (two votes in
  an episode, a team reward after the merge, places only when a page lists them); (2) use each moment's reliability, which the
  rulebook already keeps (reliable · usually · patchy): a reliable one counts from one answer, a patchy one waits for two that
  agree; (3) two answers beat one better answer: any two runs agree on about 96%, so a second ask (three taps now) settles
  what the first left unsure, and the card can say how many are unsure; (4) keep the show's sites in the question (they cost
  nothing and help it find the episode), and learn them per show: the long JSON asks list the pages read, so sites whose
  answers were later confirmed rank up, and a new show's are asked for once when it's set up.

**Is it the question's wording, or the answer in codes?** (the user's question, 2026-12-13; all through the PC's bot on
ChatGPT, Survivor 51 Episode 10, 9 people, the two-vote question left out, a couldn't-tell read as no):

| Asked as | Runs | The same in every run (of 180) | Against the stored answer (of 180) | Seconds |
|---|---|---|---|---|
| Today's long JSON question (41,000 characters) | 5 | **171** | 173 to 178 | 38 to 50 |
| Codes, every yes/no answered y, n or u for every person (`--layout=explicit`) | 5 | **167** | 169 to 174 | 29 to 35 |
| Codes, each person's answers, left out = no | 5 | 166 | 170 to 174 | 24 to 29 |
| + trusted sites, three pages, only when pages agree | 5 | 160 | 169 to 176 | 32 to 38 |
| + trusted sites, "until near-certain confidence for each question, person and moment" (the user's phrase) | 5 | 164 | 166 to 175 | 27 to 39 |
| + that, and the five loosest questions told what counts | 5 | 146 | 153 to 174 | 24 to 33 |
| Codes, each question with who it's true of (`--layout=question`) | 5 | 132 | 164 to 173, one unreadable | 22 to 30 |

- **The answer in codes costs little.** At five runs each the long JSON question is the same in 171 of 180 and the best coded
  layout in 167. (After three runs the JSON stood at 178: more runs find more splits. Always compare at the same count.)
- **Every layout wobbles on the same few questions:** learned of an advantage (the rulebook's own rating: patchy), challenge
  places, a vote count of one or two, "on the tribe that won reward" after the merge, chosen for a reward. With every answer
  explicit, nothing else split: who left and how, who was at tribal, every vote count and immunity were the same in all five.
- **Wording about effort moved nothing.** Three pages, trusted sites, near-certain: the same within the noise, and ChatGPT
  took only a few seconds longer. The free model decides how much it searches.
- **More instructions in codes, or the answer turned round by question, made it worse** (a run with 11 couldn't-tells and a
  wrong exit; a run that couldn't be read).
- **The layout to build: every answer explicit.** About 770 characters for 9 people (measured: 718 to 785) against 290
  left-out-is-no, so about 1,550 for a premiere's 18: inside a link's 2,000, with less room to spare. A long checklist with a big cast (The Traitors: 20 people, 38 questions)
  goes past it and rides after `#a=`, which no server has to carry, or in two links.
- **A trap in measuring:** the bot answers through Codex when its ChatGPT signs out, without saying so. `--agree` counts
  ChatGPT's answers only; the first try at the two layouts was 7 of 10 Codex's and was thrown away. A JSON reply can also come
  with a sentence before it, or two answers glued together: the reader takes the first whole one.

**Missed, or wrongly counted?** (checking decision 9's assumption on the 25 ChatGPT runs of Episode 10, every layout: 135
yes/no answers, a person and a question each.) 117 were the same in all 25 (12 always yes, 105 never). Of the 18 that weren't:
5 were yes in most runs and missed in a few (chosen for a reward 96% and 88%, an individual reward win 96%, learned of an
advantage 76%, at tribal 96%); 2 were a coin toss (56%, 60%); 11 were yes only now and then (learned of an advantage for three
people in 12% of runs each, "on the tribe that won reward" for the four who went on the reward in 16 to 28%, an immunity win
that never happened in 1 run of 25). So both happen: a real moment is sometimes missed, and a soft one is sometimes counted
that most runs don't see, about 1 run in 8 for the patchy moment and 1 in 4 for the one that can be read two ways. The second
kind is what a reworded question fixes (decision 9 stands: score at once, let a later answer correct it).

**The reward questions reworded, the tribe questions dropped after the merge** (decision 10's first try, `--reword
--drop=`, every answer explicit, 5 runs): not shown to help. That batch was the same in 142 of 162 against 153 of the same 162
before, but for other reasons, which matter more:
- **People mixed up.** In 2 of the 5 runs an immunity win and a vote went to the wrong one of two people (the codes were
  `CFK` and `7J2`), and in another someone who stayed was marked as leaving. Across about 30 coded runs that night it happened
  in 3 or 4; in the 5 long JSON runs, which write names, never. **This is what answering in codes really costs:** ChatGPT
  works in names and turns them into codes at the end.
- **Five runs can't show a small wording effect,** and one bad run swamps it.
- **The free account may have changed model part-way.** About 80 asks went through one free ChatGPT account that evening; a
  free account drops to a smaller model past its allowance, and the bot can't see which one answered. The later batches
  (this one, `--sharp`, `--layout=question`) are the worse ones. Not proven either way, and a free user's own answers have
  the same ceiling.
- **So, before more wording is tried:** a bank to measure on, as Describe has (several aired episodes of several shows with
  results a person has confirmed, each wording asked 20 or more times, one change at a time, the model recorded where it can
  be). And two guards that don't wait for it:
  1. **An anchor and a cross-check.** Who went home comes back as one of the listed links, picked by name (right in every one
     of about 30 runs); the coded detail rides behind it in the same address (`?r=<run>-<who left>&a=<the rest>`). The two
     must agree on who left, or the answer is refused whole and asked again. That catches the worst mix-up, and a run that
     has one is a run not to trust.
  2. **Simpler codes for people,** tried on the bank: numbers in the list's order, shuffled each ask, in place of three
     random characters.

**The build's shape on a phone** (the user, 2026-12-14; `--real --link --anchor --layout=explicit`, the two tribe questions
dropped): one link, 707 characters, opened the app. Who left, picked by name: Maggie Nestor and Carter Krull, right. The
coded answers said the same two left, so the cross-check passed. All 9 people, every yes-or-no answered; 153 of 171 the same
as the stored answer, the differences the usual ones (challenge places the stored answer leaves empty, one reward win and one
chosen-for-a-reward missed). Two things it taught, both fixed in `answer-codes.js`: ChatGPT marked both as leaving and said
how for neither (the question now asks for how with every exit, and a missing one is said), and a copied address ends in a
markdown backslash before `&utm_source` (the reader stops at it).

**Test 3, the real checklist in codes** (`--real`): built, not parked or tried yet. The season's own research questions for
everyone still in (Survivor 51 Episode 10: 9 people, 21 questions each, 2 about the episode; 6,600 characters against the JSON
ask's 30,000). A token is `CC` (yes, or that choice), `CC?` (couldn't tell), `CC3` (a number), `CC>PPP` (another person);
anything left out is no. `--decode` reads a line back and compares it with the stored research field by field. **What codes
can't carry** (free text and structure): what was found or played in the show's words, anything else notable, a mid-episode
tribe move, and the episode's summary, next air time, format section, facts and holdings. So the free way's full results are
"everything that scores"; the rest stays with the bot's ask or an ask of its own.

**The bigger answer:** the easiest round trip is the one nobody has to make. Three things cut how often anyone does it at all:
1. **Once an episode for the whole app.** Results are already the season's; the first couch to bring them in has done it for
   every couch. That is the crowd-sourcing layer, and it's half built. What it lacks is trust between couches (below).
2. **A floor with no AI.** Who went home is one tap on a face. The couch already taps moments in Score it. If no research ever
   comes, a couch should still be able to finish its night.
3. **Answers in codes, not names** (an idea to test): the parked question gives each cast member a random code and asks ChatGPT
   to answer in codes only. The person carrying it can't read it (no spoiler), can't easily change it (the codes are ours, a
   new set each time), and it's short enough to fit a link. The risk: ChatGPT naming people anyway while it searches.

## The shape (a proposal)

**One ladder for every job.** Each job that needs outside facts tries the same rungs in the same order, and one sheet shows
where it is:

1. **Already known:** someone, anywhere, brought it in. Nothing to do.
2. **Free data, no AI:** TV listings, ESPN.
3. **Our bot, when it's up.** A bonus, never needed.
4. **Ask ChatGPT yourself.** Anyone on the couch. One sheet, the same everywhere.
5. **By hand.** Taps, anyone on the couch.

And for the extras (bingo, trivia, write-ups, headlines): when no rung has them, they're simply not there. Nothing says
"missing".

**A couch never waits on one person.** The jobs that keep a season going (results, a late cast change, a wrong air date) are
any member's. What ends or changes a game for everyone (rules, removing people, stopping it) stays with whoever runs it.

**Trust without an admin.** Who brought a result in is always shown; anyone can take their own back; anyone can flag one. A
flag is settled by a second person's answer, never by waiting for the desk.

## Decisions

The user's, 2026-12-13 (an interview, each a named choice):

| # | Decision |
|---|---|
| 1 | **Trust between couches: offer, then automatic.** What your own couch brings in counts for your couch at once, with who brought it in and Undo. Another couch's results are offered with one tap ("Results are in from another couch · Use them", or get your own). Once two couches, or a couch and the bot, agree, they arrive everywhere by themselves. |
| 2 | **The floor with no AI: yes, after a wait.** If no research is in by final results time (noon the next day), what the couch tapped stands, marked "scored by the couch". Research that arrives later replaces it, and the players are told what moved. (This changes community scoring's "a draft, never final".) |
| 3 | **Phones: iPhone and Android both, and assume a new user has no ChatGPT account** and has never opened it. |
| 4 | **The first design round is episode results:** who went home and the full results, by anyone, with the trust rule and the floor. One sheet that adding a show and creating a game reuse after. |

| 5 | **The results card as shaped: build it** (the title, who brought it, the three stages as the picture, one button; design-round/diy-results-shape.md). |
| 6 | **Anyone on the couch may get the results, watched or not** (the answer is a link or codes they can't read). Tapping who went home by hand stays with people who watched. |
| 7 | **One reminder a couch an episode, the next morning** (9 AM, the season's zone), never on episode night, and only if nothing is in or on its way. |
| 9 | **Soft moments score right away, like everything else** (the user, 2026-12-13: "I think we score right away, I'm assuming soft moments are more likely missed than wrongly counted"). No waiting for a second answer by a moment's reliability; a later answer that differs moves the points under the rules there already are (the newest counts until final results; after them a second look, and the players are told). |
| 10 | **Reword what can be read two ways, and don't ask what can't apply** (the user, 2026-12-14: "It feels more like an ambiguity issue"; their example: "won the reward challenge" and "did not win reward but was chosen to participate in reward"; "some need filtering or explicit 'pre merge only'"). The home is each rulebook's own questions, for every show; a question a phase rules out isn't asked in that phase. |
| 11 | **A person can set a value by hand** (the user: "there's a cap to how accurate, consistent, and reliable we'll get so we may have to include a way a person can manually set a value"). The session's reading: it's Something wrong?'s second half: say what it should be, and that counts for the couch at once as an answer by hand, named, with Undo, offered to other couches like any answer. |
| 12 | **Your own moment gets tidied before it's asked** (the user: "adding your own moment might need an 'AI refactoring' stage where we reword it to be something that's not ambiguous, no spelling errors"). One reading, when it can apply, yes/no or a count, spelled right; the person sees theirs beside the tidied one, the tidied one chosen. For round 2 (the one sheet everywhere) and PLAN-create-a-game's own moments. |
| 13 | **A show may have sources of its own** (the user, 2026-12-14: "our end goal is always an abstracted way in which we can use gpt to get any kind of data from any show, BUT I'm certainly open to coding in exceptions for shows ... that use very niche data sources/apis/scrapers/whatever is best. we will always fall back to just a chatgpt ask"). A purpose-built source is one more voice for that show, never the only way in. |
| 14 | **Several sources, on purpose** (the user, 2026-12-14: "its important to have redundancy ... one site admin just has to be afk for our endpoint to be abandoned and our users to be questioning where is the data. we can ask the same questions on multiple sites, take whats agreed and what is an outlier (data points/moments mentioned that we didnt see in others) then maybe gpt the points that directly conflict with each other"). This is the voices rule the results already settle by (`fact-status.ts`): each source is a voice, agreement confirms, a lone mention is reported, a conflict is disputed and only the conflict is asked again. No source is ever the only way in. |
| 8 | **A standing OK, 2026-12-13 only:** further test questions for the phone test may be parked on production (`ai_briefs`, 7 days each). |

Stated to the user as assumptions and not objected to:
- The design works with our bot switched off; the bot is a bonus.
- Money, tiers and ads stay parked; this round takes the "$1 a season" talk off the results screens.
- Any couch member does the jobs that keep a season going; rules, removing people and stopping a game stay with whoever runs it.

Calls made by the session (open to pushback):
- **Taking another couch's results isn't a second voice.** "Use them" makes them count for your couch; it doesn't confirm them
  for anyone else. Only an answer of your own (a paste, a tap, the bot) agrees or disagrees.
- **"Two agree" means two different couches, or a couch and the bot.** Two people on one couch agreeing settles it for that
  couch, not for strangers.
- **A hand entry is a source like a paste:** yours at once, offered to other couches, automatic at two.
- **The carrier has watched the episode,** while ChatGPT's answer shows names. If answers in codes hold up in the phone test,
  anyone may carry.

## Open questions for the user

1. When whoever runs a couch or a game is gone for weeks: do members only get the keep-going jobs, or is the couch handed on
   (to whom, after how long)? For the owner-away round.
2. Whether ChatGPT's first line should keep saying "with high confidence": every reply said it, the ones with mistakes
   included.

## Round 1, episode results: what's built and what's left (2026-12-14)

**Built** (branch e3-midseason, committed 2026-12-14, not pushed):

| Piece | Where | State |
|---|---|---|
| The one line ChatGPT gets, saying only what to do | `src/lib/ai-brief.ts briefLine` | Done. A commit of its own, so it can go out alone: every ask on production still carries "a fantasy app". |
| The answer in codes inside one link, with the cross-check | `src/lib/game/formats/answer-codes.js` (`makeBook`, `buildQuestion`, `readAnswer`, `toPayload`), `tests/answer-codes.test.js` (10) | Done and tested for every shipped format; proven on a phone in this shape (707 characters, the cross-check passed). **Not wired:** no route takes the link, no ask is kept on the server. |
| The results card's words, every state | `src/lib/game/results-card.ts` | Done. No unit tests yet. |
| The card, the Get the results sheet, the return page | `src/new/show/results-card.tsx`, `get-results.tsx` | Built as real parts on made-up states: dev-only `/welcome/diy-results` (`results-story.tsx`), shot by `scripts/dev-test/story-diy-results.js` (all 19 card states 304 px). **Not on Tonight, not wired.** |
| The walk of today's flows | `walkthrough.js --world=diy`, WALKTHROUGH.md round 25 | Done (the baseline). |
| The measuring kit | `scripts/dev-test/diy-phone-test.js` | Done: writes any test question, asks the PC's bot N times, reads answers back, counts agreement. A trial tool: it goes when the bank (below) replaces it. |

**Left, in order** (backend first: the rule lives on the server):

1. **An ask kept on the server.** A table for an ask: its run, its book (the codes), who asked, the couch, season and episode,
   when, and what came back. `makeBook`'s `rand` from the server's own source. The question parked as a brief
   (`ai_briefs`), built by `buildQuestion` from the season's rulebook checklist, the people still in
   (`resolveSeasonResearchContext`), the show's research sites, and with what the phase rules out dropped (decision 10).
2. **The way back:** `GET /r` (today the tests land on `/?r=…&a=…`: decide the path, keep the address's shape) reads the
   address with `readAnswer`, from the code alone, once; files it as that person's answer through the path a paste takes
   today (`toPayload` → `researchFromPaste…`), and shows the return page. A refusal (not-ours, part, mixed-up) says so and
   offers the question again. A `.d.ts` for the module.
3. **Who went home by anyone on the couch who watched**, and Get the results by anyone on the couch (decisions 6; today:
   runners only for who went home, players who've revealed for full results). Sending who went home by hand marks the
   episode watched for them.
4. **A second vote kept:** the checklist's "who they voted for" takes more than one answer (the module already hands the
   extras back as `repeats`).
5. **Trust per couch** (decision 1): a couch's own answers count for it at once; another couch's are offered (`Use them`,
   kept per couch, not a voice); two couches, or a couch and the bot, make it everyone's. `fact-status.ts` reads the same
   voices per couch; the season sync applies a couch's view to its leagues.
6. **Something wrong? settles without the desk** (decision 11): a flag asks for a second answer; **What should it be?** sets
   one value by hand as an answer of its own. Its screens aren't drawn yet (a mini design session: the journey's
   "Something wrong? can set it right").
7. **The floor** (decision 2): at final results time with no research, the couch's Score it taps become its results (a source
   of their own), replaced by research later with the players told.
8. **The one reminder** (decision 7): the morning after, 9 AM, only when nothing is in or on its way.
9. **The screens, wired:** the results card on Tonight (first in the aired episode's chapter while anything is missing; Start
   watching an outline while the card's button is yellow), the sheet opening ChatGPT and waiting for the answer to land, the
   return page, the picker's one-tap confirm, the paste way round. Games you run › Results loses its Ask an AI part and its
   prices. `/welcome/diy-results` and `results-story.tsx` go.
10. **The second walk** (`walkthrough.js --world=diy`, the journey's fifteen paths played as a person: mis-taps, Back, a
    refusal, nothing found, two answers that disagree), one batch of fixes, then the story at 390 again and the user's look.
11. **The push**, on the user's word, never a Wednesday: a migration for step 1's table, rehearsed on a copy of production.

**Beside the build, not blocking it:**
- **A bank to measure on** (as Describe has; for Survivor the answers are survivoR's, "A show's own sources" below): several
  aired episodes of several shows with results a person has confirmed;
  each wording asked 20 or more times through the PC's bot, one change at a time, only ChatGPT's answers counted, the model
  recorded where it can be. Then, measured on it: simpler codes for people (numbers in the list's order, shuffled each ask),
  each loose question reworded (decision 10), the show's sites.
- **Reword the rulebooks' loose questions** (decision 10), for every show: one reading each, and a phase that rules a
  question out. Survivor's known ones: an individual reward win against being chosen to come along; "on the tribe that won"
  after the merge; challenge places only when a page lists them; votes when an episode has two councils.
- **Phone tests not yet run:** an iPhone; signed out with the build's shape; the ChatGPT app with a link it builds; a
  premiere's 18 people (about 1,550 characters); a show with a long checklist and a big cast (The Traitors: past 2,000
  characters, so two links or `#a=`); reading the clipboard on return for the way round.
- **Purpose-built sources for one show** (the user, 2026-12-14: "open to coding in exceptions for shows ... we will always
  fall back to just a chatgpt ask"): see "A show's own sources" below.
- **Housekeeping:** test rows in production's `ai_briefs` expire by themselves by 2026-12-21; the PC's bot signs out of
  ChatGPT every so often and answers through Codex without saying so (memory: ask-ai-bot).

## Check the results: correcting an episode with nothing pasted (2026-12-14)

The user, on correcting Survivor 51 Episode 12 (a paste, then 8 decisions and 8 notices): "there needs to be an easier way to
correct the results ... that doesnt involve pasting anything. Itll graphically show us cast faces and the moments. clearly
tell us what is missed, what was incorrect, etc. then a toggle of whether or not we send 'results changed' updates." And:
"the 'pasting' is something we want to eventually eliminate from the app ... we want the one click solution everywhere (and
things that arent included in that can be elegantly manually added)." Then, the same day: the check must include **an AI's
look as the last link of the chain** ("more nuanced moments that might not be caught in just the 3 mentioned sources ... show
it as an AI derived result ... ask anything that hasnt been answered by the other sources"), with **a manual way beside our
bot, for admins too** ("a parallel short link 3 button press option in case i dont want to use our bot").

**Design:** docs/design-round/results-check-journey.md (Intent), -first-view.md (PFD), the review's findings fixed in one
batch (results-check-shape.md). Story frames: `.ui-atlas/stories/results-check/` (`scripts/dev-test/story-results-check.js`;
its page is built by `spec.py` there and `story-build.py`). The story, as shown to the user 2026-12-14:
https://claude.ai/artifact/MsovyKwif3CRRbKe3GEYU4.

**Built** (pushed 2026-12-14):

| Piece | Where |
|---|---|
| The rule: missed, wrong, ok, split, unchecked; what's picked; an AI's look (`soft`) | `src/lib/game/sources/check.js` (pure), `tests/results-check.test.js` (8) |
| The check: reads the show's sources itself, compares with the games, by person | `src/lib/server/results-check.ts checkResults`, `GET /api/desk/seasons/[id]/episodes/[n]/check` |
| A source says "didn't happen" by laying its answers over an answer that makes the result (no map of questions to results) | `check.js layOver` |
| The fix in one go: adds filed as the person's answer by hand then decided, removals decided, ONE sync | `fixResults`, `POST` the same path |
| Tell players: off sends no notice (`SyncOptions.quiet`); on, the notice waits for the toast's Undo (`hold`, 10 s) | `season-decisions.ts`, `push-events.ts notifyResultsChanged` |
| Undo: the whole fix back, quiet if the fix was (or inside the hold) | `restoreFix`, `desk-undo.ts` type `fix` |
| A stale fix is refused (the games moved since the check) | `version` |
| The AI's look, by our bot: asked only the checklist questions no source answers (the whole standard question when no source had the episode), read dry, a `soft` source | `checkResults(..., { ai: true })`, `?ai=1` |
| The AI's look by hand (**round 1's steps 1 and 2, built**): the same cut-down question in codes, parked as a brief, the ask kept with its book; ChatGPT's link lands on `/r`, the address read once and kept on the ask; a desk admin signed in there goes straight back to the episode (`?ask=<run>`), anyone else gets a plain page and the waiting sheet picks it up | migration `0478_ai_asks.sql`, `src/lib/server/ai-asks.ts`, `askYourself`, `src/app/r/route.ts`, `/welcome/answer` |
| The row and the sheet | `src/new/desk/results-check.tsx`, on the desk's Episode page (`episode.tsx`) |
| The toast's Undo takes no tap in its first half second (it rises where the button was) | `src/new/ui/toast.tsx` |

Rehearsed on a copy of production: one tap finds Episode 12's 7 missed and 1 wrong; the fix moves the same scores as the
paste and 8 decisions did (Weekly Lineup: Joanna +3, Conor +5); Undo puts every score back; Tell players on is one notice a
person, off is none. The AI's look, tried for real through the PC's bot: Survivor 51 Episode 12's two uncovered questions in
about 2 minutes (nothing more found); The Traitors 5 Episode 10, a show with no sources, the whole episode in about 2
minutes (it agreed with nearly everything in the games and reported a few results of its own). By hand: the question was
4,342 characters; ChatGPT answered in codes inside one link (`/r/?r=CM7M4F-6JNDP&a=EP_WRy.67M_DQn…`), the address came home,
and the check read it. Not yet tried on a phone against production (a brief on localhost can't be read by ChatGPT).

**Decided 2026-12-14** (the user handed three of the four choices back: "your rec for the best overall decision", "we are in
the admin flow so longer wait times isnt a concern", "whats the best uiux decision here"):
- **One source alone:** a missed moment it reports is ticked and its row says "1 source" (a lone mention is "reported" in
  the voices rule and reaches the games; a moment is likelier missed than invented). Taking a result OUT still takes two
  sources agreeing: one voice against the games' answer is a split.
- **The AI is asked twice,** and what both looks report is ticked, in or out; what one look reports is listed as the AI's,
  unticked, with Tick all. It's the rule the results already settle by (one late look alone never changes a game; in once a
  second agrees), paid for with minutes the desk has. Each look is kept (`ai_asks`, kind `results-check-bot`) so an answer
  carried home from ChatGPT counts as one of the two. On the real Traitors run one look alone would have added 17 results.
- **See what moves** (each game's point changes before correcting): later, BACKLOG 113's note.
- **Undo after players were told** asks first ("Take the correction back? ... they get one more notice") and then tells
  them: their points move back, and a silent change is what costs trust. Inside the toast's ten seconds, and for a
  correction made with Tell players off, Undo is immediate and silent. The row carries that Undo.

**Calls made by the session** (open to pushback): Tell players starts on
every time; Paste an answer stays on the desk under Answers until every show has another way.

**Left:**
1. **Pushed 2026-12-14** (migration 0478, no rehearsal, on the user's word). Still to do on production: the user's own
   Episode 12 correction through the sheet, checked against `.ui-atlas/sources/ep12-merged.json`, and the by-hand link
   tried on a phone (a brief on localhost can't be read by ChatGPT, so it was only tried with the PC's bot standing in).
2. What a link can't carry (an answer in words: an advantage's name, "anything else notable") is only our bot's; and the
   season's own added moments ride the checklist only where they're in it (to confirm on a season that has some).
3. A count set by hand (a stepper), a count the sources give differently (said on the person's level, not changed), a
   different person going home (a way out by hand), "the episode itself" moments, points on the person's level, See what moves.
4. The same sheet from a couch's results card (Something wrong?) and the hourly job: both wait on trust per couch (round 1
   steps 5 and 6).
5. A reusable browser check on a fixture of its own (the story script checks the real copy; a `zt-` fixture needs a show the
   sources cover).

## Get an episode, from the show's own page (2026-12-15)

The user: "i want the episode research to be available on the show's page ... We will probably need something for the episode
summary text too", "i might want to re-research an episode straight from the page rather than the admin settings (and this will
eventually be for all users too, so ... the results of a completely diy couch and show isnt waiting on the couch owner or game
creator)", and for a big cast: "we should do partial results ... it keeps it grandma friendly, keeps our structure mostly
untamperable, and it adds a slight reason for someone in the future to want a premium feature that does this for them" ("partial
meaning we intentionally split the results up so we can get the full episode results").

**Where:** where the gap is met, never Settings. Reveal on an episode with no results opens it and then plays the reveal; Tonight's
Waiting for results; the Episodes tab's waiting row; No recap yet, on the episode's page and in Last time; Look it up again beside
What happened. Design: docs/design-round/episode-ask-shape.md.

**What it is:** one sheet (`src/new/show/episode-ask.tsx`) over one rule (`src/lib/server/episode-ask.ts`, `/api/seasons/[id]/ask`),
round 1's steps 3 and 9 in their first form:
- **It gets whatever is lacking:** results, the write-up, or both; asked again, everything.
- **Who:** results, anyone on the couch, in the game or not, watched or not (codes). The write-up, anyone who has seen the episode.
  Over what's already there: whoever runs a game here, for now ("eventually all users"). Our bot for results: site admins and couches
  with One tap, or a show nobody plays; for a write-up, anyone.
- **The write-up rides in the link in words** (`&h=`, `&s=`: underscores for spaces, ~ for an apostrophe). 3 of 3 right on The
  Traitors Australia 3 Episode 1.
- **A big cast comes in parts** (`answer-codes.js planParts`): who went home (and the write-up) first, counting at once as early
  results; then groups, filed together when the last is in. Parts are the couch's: anyone carries on. A group that says someone else
  left than the first link did is refused. Measured 2026-12-15 with ChatGPT: 3,150 characters came back as text, not a link; 1,250
  broke one link of two with stray spaces; a group of 5 (about 800) was whole 3 times in 4, and the bad one was refused. A 22-person
  Traitors premiere is 6 links; a merged cast is one.
- **Undo** for whoever brought it; a fresh look puts back the old write-up.

**Why the write-up was missing in the first place:** asks covered only a season's newest 10 aired episodes, so a finished season of
12 never had its first two asked for. Now the episodes around where people are come first (`episode-recaps.ts recapsWanted`).

**Left:** tried on a phone against production; the desk's Ask ChatGPT yourself (results-check.ts) still makes one link whatever the
cast's size: give it planParts; looking up again for every member once trust is per couch (step 5); asking only what can apply to an
episode (decision 10), which would also shorten the parts; Tonight still shows today's waiting card with a button, not the shaped
results card (step 9).

Check: `scripts/dev-test/check-episode-ask.js` (36 checks, its own fixture; ChatGPT's address is written by the check).

## A show's own sources (decision 13): Survivor's, looked at 2026-12-14

The user's six links, each opened (a research pass; the first one's data also read here: `vote_history.json` has US51
episodes 1 to 12, and Episode 10's rows are Maggie and Carter out with every voter's vote at both councils).

| Source | What it is | Fresh enough? | Use |
|---|---|---|---|
| **survivoR** (github.com/doehm/survivoR; MIT) | 23 tables as JSON at `raw.githubusercontent.com/doehm/survivoR/master/dev/json/<table>.json`: a row a castaway a vote (`vote_history`: `vote`, `voted_out`, `nullified`, `vote_event` like Shot in the dark, `vote_order`), a row a castaway a challenge (`challenge_results`: `won_individual_immunity`, `won_tribal_reward`, `chosen_for_reward`, `sit_out`, `order_of_finish`), `advantage_movement` (`played_for`, `votes_nullified`), `journeys` (`lost_vote`), `jury_votes`, `castaways.result`; every person a `castaway_id`. All 51 seasons. | No for episode night: this season its GitHub ran 1 to 11 days behind an episode (two weeks arrived a week late). | **The answer key, and a later voice.** See below. |
| survivorstatsdb.com (the same maintainer) | The same tables as one workbook (`/data/survivoR.xlsx`). | Its newest upload was about 20 hours after Episode 12, three days before GitHub; earlier weeks not known. No terms stated. | A fresher copy of survivoR, if its maintainer is happy with it being read. Ask before leaning on an undocumented file. |
| **True Dork Times, each episode's boxscore** (`truedorktimes.com/s51/boxscores/e<N>.htm`) | One hand-written page an episode: lines for the reward, immunity, journey, idols and tribal, a vote count naming every voter, and two tables (challenge wins and places, votes for and against, tribal councils attended). First names. HTML only, no terms stated. | **Yes: every Season 51 page was published the day after it aired.** | **The page to point ChatGPT at first.** Not to scrape ourselves without the author's word. |
| TDT's Survivometer and its season totals page | Season-long totals; the totals page is stale all season. | n/a | Skip. |
| survivor-reference.com | Derived stats built on survivoR; adds no raw data. | Never ahead of survivoR. | Skip. |

**Can ChatGPT read survivorstatsdb itself?** (the user's question, tried 2026-12-14 through the PC's bot.) No, both ways:
asked to open the workbook it replied "CANNOT OPEN: the spreadsheet URL returned an access error"; asked to read the site it
replied "CANNOT READ: the Seasons page displays 0 Seasons" (the pages are filled in by script, which its reader doesn't run).
The site's own `/data/seasons.json` (1.6 MB) and `/data/castaways.json` (8 MB), refreshed with the workbook, hold each
episode and each challenge's winners but no votes. So the fresher copy is only for a program of ours to read (a fetch and a
spreadsheet parse, no AI), which is why its maintainer's word matters.

**The site's keeper said yes** (survivorstatsdb.com, to the user, 2026-12-14): "anything you can reach on the website is open
to the public and you can use as you will". So its fresher copies may be read by a program of ours: the workbook
(`/data/survivoR.xlsx`, the full tables about a day after an episode) and its two JSON files (`/data/castaways.json` has each
person's `boot_episode` and `result`, so who went home a day after; `/data/seasons.json` has each challenge's winners). That
covers its data; the cast photos it shows are the network's, so they aren't ours to take on its word.
**Also looked at:** survivorelo.com (the user's seventh link) rates players (its own strategy and challenge scores); it holds
no episode results, so it's nothing to score from.

**Built 2026-12-14 (read-only, nothing filed):**
- `src/lib/game/sources/`: the registry (`index.js`: `sourcesFor`, `pagesFor`, `feedsFor`; a source is a file and a line),
  `survivor-r.js` (survivoR's GitHub tables read into the show's checklist for an episode: who left and how, tribal, votes
  for and against with a second council's kept, immunity and reward, chosen for a reward, sit-outs, places where the data
  gives one, advantages found and played by name, journeys, exile, jury votes, and the couch-added moments it can; US, AU,
  SA, NZ and UK seasons) and `true-dork-times.js` (the boxscore page for ChatGPT to read first; nothing fetched).
  `tests/show-sources.test.js` (8) on rows cut from the real data (`tests/fixtures/sources/survivoR-us51.json`).
- `formats/answer-codes.js buildQuestion` takes a show's `pages` and names them ahead of its sites.
- `node db/show-sources.js <season id> <episode>`: fetches, reads and compares with the research the season holds. On
  Survivor 51: Episode 10, 22 of the checklist's 24 questions for all 9 people, 188 of 198 the same as held (the 10: both
  councils' votes, where held has the second, and two challenge places held lacks); Episode 12, it has every vote where the
  held answer has three people's as unknown, and a chosen-for-reward the held answer missed; Episode 13 (the finale, not
  aired): "doesn't have it yet". It can't answer two: what someone privately learned, and anything else notable.

**Left for this source:** (1) its answer filed as a voice of its own (a new `source` beside paste, bot and hand; under the
trust rule one couch's answer plus this makes it everyone's; after final results it's the second look), by the hourly job
that reads sports; (2) the fresher copies now that they're allowed: who went home from `castaways.json` a day after, and the
workbook's full tables (a small spreadsheet reader; the app has no library for one); (3) a second vote kept in the checklist
(build step 4); (4) its credit shown wherever its answer is named.

**The wikis (the user's links, 2026-12-14): the freshest of all, and readable by a program.**

| Wiki | Read by a program? | Read by ChatGPT itself? | How soon after an episode |
|---|---|---|---|
| **Survivor Wiki** (survivor.fandom.com/wiki/Survivor_51; CC BY-SA) | Yes: its own API (`/api.php?action=parse&page=…&prop=wikitext`). The season page's tables are templates: `Template:S51votetable` (12,500 characters: a column a vote, a row a voter) and `Template:S51epguide` (8,100: each episode's reward, immunity, exile, journey, who went and the count). The page itself answers a plain fetch 403. | **No**: "the website returned an access error" (tried through the PC's bot). | **Minutes.** The vote table was edited at 02:33 to 02:43 UTC on each of the last four episode nights, as the episode ended on the east coast. |
| **Wikipedia** (en.wikipedia.org/wiki/Survivor_51; CC BY-SA) | Yes: its API, open and documented. Sections: Season summary (5,300 characters), Episodes (38,500, each episode told in words), Voting history (8,200). | Yes, as far as is known (not tried this round). | **Minutes.** Episode 12's Season summary and Voting history edits are stamped 02:26 to 02:36 UTC that night. |

So a night's answer doesn't have to wait for ChatGPT's search to find something: both wikis have the vote and the challenge
winners within a quarter of an hour, under licences that allow reuse with credit, on two sites kept by different people. The
same API runs every Fandom wiki and every Wikipedia page, so the other shows' wikis the user named (The Challenge, The
Amazing Race, The Traitors) are read the same way; what differs a show is which page and which tables.
What a wiki table is NOT is easy for code to read (spans, templates, footnotes): the app's own wiki reader was dropped for
that in October (only who went home held up). Hence the trial below: we fetch the tables, ChatGPT reads them.

**The trial: the wiki's tables handed to ChatGPT inside the question** (`diy-phone-test.js --real --layout=explicit
--material=<file>`; Survivor 51 Episode 10, the Survivor Wiki's episode guide and voting history, 18,400 characters; five
asks with and five without, taken turn about, all ChatGPT's, **scored against survivoR's own answers** for the first time):

| The question | Right, of 162 | The same in every run | Seconds | Wrong, by question |
|---|---|---|---|---|
| As it is (every answer explicit, the two tribe questions dropped) | **158 to 162** | 148 | 29 to 36 | challenge place 9, then one each: an immunity win, a vote, a vote count |
| With the wiki's tables in it | 153 to 159 | 146 | 30 to 114 | challenge place 17, vote count 3, chosen for a reward 2, an immunity win, a vote |

- **Against a real answer key the plain question is 97.5 to 100% right.** It looked worse all along because it was being
  scored against our own held research, which is the less complete of the two (one council's votes, no places).
- **Nearly every miss is one question, the challenge place** ("their best place in this episode's individual challenges",
  in an episode with two challenges, where the data itself ties everyone it has no order for). Take it out and the plain
  question missed 3 answers in 765. It's the first to reword or drop (decision 10).
- **The tables didn't help on an episode three weeks old,** and cost up to three times the wait: ChatGPT finds all of it by
  searching, and told to read the tables first it searched less and missed what they don't hold (who was chosen for a reward).
  Where they should matter is the first hour after an episode, when the wikis have the vote and nothing else does. **To try
  on the finale (Wed 2026-12-16, ends about 02:30 UTC on the 17th): the same pair of asks at +20 minutes.**
- So for Survivor the wikis' place is as feeds read by a program (who went home and the vote, minutes after, from two
  sites), as redundancy when ChatGPT's search comes up empty, and as the question's material only when it's too soon for
  recaps.

**Built 2026-12-14, later the same day: both wikis read by a program, and the sources put side by side.** The process is
written up for the next show: [SHOW-SOURCES.md](SHOW-SOURCES.md).
- `sources/html-table.js` (a wiki's table as a grid, spans spread out) and `sources/wiki-survivor.js` (Wikipedia's and the
  Survivor Wiki's season pages through their APIs: who left and how, tribal, every vote with a second council's kept,
  individual immunity and reward, who was chosen to come along). Scored against survivoR: Survivor 51's twelve episodes, 3
  differences each in about 1,300 answers and who left right every time; seasons 49, 47 and 45, 98 to 99.6% the same;
  season 50, 95%.
- `sources/agree.js`: what's agreed by two or more, what one alone says, what conflicts; the merged answer and the list of
  conflicts to ask about (decision 14, as a function).
- `db/show-sources.js` reads all three for an episode, live, and compares the merged answer with the held research.
  **Episode 12, as production holds it against three sources that agree with each other:** the held answer has no votes for
  five of the six people (so nobody's "voted with the majority" was scored), and has Eric chosen for the reward where all
  three say Mike. Episode 13 (the finale): all three say "not yet".
- `tests/show-sources.test.js`: 15.

**The call for the finale (Wed 2026-12-16), the session's, on the user's "best decision judgement":**
1. **Nothing new decides the three real games' scores that night.** The readers are right about 99% of the time on a
   season's ordinary episodes and least proven on a finale (fire-making, three people leaving, a winner, jury votes); filing
   them as voices needs a rule that isn't built (a source's answer alone never goes into a game) and a database change, on
   the one night a mistake can't be rehearsed. The bot that has carried the season stays the way results arrive.
2. **The sources are the net under it, from that night:** `node db/show-sources.js <season> 13 --json` gives who left, the
   winner's row, every vote and the challenge winners as the research JSON, from two wikis within about a quarter of an
   hour, to paste on the desk if the bot has nothing or to check what it filed. Episode 12's two differences above are the
   same kind of check, waiting on the user (it moves points in the three games).
3. **Counting sources as voices is the first thing built after the finale**, with the rule in 1, rehearsed on a copy of
   production, in time for the next season any of the couch's shows starts.
4. **Worth pushing before Wednesday, by itself:** the one line ChatGPT gets (ea7e1903). It changes no result.

**What it costs to run:** nothing. The hourly job is GitHub's (free for this repository) and is already there for sports;
three small fetches for a season that's airing, in the days after an episode, until each source has it. survivoR's files
are 20 MB together, so they're fetched only when its newest commit is newer than what was read last. No key, no sign-in.

**What this is worth, in order:**
1. **survivoR is the answer key the measuring bank needs, today.** 51 seasons of results a person keeps, per person and per
   vote, under a licence that allows it. Any wording, layout or code scheme can be scored against it on dozens of episodes
   without anyone confirming results by hand. (It settled this round's open question already: on Episode 10 it lists both
   councils' votes, so ChatGPT's two votes a person were right and our stored answer holds only the second.) Old episodes are
   easier for ChatGPT than the night after, so the newest season's episodes stay the realistic test.
2. **survivoR as a voice of its own for Survivor,** read by a plain scheduled fetch (no browser, no sign-in: the hourly job
   that reads sports is the model), mapped onto the checklist and filed like any answer. Days late, so it isn't the night's
   answer: it's what confirms or corrects a couch's answer afterwards, and with the trust rule one couch's answer plus
   survivoR makes it everyone's. It also fills a past season whole, with no ChatGPT at all (playing an old season as if
   it's airing). The mapping needs care in three places: no "at tribal" flag (a vote row that episode), challenge places
   that tie most losers at 2, and names that differ between its own tables ("An Nguyen", "Thien An Nguyen": match on
   `castaway_id` to the cast once).
3. **The boxscore page as the first place ChatGPT looks,** as an address the show keeps with a blank for the season and
   the episode (beside `shows.research_domains`), so it's data, not Survivor's code. It carries exactly what wobbled:
   challenge places, who was at tribal, every vote. To measure on the bank before believing.
4. **Other shows:** nothing like survivoR turned up for The Traitors (US), The Challenge, Big Brother, The Amazing Race or
   Dancing with the Stars (a few one-off repositories, none kept up). ChatGPT stays the way for every show; a source like
   this is a bonus where one exists.

**Risks:** each is one person's work; survivoR's lag is uneven; TDT states no terms and has its own conventions (the jury
count differs from survivoR's by one).

## The rounds after this one

2. **The one sheet everywhere:** write-ups, a new show's four trips (and whether codes or one trip can replace them),
   Describe, and tidying a person's own moment before it's asked (decision 12).
3. **The owner away:** who can do what, and a couch handed on.
4. **What only the desk can do:** a cast change mid-season, a wrong air date, a rulebook fix, by the couch.
5. **The clock without the bot's VM:** TV listings and keep-up shows moved off the bot's timer.

## Next

1. The build's step 1 (an ask kept on the server) and step 2 (the way back).
2. The user's look at round 1's story (https://claude.ai/artifact/TKUMU7xVC7DBBX44kRduBy) whenever they like: nothing in the
   build above changes its screens.
