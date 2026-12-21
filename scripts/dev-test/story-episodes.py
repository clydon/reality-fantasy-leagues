"""Dev-only: the Episodes round's story spec (docs/design-round/episodes-*.md), for story-build.py. The frames are episodes-lab-shots.js's,
under .ui-atlas/episodes/shots/ (ignored: real show pictures); this file is only the words and the order.

Run: python scripts/dev-test/story-episodes.py && python scripts/dev-test/story-build.py .ui-atlas/stories/episodes/spec.json
"""
import json
import os

S = ".ui-atlas/episodes/shots/"
C = S + "complete/"


def side(caption, *cells, title=None):
    return {"kind": "side", "title": title, "caption": caption, "cells": [{"label": a, "src": b, "note": n} for a, b, n in cells]}


def film(caption, *cells, title=None):
    return {"kind": "film", "title": title, "caption": caption, "cells": [{"label": a, "src": b, "note": n} for a, b, n in cells]}


spec = {
    "title": "The Episodes Record",
    "description": "Three directions for a show's Episodes tab, where anyone can check a season and fix what's wrong.",
    "name": "episodes-story",
    "root": ".ui-atlas/stories/episodes",
    "intro": """
<h1>The Episodes tab</h1>
<div class="read">
<p><b>My recommendation: B, with C as its second view.</b> B lists what happened, a row a moment, in the show's own parts. C is the whole
season in one grid. A tap on anything opens it, says who reported it, and lets you put it right.</p>
<p>Every fix shows who it moves <b>before</b> you send it. Not being sure is a real answer too: have it checked again, or ask someone by name.</p>
<p><b>Two choices are yours</b>, at the end: which direction, and how long a fix may take.</p>
<p style="color:var(--muted)">All of this is Survivor 51's real season, with its real results, pages and photos, on a test couch (Alex, Riley, Jordan, Sam, Casey). You're
Alex unless a caption says otherwise. The points are worked out by the app's own scoring. Sending a fix, the check's answer and a second
opinion are mocked: nothing sends them yet.</p>
</div>""",
    "sections": [
        {
            "id": "lead", "title": "The real mistake, start to finish", "short": "The real mistake",
            "lede": """<p>In Episode 8, Kristin <b>and</b> Cristian are both down for "Played an idol or advantage". Each only played a Shot in the Dark. Inside
Survivor, Pop Heist and Yahoo agree. Jelly's idol is right. This is the correction you asked for, made on the new screen.</p>""",
            "rows": [
                side("Alex, Episode 8, direction B. Four taps and a button from finding it to sending it. Nothing typed.",
                     ("Find it", C + "p1-find.png", "One row, three people"),
                     ("Open it", C + "p2-open.png", "Who reported it, what it was worth, and what could be wrong"),
                     ("Which one?", C + "p3-which.png", "Kristin"),
                     ("What was it?", C + "p4-what.png", "Kristin's other moments that night come first, so the right answer is second in the list")),
                side("The part no other app has. The app sees Cristian has the same two moments that night, and offers it once. It never adds anyone by itself. The season is over and nobody's place moves, so it says so.",
                     ("Cristian too?", C + "p5-outcome.png", "The idol goes, the Shot in the Dark stays"),
                     ("One tap", C + "p6-both.png", "Sam loses 1 in Best Ball Bash. No places change"),
                     ("Being checked", C + "p7-checking.png", "On the row, for everyone who has seen the episode"),
                     ("Fixed", C + "p8-fixed.png", "Only Jelly is left on it"),
                     ("Why", C + "p9-fixed-open.png", "Who agreed, and what moved")),
                side("The same mistake in the other two. Both put the idol and the Shot in the Dark one above the other, so it's easier to <i>spot</i> there than in B. In B it's easier to fix for both people at once.",
                     ("A", C + "pa-person.png", "Kristin's night, opened"),
                     ("C", C + "pc-cell.png", "Kristin's Episode 8, from the grid"),
                     ("C, idols only", C + "pc-idols.png", "Every idol of the season. Episode 8 has three")),
            ],
        },
        {
            "id": "today", "title": "Today",
            "lede": """<p>The tab repeats Tonight's story. One tribe's win is eleven buttons. Fixing a result starts at the foot of a long page and takes six steps, ending in a note you
type. "Wrong person" never asks who the right person was, and nothing says what a fix would change.</p>""",
            "rows": [side("Alex, Episode 6, today's Episodes tab.",
                          ("The list", C + "today-list.png", None), ("Episode 6", C + "today-ep6-whole.png", None),
                          ("Something wrong?", C + "today-wrong.png", None), ("Which result?", C + "today-wrong-what.png", None),
                          ("Why?", C + "today-wrong-why.png", None))],
        },
        {
            "id": "directions", "title": "The three directions",
            "lede": """<p>All three share Tonight's episode boxes at the top, the opened moment and the fixes. They differ in what a row is.</p>""",
            "rows": [
                side("Alex, first views, Episode 6 and the season.",
                     ("A · Who did what", C + "a-ep6.png", "A row is a person, your team first"),
                     ("B · What happened", C + "b-ep6.png", "A row is a moment, in the show's own parts"),
                     ("C · The season", C + "c-season.png", "People down, episodes across. A white line: in your lineup")),
                side("""<b>B in full.</b> In B the bright numbers are what you got, and they add up to your total at the top. The muted ones are what it was worth to someone else.""",
                     ("Episode 6", C + "b-ep6-whole.png", "Two tribes, one row"),
                     ("Episode 3", C + "b-ep3-whole.png", "A quit, a vote and a mutiny"),
                     ("The finale", C + "b-ep13-whole.png", "The winner leads")),
            ],
            "html": """<div class="tablewrap" style="margin-top:22px"><table>
<tr><th></th><th>A, by person</th><th>B, by moment</th><th>C, the season</th></tr>
<tr><td class="k">What happened?</td><td>You piece it together</td><td><b>Answered in the first view</b></td><td>Can't say it</td></tr>
<tr><td class="k">What did one person do?</td><td><b>Best</b></td><td>Spread over the page</td><td><b>Best, across weeks</b></td></tr>
<tr><td class="k">Something's missing</td><td>Nothing shows it</td><td><b>The gap is on the page, with Add</b></td><td>Nothing shows it</td></tr>
<tr><td class="k">A tribe's win is wrong</td><td>Said eleven times</td><td><b>One row, one fix</b></td><td>Eleven cells</td></tr>
<tr><td class="k">Grandma</td><td>Fine for "how did mine do?"</td><td><b>Fastest for "what happened?"</b></td><td>A wall of numbers</td></tr>
<tr><td class="k">The data lover</td><td>One night at a time</td><td>Every moment and its pages</td><td><b>The one they'll live in</b></td></tr>
</table></div>""",
        },
        {
            "id": "cases", "title": "The other cases",
            "rows": [
                side("<b>A win that was missing.</b> Alex, Episode 6. The bot's first look, an hour after it aired, had only Toka. Dina won too. (Your note said Savu, but Savu lost that night and voted Ori out.) Your total goes from +3.5 to +4.5.",
                     ("As it was", C + "1-missing.png", None), ("Another tribe too", C + "1-who.png", "A whole tribe is one tap"),
                     ("The outcome", C + "1-outcome.png", "Everyone it moves, you first"), ("Being checked", C + "1-checking.png", None),
                     ("Fixed", C + "1-fixed.png", None), title="Missing"),
                side("The same gap in A and C. Neither shows that anything's missing: you'd have to know.",
                     ("A", C + "a1-missing.png", "Sharonda, no win"), ("C", C + "c1-missing.png", "Dina's five cells are empty in column 6")),
                side("<b>Two winners of one thing.</b> Alex. The finale had two immunity challenges, and both stand. Typing a second winner asks which you mean.",
                     ("B, the finale", C + "b13.png", None), ("Typed, Episode 12", C + "2-add-second-chosen.png", "As well as Mike, or instead of Mike"),
                     ("A, the finale", C + "a2-finale.png", None), ("C, Eric's finale", C + "c2-finale.png", None), title="Two winners"),
                side("<b>A moment worth nothing.</b> Alex, Episode 3. Carter's mutiny is on the page, with a plain 0.",
                     ("B", C + "b3-mutiny.png", None), ("Opened", C + "3-mutiny-open.png", "0 in every game"), ("A", C + "a3-mutiny.png", None), title="A mutiny"),
                side("<b>Just \"idol\".</b> Alex, Episode 6, Add a moment. It asks which, then who, then shows the outcome.",
                     ("Which was it?", C + "4-idol.png", "Or something else"), ("Who?", C + "4-idol-who.png", None), ("The outcome", C + "4-idol-ready.png", None), title="Idol, and nothing more"),
                side("<b>A fix that's turned down.</b> Alex, Episode 12. You say Devin won the reward. The one page that covers it says Jelly. It stays, and says why.",
                     ("Who was it?", C + "5-person.png", None), ("The outcome", C + "5-person-outcome.png", "Riley loses, you gain"),
                     ("Kept", C + "5-kept.png", None), ("Why", C + "5-kept-open.png", None), ("A", C + "a5-kept.png", None), title="Kept"),
                side("<b>A second opinion.</b> Alex, Episode 8, unsure about Kristin. Riley's answer sits beside the result. It changes nothing until someone sends it as a fix.",
                     ("Ask", C + "6-ask.png", "Two ways"), ("On the row", C + "6-row.png", "Kristin? Riley says no"), ("The answer", C + "6-answers.png", "Fix it carries on from there"),
                     ("A", C + "a6-opinion.png", None), title="Not sure"),
            ],
            "html": """<div class="callout"><h3>What a second opinion can change</h3>
<ul class="tight"><li><b>Check it again:</b> the bot reads its pages again about that one moment. It can change the result. Before noon the next day its new answer counts at once. After that, a second look has to agree.</li>
<li><b>Ask Riley:</b> only Riley's answer, beside the result. Someone who hasn't seen the episode can't be asked.</li>
<li>Nobody votes, and whoever runs a game can still change it in that game only.</li></ul></div>""",
        },
        {
            "id": "others", "title": "Other shows, other people", "short": "Other shows",
            "rows": [
                side("Direction B. The parts and the words come from each show's own rulebook.",
                     ("The Traitors 5, Ep 10", S + "traitors/b-whole.png", "Alex, only watching. A murder and a banishment"),
                     ("Below Deck 13, Ep 5", S + "below-deck/b-whole.png", "Alex, only watching. Nobody left, so no such part"),
                     ("Sam, two behind", S + "after-sam/b.png", "Episodes 7 and 8 stay blank"),
                     ("Casey, only watching", S + "after-casey/b.png", "The same record and the same fixes, no points")),
                side("A short phone (390 by 667), and a slow connection: the page holds its shape and nothing in it changes its mind.",
                     ("Short phone", S + "complete-667/b-ep6.png", None), ("Short, the fix", S + "complete-667/p6-both.png", "The button's still in view"),
                     ("1 second", C + "slow-1.png", None), ("10 seconds", C + "slow-10.png", None), ("Loaded", C + "slow-loaded.png", None)),
            ],
        },
        {
            "id": "name", "title": "The tab's name and place", "short": "The name",
            "lede": """<p><b>Keep "Episodes", and keep it second.</b> A fresh reader, shown only the tab bar, was asked where they'd go:</p>""",
            "html": """<div class="tablewrap"><table>
<tr><th>To</th><th>First tap</th><th>How sure</th><th>Then</th></tr>
<tr><td>See who won immunity in Episode 6</td><td><b>Episodes</b></td><td>Sure</td><td>Castaways</td></tr>
<tr><td>Say a result is wrong</td><td><b>Chat</b></td><td>Guessing</td><td>Episodes, to find it and look for a button beside it</td></tr>
<tr><td>See how Kilby did all season</td><td><b>Castaways</b></td><td>Sure</td><td>Episodes</td></tr>
</table></div>
<p class="read" style="margin-top:14px">Two things to change. The calendar picture says "air dates", so it should be a list. And people will complain in Chat first, so a line there like "Kristin never played an idol" could offer
"Fix it in Episode 8". That's an idea for later, not drawn here. Tonight's boxes should open this same page. The reader also stumbled on "Tonight" on a night with no episode.</p>
<p class="read" style="color:var(--muted)">One simulated reader, not a real person.</p>""",
        },
        {
            "id": "homes", "title": "Where today's jobs go", "short": "Today's jobs",
            "html": """<div class="tablewrap"><table>
<tr><th>On Episodes today</th><th>Goes to</th></tr>
<tr><td>The list of episodes, who left, who's up to where</td><td>The boxes at the top, and the season grid</td></tr>
<tr><td>Results to reveal, results to get</td><td>The same page, in place of the record: "Episode 7 is out. Seen it?"</td></tr>
<tr><td>The write-up, your GIF, Discuss</td><td>Tonight</td></tr>
<tr><td>Your games, best scorers</td><td>Your total at the top opens Games on that episode. The grid ranks everyone</td></tr>
<tr><td>Calls, Prediction Sheet, bingo, waivers</td><td>The foot of the episode, unchanged. Not drawn in the lab</td></tr>
<tr><td>Corrections, house rulings, "a twist the rulebook doesn't have"</td><td>On the moment itself, and "Changes to this episode" at the foot</td></tr>
<tr><td>Something wrong? · Fix who went home</td><td>Every moment</td></tr>
<tr><td>Replay the reveal, Look it up again</td><td>The foot</td></tr>
</table></div>""",
        },
        {
            "id": "check", "title": "What the check found", "short": "The check",
            "lede": """<p>One critique (26 of 40), one perception check (69 of 100) and one cold read, each by a fresh reviewer on the frames. All three picked B, with C behind it. The scores are from before the fixes below, and
weren't taken again.</p>""",
            "html": """<ul class="tight read">
<li><b>The numbers didn't add up.</b> Your total didn't move when Dina's win went in, and a row's +1 didn't say whose. Now the total moves, and what you got is bright.</li>
<li><b>Leaving was buried.</b> Rob's quit sat under the vote counts. Now everyone who left is at the top, grey, with a red Out.</li>
<li><b>The lower half was a long list.</b> The same moment is now one row for everyone in it, and small things fold into a quiet line.</li>
<li><b>Points came as a jumble of names.</b> Now a small table, a column a person, you first.</li>
<li><b>Words that said something else:</b> "Taken out", "Not Devin", "Wrong moment", "Overrule it" and "2nd" are gone.</li>
<li><b>"idol" offered three kinds.</b> Now all of them, and "Something else".</li>
</ul>
<h3>Left open</h3>
<ul class="tight read">
<li>Dina's red edge under a photo is close to the red for leaving. Tribe colours are used across the app, so it's not changed here.</li>
<li>"Played an idol or advantage" and "...that cancelled votes" are two results for one play. They should be one row, which needs the rulebook to say they belong together.</li>
<li>"Zero votes at Tribal Council" is the rulebook's phrase. "Got no votes" would read better everywhere.</li>
<li>In C, a fix being checked shows on the moment but not in its cell.</li>
<li>A way to fix who went home isn't priced: it moves every game, and the lab only prices points games.</li>
<li>The top still takes a lot of a short phone before the first row.</li>
<li>The phone keyboard over Add hasn't been tried on a real phone.</li>
</ul>""",
        },
        {
            "id": "yours", "title": "Your choices",
            "html": """<div class="callout"><h3>1. Which direction?</h3><p><b>B with C as its second view</b> is what I'd build. A's one strong idea, your own people first, already has a home on the Games tab.</p></div>
<div class="callout"><h3>2. How long can a fix take?</h3><p>The bot can look within minutes of you sending one, or wait for its next look, about an hour. <b>I'd look at once:</b> a fix that answers while you're still on the sofa is the one people will use again. It costs one more look per fix.</p></div>
<p class="read" style="margin-top:16px">Once you've picked, the Episode 8 correction is the build's test, first on a copy and then for real.</p>""",
        },
    ],
}
os.makedirs(spec["root"], exist_ok=True)
with open(os.path.join(spec["root"], "spec.json"), "w", encoding="utf8") as f:
    json.dump(spec, f, ensure_ascii=False, indent=1)
print("spec written")
