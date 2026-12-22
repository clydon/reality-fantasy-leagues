"""Dev-only: the story of every stat as built (docs/PLAN-every-stat.md part 5), for story-build.py: the real screens beside the approved ones,
the doors in, what the check changed. The real frames are episodes-lab-shots.js's (--set=real, real-other and doors,
--out=.ui-atlas/every-stat/real), the approved ones the design round's (.ui-atlas/every-stat/shots), the clips episodes-lab-film.js's
(--only=realvotes,realtable,realdoors --out=.ui-atlas/every-stat/film) and the stretched ones every-stat-stress.js's: ignored, since they show
real show pictures. This file is only the words and the order.

Run: python scripts/dev-test/story-every-stat-build.py && python scripts/dev-test/story-build.py .ui-atlas/stories/every-stat-built/spec.json
"""
import json
import os

ROOT = ".ui-atlas/every-stat/"
A = ROOT + "shots/complete/"
R = ROOT + "real/complete/"
F = ROOT + "film/"


def cell(label, src, note=None):
    return {"label": label, "src": src, "note": note}


def clip(label, name, frame, note=None):
    return {"label": label, "video": F + name + ".webm", "src": f"{F}frames/{name}-{frame}.png", "note": note}


def row(caption, *cells):
    return {"kind": "side", "caption": caption, "cells": list(cells)}


def pair(caption, name, note=None):
    return row(caption, cell("You approved", A + name + ".png"), cell("Built", R + name + ".png", note))


spec = {
    "title": "Every Stat, Built",
    "description": "Castaways' Stats on the real screens, beside the ones you approved, with the ways in from Tonight, the hub and a castaway.",
    "name": "every-stat-built",
    "root": ".ui-atlas/stories/every-stat-built",
    "intro": """
<h1>Every stat, built</h1>
<div class="read">
<p><b>It's built as you approved it, and it works.</b> These are the real screens, not mocks. They ship in the next release with Tonight and Episodes. Nothing is live yet.</p>
<p><b>The new part is the ways in.</b> Tap a stat anywhere in the app and you land on that stat. Tap a person and you land on them. Back says where you came from and
takes you there.</p>
<p><b>Nothing needs a decision from you.</b> What's still rough is listed at the end.</p>
<p style="color:var(--muted)">Survivor 51's real season on a test couch. You're Alex. The season's votes are missing for Episodes 12 and 13, and the screens say so.</p>
</div>""",
    "sections": [
        {
            "id": "doors", "title": "The ways in", "short": "Ways in",
            "lede": "<p>These used to open one long flat list. A number you tap now is the same number on the page you land on.</p>",
            "rows": [
                row("From Tonight. Play the clip: the stat of the week and back, then Sharonda on a board and back.",
                    clip("In motion", "realdoors", "013", "Back finds Tonight where you left it"),
                    cell("Before", ROOT + "before/tonight.png", "Long names, and 18 stats"),
                    cell("Now", R + "o-tonight.png", "Shorter names, 41 stats, and a tie for third says so"),
                    cell("Tap the stat of the week", R + "o-week.png"),
                    cell("Tap Sharonda under Won Immunity", R + "o-board.png", "Same stat, her row lit")),
                row("From the hub's By the numbers, and from a castaway's sheet on any screen.",
                    cell("By the numbers", R + "o-numbers.png"),
                    cell("Tap Votes survived", R + "o-number.png", "Back says By the numbers"),
                    cell("A castaway's sheet", R + "o-sheet.png", "New row: Everything Sharonda did"),
                    cell("Tap it", R + "o-person.png")),
            ],
        },
        {
            "id": "same", "title": "Approved, then built", "short": "Side by side",
            "rows": [
                pair("Stats opens on who won and who leads.", "s-home"),
                pair("Votes survived: Devin, 10, and 8 of them in Episode 8.", "v-totals", "Brighter now means a bigger night here too"),
                pair("The same stat by episode.", "v-episode", "Every mark is in the key"),
                pair("Devin's Episode 8.", "v-night", "The line about 8 votes and 9 names is behind \"Why 9 faces?\""),
                pair("Who voted for whom.", "v-chart", "Names under who went home"),
                pair("A castaway's page.", "p-devin", "All eight of his votes, right and wrong"),
                pair("Two side by side.", "p-two", "More of a bad thing isn't lit as a win"),
                pair("Everyone by everything.", "t-table"),
            ],
        },
        {
            "id": "motion", "title": "What moves", "short": "Motion",
            "lede": """<p>Only a sort. The rows glide to their new places in under half a second, so you can follow a person. A page slides in as every page in the app does.
With reduced motion on, nothing glides.</p>
<p>Filming it turned up an old glitch across the whole app. After a page slid in, the one behind it faded back over it for a quarter of a second. That's fixed too.</p>""",
            "rows": [
                row("Sorting by a night, then the table by a stat.",
                    clip("By episode", "realvotes", "053", "Sort by 5, then by 8, then Devin's night"),
                    clip("The table", "realtable", "053")),
            ],
        },
        {
            "id": "shows", "title": "Other shows, and other people", "short": "Other shows",
            "rows": [
                row("Each show's list comes from its own rules. A secret role stays secret until the person has left.",
                    cell("The Traitors 5, Tonight", ROOT + "real/traitors/o-tonight.png", "The votes say \"through Ep 9\""),
                    cell("The Traitors 5", ROOT + "real/traitors/s-home.png"),
                    cell("Below Deck 13, Tonight", ROOT + "real/below-deck/o-tonight.png"),
                    cell("Below Deck 13", ROOT + "real/below-deck/s-home.png")),
                row("Mid-season, a watcher, and the awkward ones.",
                    cell("After Episode 8", ROOT + "real/after/s-home.png", "Nothing past where you are"),
                    cell("Casey only watches", ROOT + "real/complete-casey/s-home.png"),
                    cell("A 30 episode season", ROOT + "stress/390/votes.png", "Opens on the latest nights"),
                    cell("Still loading", ROOT + "stress/390/slow-stat.png", "After a second with no answer. The way back already works"),
                    cell("Couldn't load", ROOT + "stress/390/fail-stat.png")),
            ],
        },
        {
            "id": "check", "title": "What the check found", "short": "The check",
            "html": """<div class="read">
<p>Four fresh reviewers saw only the real screens, once: a design critique (27 of 40), a first-look check (69 of 100), a data lover and a grandmother. They're simulated, not real
people. The scores are from <b>before</b> the fixes. The mocks scored 26 and 71, so it's no better or worse than what you approved. I made one batch and looked once more.</p>
<p><b>Fixed</b></p>
<ul class="tight">
<li><b>Devin had 6 nights with no votes, but the grid drew 5.</b> Episode 12 was missing. Both now read the same record.</li>
<li><b>Missing votes were only mentioned in one place.</b> "Through Ep 11" now sits beside the number everywhere it shows.</li>
<li><b>"8 never did" didn't add up to the cast.</b> It now adds "8 more had already left".</li>
<li><b>A castaway's page opened halfway down</b> when you came from a sheet. It opens at the top.</li>
<li><b>Going home was red on one page and green on another.</b> Red is went home. Green is voted right.</li>
<li><b>Something wrong had gone missing</b> from a castaway's story when I built the pages. One of the app's own checks caught it, and it's back.</li>
</ul>
<p><b>Still open</b></p>
<ul class="tight">
<li>The castaway's sheet still uses the rulebook's long names ("Won the Reward challenge"), and counts nights where Stats counts votes. The same names are in every game's stats, so
it's a change of its own.</li>
<li>A night with two votes shows the one vote that's known for each person.</li>
<li>Below Deck's rules are long sentences, and its photos show the whole body, so faces are small.</li>
<li>"All of Episode 8" opens today's Episodes tab until the new one is merged in. I haven't walked that one both ways.</li>
<li>Survivor 51, Episode 11: one vote against Thien was never scored in any game. I'll check it and offer you the fix once the new Episodes tab can make it.</li>
</ul></div>""",
        },
    ],
}

os.makedirs(spec["root"], exist_ok=True)
with open(spec["root"] + "/spec.json", "w", encoding="utf-8") as f:
    json.dump(spec, f, ensure_ascii=False)
print(spec["root"] + "/spec.json")
