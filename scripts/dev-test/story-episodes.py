"""Dev-only: the Episodes round's second story (docs/design-round/episodes-round2.md), for story-build.py. The frames are
episodes-lab-shots.js's and the clips episodes-lab-film.js's, under .ui-atlas/episodes2/ (ignored: real show pictures); this file is only
the words and the order. (Round 1's is in git: 0ada2afe.)

Run: python scripts/dev-test/story-episodes.py && python scripts/dev-test/story-build.py .ui-atlas/stories/episodes2/spec.json
"""
import json
import os

S = ".ui-atlas/episodes2/shots/"
C = S + "complete/"
F = ".ui-atlas/episodes2/film/"


def cell(label, src, note=None):
    return {"label": label, "src": src, "note": note}


def clip(label, name, frame, note=None):
    return {"label": label, "video": F + name + ".webm", "src": f"{F}frames/{name}-{frame}.png", "note": note}


def row(caption, *cells, title=None):
    return {"kind": "side", "title": title, "caption": caption, "cells": list(cells)}


spec = {
    "title": "Episodes, Round Two",
    "description": "One recommended Episodes tab, the three designs it came from, and the season by episode inside Castaways.",
    "name": "episodes2-story",
    "root": ".ui-atlas/stories/episodes2",
    "intro": """
<h1>Episodes, round two</h1>
<div class="read">
<p><b>Episodes now does one thing: what happened.</b> No grid, no second view. I drew three designs that look nothing alike, then put their
best parts into one. That one is first below, and it's my recommendation.</p>
<p><b>The season grid moved into Castaways, under Stats.</b> My recommendation there is the grid, with one person's whole season behind their name.</p>
<p><b>Two choices are yours,</b> at the end: which Episodes, and which season view.</p>
<p style="color:var(--muted)">This is Survivor 51's real season on a test couch. You're Alex. The points are the app's own scoring. Sending a fix and
the check's answer are mocked, and the check takes about four seconds here.</p>
</div>""",
    "sections": [
        {
            "id": "pick", "title": "My recommendation", "short": "Recommended",
            "lede": """<p>Who left comes first and largest. Who won sits right under it. Then your team, then everyone, each with their whole night on their
face. Every line on a card carries its points, so the lines always add up to the number.</p>""",
            "rows": [
                row("Play the clip: the episode arriving, down the page, then Episode 6 and the finale from the row of episodes at the top.",
                    clip("In motion", "tour", "013", "Pictures slide in from their edge, who left drains to grey"),
                    cell("Episode 8", C + "remix-ep8.png", "Who left, who won and your team, before any scroll"),
                    cell("The whole page", C + "remix-ep8-whole.png", "Your team, everyone else, how they voted, then Add"),
                    cell("Tribes", C + "remix-ep6.png", "A tribe is always its name in its colour. The reward nobody recorded leaves a gap to fill"),
                    cell("The finale", C + "remix-ep13.png", "The winner takes the page")),
            ],
        },
        {
            "id": "fix", "title": "The Episode 8 fix, start to finish", "short": "The fix",
            "lede": """<p>Kristin and Cristian are both down for playing an idol. Each only played a Shot in the Dark. On the cards the two lines sit
together, so the mistake is easy to spot.</p>""",
            "rows": [
                row("The number that was wrong is the number that moves: the false line lifts off, Kristin rolls from −1.5 to −2.5, then the bar turns to Fixed.",
                    clip("The whole fix", "fix", "153", "16 seconds, nothing typed"),
                    clip("A fix that moves places", "swap", "113", "Jelly's reward goes to Devin. Your total rolls from +6.5 to +8")),
                row("The same fix, one screen at a time.",
                    cell("1. Spot it", C + "p1-find.png", "Kristin: a Shot in the Dark and an idol"),
                    cell("2. Tap her", C + "p2-night.png", "Her night, a line each"),
                    cell("3. Tap the idol", C + "p3-moment.png", "Who says so, what it was worth, what's wrong"),
                    cell("4. What was it?", C + "p4-what.png", "Her other moments come first"),
                    cell("5. Before you send", C + "p5-outcome.png", "Her new number, and Cristian offered once"),
                    cell("6. Both", C + "p6-both.png", "Sam loses 1. No places change"),
                    cell("7. Being checked", C + "p7-checking.png", "What it's reading, and Take it back"),
                    cell("8. Fixed", C + "p8-fixed.png", "Who sent it stays the same all the way through")),
                row("The check caught something I'd left alone: Cristian is <b>also</b> down for \"Played an idol or advantage that cancelled votes\", worth 2. If he never played an idol, that can't be right either. The fix now offers it too, and leaves it to you.",
                    cell("Offered, never taken", C + "p6-both.png", "\"Take this off Cristian too?\""),
                    cell("If you add it", C + "f-linked.png", "He goes to 4.5, and Sam loses 3")),
            ],
        },
        {
            "id": "fixes", "title": "The other fixes", "short": "Other fixes",
            "lede": "<p>Fix is always in sight at the top. It asks you to tap what's wrong, or to say what's missing.</p>",
            "rows": [
                row("Every fix shows what it would do before you send it.",
                    cell("Fix", C + "f-mode.png", "Tap what's wrong, or add what's missing"),
                    cell("Someone else too", C + "f-another-out.png", "Dina won it as well: one fix for the whole tribe"),
                    cell("Wrong person", C + "f-person.png", "You'd go 2nd to 1st in two games"),
                    cell("It didn't happen", C + "f-remove.png", "One tap less: nothing more to pick"),
                    cell("Add what's missing", C + "f-add.png", "Typed, and it asks which one you meant"),
                    cell("Not sure", C + "f-ask.png", "Have it checked again, or ask someone"),
                    cell("Riley says no", C + "f-answer.png", "Their answer, then Fix it"),
                    cell("No change", C + "f-kept.png", "The pages say it really was Jelly")),
            ],
        },
        {
            "id": "season", "title": "Castaways: the season by episode", "short": "The season",
            "lede": """<p>Stats gets a second way to count, beside Totals: <b>By episode</b>. Same tab, same buttons for who and when. All 13 episodes fit on one
screen. Greener is more. A white top means you had them in. A red foot is the episode they left in.</p>""",
            "rows": [
                row("My recommendation: the grid to compare people, and a tap on any name for that person's season against everyone's.",
                    clip("In motion", "grid", "003", "Points, Immunity, Idols, sorted by Episode 8, then a name"),
                    cell("Points", C + "b-points.png", "Every number, the whole season"),
                    cell("Tap Kilby", C + "b-kilby.png", "12th of 21, best night Episode 7, out in 8"),
                    cell("Idols", C + "g-idols.png", "Outlined is got one, full is played one, half and half is both"),
                    cell("Immunity", C + "g-immunity.png", "Full is won alone, outlined is won together"),
                    cell("The last five", C + "g-last5.png", "A shorter span makes the squares bigger")),
                row("The two tabs open each other. Kilby in Episode 8 opens his season. A square or a bar opens that night, where a moment can be fixed.",
                    clip("Both ways", "doors", "053", "Episode 8, his season, his Episode 7, that whole episode"),
                    cell("A square", C + "b-square.png", "Kilby, Episode 8: fix it, open the episode, or his season")),
                row("The other way to draw it: <b>lines</b>. One season lit over everyone's in grey, and a small chart for each person under it. It answers \"how did Kilby do?\" in one look. It's slower for comparing people, and for Immunity and Idols the lines sit on top of each other.",
                    clip("Lines", "lines", "043", "Tap anyone to light their season"),
                    cell("Sharonda, the winner", C + "l-points.png"),
                    cell("Kilby", C + "l-kilby.png"),
                    cell("Immunity", C + "l-immunity.png", "Where lines are weakest")),
            ],
        },
        {
            "id": "three", "title": "The three it came from", "short": "The three designs",
            "lede": """<p>All three have every fix. The recommended one takes the big picture from the rundown, the winners' bars and the faces from the scorecard, and
the plain question from the reel.</p>""",
            "rows": [
                row("The show's parts as chapters, in the order the show runs them, ending on who left. The most beautiful to scroll. It's long, and the small moments are a list again.",
                    cell("Episode 8", C + "rundown-ep8.png"), cell("The whole page", C + "rundown-ep8-whole.png"), cell("Tribes", C + "rundown-ep6.png"), cell("After the fix", C + "r-fixed.png"), title="The rundown"),
                row("The result like a broadcast: who left and who won as bars, then everyone at once. The fastest to read, and the test reader's favourite. Less of a picture.",
                    clip("In motion", "score", "013"), cell("Episode 8", C + "scorecard-ep8.png"), cell("The whole page", C + "scorecard-ep8-whole.png"), cell("After the fix", C + "s-fixed.png"), title="The scorecard"),
                row("One moment a screen, swiped, with \"Not right?\" on each. The best for reliving it. Checking a whole episode takes 12 swipes.",
                    clip("In motion", "reel", "023"), cell("Episode 8", C + "reel-ep8.png"), cell("The idol", C + "h-card.png", "All three who are down for it"), cell("A tribe's win", C + "reel-ep6.png"), title="The highlight reel"),
            ],
        },
        {
            "id": "others", "title": "Other shows, and someone who only watches", "short": "Other shows",
            "rows": [
                row("The same page, from each show's own rules and words.",
                    cell("The Traitors 5", S + "traitors/remix.png", "A murder and a banishment, each in the show's word"),
                    cell("Below Deck 13", S + "below-deck/remix.png", "Nobody leaves, so the night's biggest moment leads"),
                    cell("Casey only watches", S + "complete-casey/remix.png", "No points, and Fix is still there"),
                    cell("Casey, the season", S + "complete-casey/grid.png", "Starts on Immunity"),
                    cell("A short phone", S + "complete-667/remix-ep8.png", "390 by 667")),
            ],
        },
        {
            "id": "before", "title": "Today", "short": "Today",
            "rows": [
                row("What's live now.",
                    cell("Episodes", ".ui-atlas/episodes/today-list.png"),
                    cell("Episode 8", ".ui-atlas/episodes/today-ep8.png", "\"Something wrong?\" is a line under who left"),
                    cell("Castaways", ".ui-atlas/episodes/today-faces.png"),
                    cell("Castaways, Stats", ".ui-atlas/episodes/today-stats.png", "One total at a time")),
            ],
        },
        {
            "id": "check", "title": "What the check found", "short": "The check",
            "html": """<div class="read">
<p>Three fresh reviewers saw only the screens, once: a design critique (25 of 40), a first-look check (68 of 100) and a cold reader playing someone who isn't
technical. The scores are from <b>before</b> the fixes below. I made one batch, looked once more, and stopped.</p>
<ul class="tight">
<li><b>Numbers didn't match their lines.</b> Jelly's lines made 3.5 under a 5. Now every line that scored is on the card with its points.</li>
<li><b>Nothing said you could fix anything.</b> Now Fix is on every episode, and a person's night says "Not right? Tap it".</li>
<li><b>Before sending was a riddle.</b> It was titled with the wrong fact. Now it asks "Take this off Kristin?"</li>
<li><b>Nobody knew who was checking.</b> The bar now names the pages it's reading.</li>
<li><b>Your team was below the first screen.</b> The winners' two big pictures became the scorecard's bars.</li>
<li><b>Dina's red beside the red "Voted out".</b> A tribe is a smaller bar with its name on it now.</li>
<li><b>"Out" sat one episode late in the grid.</b> It's a red foot under the right one.</li>
</ul>
<p><b>Kilby's season, for the cold reader:</b> "Castaways" made sense as the place to look, but they'd have found "By episode" only by luck. The way from his face in
Episode 8 was the surer one, so that door now opens his season itself.</p>
<p><b>What's still open</b></p>
<ul class="tight">
<li>With 13 episodes the grid's squares are 20 px wide and its numbers small. A miss lands on a neighbour, and arrows step you over. Longer seasons scroll sideways.</li>
<li>On Stats, the buttons above the grid take half the first screen. They're today's own buttons, so I left them.</li>
<li>One person with a very busy night (Cristian, seven lines) makes a tall card.</li>
<li>Points on Castaways are your Lineup League's, and it says so. You'd said a game's points belong inside the game. I kept them because the grid is weakest without them. Say so if you'd rather not.</li>
<li>Two fixes at once, no signal, and the maker's overrule aren't drawn.</li>
</ul></div>""",
        },
        {
            "id": "choose", "title": "Your two choices", "short": "Your choices",
            "html": """<div class="callout"><h3>1. Which Episodes design?</h3>
<p><b>I'd pick the recommended one.</b> Or the rundown, the scorecard or the reel as they are, or tell me which part to swap.</p></div>
<div class="callout"><h3>2. Which season view?</h3>
<p><b>I'd pick the grid, with one person's season behind their name.</b> Or the lines instead, or the grid alone.</p></div>""",
        },
    ],
}

os.makedirs(spec["root"], exist_ok=True)
with open(spec["root"] + "/spec.json", "w", encoding="utf-8") as f:
    json.dump(spec, f, ensure_ascii=False)
print(spec["root"] + "/spec.json")
