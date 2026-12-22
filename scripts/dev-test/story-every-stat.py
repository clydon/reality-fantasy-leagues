"""Dev-only: the story of every stat in Castaways (docs/design-round/every-stat.md), for story-build.py. The frames are episodes-lab-shots.js's
(--set=stats and stats-other, --out=.ui-atlas/every-stat/shots) and the clips episodes-lab-film.js's (--out=.ui-atlas/every-stat/film): ignored,
since they show real show pictures. This file is only the words and the order.

Run: python scripts/dev-test/story-every-stat.py && python scripts/dev-test/story-build.py .ui-atlas/stories/every-stat/spec.json
"""
import json
import os

S = ".ui-atlas/every-stat/shots/"
C = S + "complete/"
F = ".ui-atlas/every-stat/film/"


def cell(label, src, note=None):
    return {"label": label, "src": src, "note": note}


def clip(label, name, frame, note=None):
    return {"label": label, "video": F + name + ".webm", "src": f"{F}frames/{name}-{frame}.png", "note": note}


def row(caption, *cells, title=None):
    return {"kind": "side", "title": title, "caption": caption, "cells": list(cells)}


spec = {
    "title": "Every Stat in Castaways",
    "description": "Any stat a show tracks, found in two taps: by season, by episode and by person, with who voted for whom.",
    "name": "every-stat-story",
    "root": ".ui-atlas/stories/every-stat",
    "intro": """
<h1>Every stat in Castaways</h1>
<div class="read">
<p><b>In this design, any stat the show tracks is two taps away.</b> Tap Stats, then the stat. Survivor 51 has 41 of them. The list is built from the show's own rules, so
The Traitors and Below Deck get theirs too.</p>
<p><b>Grandma's screen got calmer.</b> Stats opens on five faces: who won, then who leads in four things. The switches and menus that filled the top are gone from
that screen.</p>
<p><b>One thing for you to decide,</b> at the end.</p>
<p style="color:var(--muted)">This is Survivor 51's real season on a test couch, and you're Alex. Votes come from the season's own research, which doesn't have Episodes 12
and 13 yet. These are mocks, not the live screens.</p>
</div>""",
    "sections": [
        {
            "id": "votes", "title": "Your example: votes survived", "short": "Votes",
            "lede": """<p>Who survived the most votes, and which night was the worst? Devin, 10, and Episode 8. The first half is on Stats before you tap anything. The
second half is one tap in.</p>""",
            "rows": [
                row("Play the clip: Stats, Votes survived, By episode, then Devin's Episode 8.",
                    clip("In motion", "votes", "053", "Three taps to who voted for him"),
                    cell("Stats", C + "s-home.png", "Devin, 10, is already here"),
                    cell("Tap it", C + "v-totals.png", "Each bar is cut into nights. 8 of his 10 came in Episode 8"),
                    cell("By episode", C + "v-episode.png", "Brighter is more. Grey nights aren't in yet, so they're never shown as zero"),
                    cell("Tap his row", C + "v-night.png", "Who wrote his name, who cancelled votes and who went home instead")),
                row("<b>Who voted for whom</b>, in faces. Down the side is who voted. Along the top is who went home. Green under a face means that person left. When a whole column is the same face, everyone agreed.",
                    clip("In motion", "chart", "053", "Swipe to the merge, then tap Mike"),
                    cell("From the start", C + "v-chart.png"),
                    cell("After the merge", C + "v-chart-end.png", "Episode 7: nine wrote Brady, four wrote Eric"),
                    cell("Mike's votes", C + "v-chart-night.png", "Any night, one tap each")),
                row("The other ways to count votes. Each is its own stat.",
                    cell("Votes against", C + "v-against.png", "Including the night they left"),
                    cell("Most in a night", C + "v-most.png", "Devin and Jelly, 8 each"),
                    cell("Voted right", C + "v-right.png", "Kilby never got it wrong"),
                    cell("Voted right, by episode", C + "v-right-episode.png", "Full is right, outlined is wrong")),
            ],
        },
        {
            "id": "any", "title": "Any other stat, the same two views", "short": "Any stat",
            "lede": "<p>Every stat has Totals and By episode. You learn it once.</p>",
            "rows": [
                row("Going on a journey is a yes or a no, so its squares are full and have no number.",
                    clip("Type a word", "find", "033", "\"journey\" finds it"),
                    cell("Search", C + "s-find-journey.png"),
                    cell("Totals", C + "j-totals.png", "Sharonda went twice"),
                    cell("By episode", C + "j-episode.png", "Anyone who never went is folded into one line")),
                row("The awkward ones.",
                    cell("Happened once", C + "x-once.png", "Who and when is the whole answer"),
                    cell("Nobody has it", C + "x-nobody.png", "Says so, and lets you add it if that's wrong"),
                    cell("A whole tribe's", C + "x-tribe.png", "The tribe seasons show as stripes"),
                    cell("Your game's points", C + "x-points.png", "Last in the list, with the game's name on it"),
                    cell("Nothing by that word", C + "s-find-none.png")),
            ],
        },
        {
            "id": "find", "title": "Finding a stat", "short": "Finding one",
            "rows": [
                row("The whole page is one list in the show's own order. Every row shows who leads and with what.",
                    cell("The whole list", C + "s-home-whole.png", "Reward, Immunity, Tribal Council, idols, journeys, how they left"),
                    cell("Votes", C + "s-find.png", "Plain words work"),
                    cell("A name works too", C + "s-find-name.png"),
                    cell("Lately", C + "s-lately.png", "The last few you opened, under the four leaders"),
                    cell("From any stat", C + "x-picker.png", "Tap its name to hop to another"),
                    cell("Who and when", C + "x-filter.png", "Two menus became one button")),
            ],
        },
        {
            "id": "person", "title": "One castaway, and two side by side", "short": "People",
            "rows": [
                row("Everything someone did, with their place in it. What they had the most of comes first. Each line opens that stat on them.",
                    cell("Devin", C + "p-devin.png"),
                    cell("The whole page", C + "p-devin-whole.png", "His votes night by night, then every stat"),
                    cell("Kilby", C + "p-kilby.png"),
                    cell("Two side by side", C + "p-two.png", "Whoever's ahead is white"),
                    cell("The whole comparison", C + "p-two-whole.png", "How often they voted the same, then every number")),
            ],
        },
        {
            "id": "table", "title": "The big table", "short": "The table",
            "lede": "<p>Everyone by everything. It's behind \"As a table\", so grandma never meets it.</p>",
            "rows": [
                row("Names stay put while you swipe, and the next column always peeks in at the edge. Tap a heading to sort by it.",
                    clip("In motion", "table", "063"),
                    cell("Opened", C + "t-table.png", "The best of each column is lit"),
                    cell("Sorted by votes survived", C + "t-votes.png")),
            ],
        },
        {
            "id": "doors", "title": "From an episode to a stat, and back", "short": "Doors",
            "rows": [
                row("Cristian went on a journey in Episode 8. Tap his card, then that line, then its season. Back returns you to the same spot in Episode 8.",
                    clip("There and back", "statdoors", "023"),
                    cell("The moment", C + "d-moment.png", "\"Went on a journey. Everyone, all season\""),
                    cell("Its season", C + "d-stat.png", "His row is lit. Back says Episode 8"),
                    cell("Back", C + "d-back.png", "Where you left off")),
            ],
        },
        {
            "id": "shows", "title": "Other shows, mid-season, and someone who only watches", "short": "Other shows",
            "rows": [
                row("Nothing here was typed by hand. Each show's list comes from its own rules, in its own words.",
                    cell("The Traitors 5", S + "traitors/s-home.png", "Round Table votes, Shields, secret missions"),
                    cell("Its votes", S + "traitors/s-second.png", "Victor has survived 22"),
                    cell("Who voted for whom", S + "traitors/s-chart.png"),
                    cell("Below Deck 13", S + "below-deck/s-home.png", "No votes and nobody leaves"),
                    cell("Late nights", S + "below-deck/s-second.png")),
                row("Mid-season, anyone who's gone home is grey. You only ever see up to the episode you've watched. After the finale everyone's back in colour.",
                    cell("After Episode 8", S + "after/s-home.png"),
                    cell("Votes survived", S + "after/s-third.png", "Stops at Episode 8"),
                    cell("Casey only watches", S + "complete-casey/s-home.png", "No games, so no points anywhere in the list"),
                    cell("A short phone", S + "complete-667/s-home.png", "390 by 667")),
            ],
        },
        {
            "id": "before", "title": "Before", "short": "Before",
            "rows": [
                row("What's live now, and the version from my last story. Both opened on switches.",
                    cell("Live now", ".ui-atlas/episodes/today-stats.png", "One part at a time"),
                    cell("Last story", ".ui-atlas/episodes2/shots/complete/b-points.png", "Four choices, no votes, no journeys")),
            ],
        },
        {
            "id": "check", "title": "What the check found, and what's open", "short": "The check",
            "html": """<div class="read">
<p>Three fresh reviewers saw only the screens, once: a design critique (26 of 40), a first-look check (71 of 100), and a cold reader playing a Survivor superfan and then a
grandmother. They're simulated, not real people. The scores are from <b>before</b> the fixes. I made one batch, looked once more, and stopped.</p>
<ul class="tight">
<li><b>The numbers disagreed.</b> Voted right said Maggie was never wrong, but the voting table showed two wrong votes. Both now count the same votes.</li>
<li><b>Missing votes looked final.</b> Devin's 10 now says "through Ep 11", and each votes page says Episodes 12 and 13 aren't in yet.</li>
<li><b>Second place looked like first.</b> Jelly's 9 had a longer bar than Devin's 10. One vote is now the same length everywhere.</li>
<li><b>Nobody said who won.</b> Mike was on top twice, so the grandmother thought he had. The winner now comes first, once you've watched the finale.</li>
<li><b>Journeys were two screens down.</b> There's now a row of buttons to jump to any part of the show.</li>
</ul>
<p><b>What isn't tracked yet</b></p>
<ul class="tight">
<li><b>Not kept at all:</b> confessionals, and days lasted.</li>
<li><b>Only partly kept:</b> where people placed in challenges (just 1st, some 2nd and 3rd), sit-outs (some episodes), who a played idol was for, jury votes, and the second vote on a night with two.</li>
<li><b>A fix for later:</b> the public survivoR data has all of these for a finished season, plus the missing votes. It runs days behind an episode, so it's a second step.</li>
</ul>
<p><b>What's still open</b></p>
<ul class="tight">
<li>Episode 8 is odd in the recaps themselves: they count 8 votes against Devin and name 9 people. The page says exactly that.</li>
<li>One reviewer wanted "bad" stats in another colour. I kept green for "how much" everywhere in the grids, as in the season grid you liked.</li>
<li>Below Deck's rules use long sentences, so its titles run to three lines.</li>
<li>While it loads you see grey blocks with no words. I only drew those roughly here.</li>
</ul></div>""",
        },
        {
            "id": "choose", "title": "Your choice", "short": "Your choice",
            "html": """<div class="callout"><h3>Should Stats open on the leaders, with a page for each stat?</h3>
<p><b>I'd say yes, as shown.</b> The season grid you liked becomes the By episode view of every stat. The other way is to keep one page with a row of buttons and add an "All
stats" button to it. That's closer to today, but the switches stay on top of grandma's first screen.</p></div>""",
        },
    ],
}

os.makedirs(spec["root"], exist_ok=True)
with open(spec["root"] + "/spec.json", "w", encoding="utf-8") as f:
    json.dump(spec, f, ensure_ascii=False)
print(spec["root"] + "/spec.json")
