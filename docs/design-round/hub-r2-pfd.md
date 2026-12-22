# The hub, round 2: the first view (Perception-First Design, Mode 2)

## The problem

Someone opens the app to find out what's happening with the people they watch with. They get a page that says how their games stand, and
have to work out the rest: which show is next, whether the others have seen it, whether anything was said. What stops them isn't a
missing part. Every part is there, at one size, and none of them is the answer.

## The layers

### L0, cognitive load
- **Constraint.** Three to five chunks held at once; noise costs even when it isn't looked at.
- **Violation.** Today's first view on a week with two moves due holds nine: the bar (five things in it), the hero's show, its time, its
  move, two rows of standings, "Also ...", Watch along, On TV's door and its cards. With three people on the couch their faces are
  24 px, so placing one person is a search, once a show.
- **R1.** Under the bar, the first view at 390 by 844 holds four chunks at most, and three at 390 by 667. A chunk is one block you can
  name: "tomorrow night", "what I owe", "who's where". A table counts as one only if it is read by a single rule ("the episode each of
  us is on"). A person is a face of 32 px or more with their name written; where a face is smaller it carries no meaning alone. Past
  four people, people are grouped before they're drawn.
- **Citations:** Cowan (2010) for the three to five chunk ceiling; Hassin et al. (2009) for unattended noise spending working memory.

### L1, first impression
- **Constraint.** A judgement in 50 ms, before a word is read.
- **Violation.** The largest thing today is a show's name over its poster: the same first impression as the show's own page. Nothing in
  it says "couch".
- **R2.** One block takes at least a third of the first view, and it is the page's thesis in a picture: a night, the couch's faces, or a
  person from the show at the moment it happened. It can't be mistaken for Tonight: either more than one show or the couch's own people
  are in it. The largest type is the answer, never a label.
- **Citations:** Lindgaard et al. (2006) for the 50 ms judgement; Pessiglione et al. (2007) for reward cues passing before awareness.

### L2, processing fluency
- **Constraint.** What's easy to read feels true; a second notation for one fact feels like a second fact.
- **Violation.** Where someone is, today: a face on a ruler, a number under it, a dotted trail, "0 of 4 picked", "Through Ep 8". Five
  notations.
- **R3.** Where someone is has one notation on the hub, "Ep 8", in the italic figures, beside or under their face. Up to date and behind
  differ by weight and by words ("2 behind"), never by colour alone, and no tick is used for it: a tick means done or right. Words are
  whole; a line that doesn't fit loses its least fact, never its end. The hidden and the held have one look: closed, with who has seen it.
- **Citations:** Reber & Schwarz (1999) for fluency read as truth; Alter & Oppenheimer (2009) for the effect carrying to trust.

### L3, perception bias
- **Constraint.** People look where the last app taught them to, and what they say they want isn't what they look at.
- **Violation.** Streaming apps put "next for you" at the top left. Social apps put people's faces in a row at the top. Sports apps put
  the score of the thing you follow first. Today's hub starts like the first and then behaves like a list of standings. Asked, people say
  they want everything on Home; what they look at is faces, then large numbers, then the first line of words.
- **R4.** The eye's order is face, figure, first words, and the page is laid out for it: the first face it meets belongs to the answer,
  and the first figure is an episode, a date or a stat, never a badge or a count of things. The block that leads never changes place
  between visits except for one reason a person would name ("it's on tonight", "results are in").
- **Citations:** Nisbett & Wilson (1977) for what's said against what's done; Clark (2013) for predictions met and broken.

### L4, decision architecture
- **Constraint.** The easy thing should be the right one, without pressure.
- **Violation.** The first view offers eleven taps of the same visual weight. The due move competes with Watch along and "and 2 more games".
- **R5.** One yellow: what I owe when I owe something, else Watch along on a show night, else nothing. It is in the first view at both
  heights whenever a move is due, and it says how many, on what, by when. Someone with no game never sees a trace of one: no empty line,
  no invitation in the first view. Someone behind is offered the next episode, never told off: "2 to watch", not "You're 2 behind", as
  the heading of their own row.
- **Citations:** Thaler & Sunstein (2008) for choice architecture; Trope & Liberman (2010) for concrete words near the act.

## R1 to R5

| | Requirement |
| --- | --- |
| R1 | Four chunks in the first view, three on a short phone; people at 32 px and named; past four people, grouped. |
| R2 | One block at a third of the view or more, showing the couch or more than one show, its largest type the answer. |
| R3 | "Ep 8" is the one notation for where anyone is; weight and words for behind; one look for closed. |
| R4 | Face, figure, words, in that order; the lead moves only for a reason a person would name. |
| R5 | One yellow; the due move in the first view at both heights; no trace of games for someone with none. |

## The first view each direction must have

Heights are from the top of the page; the bar takes the first 72 px.

| | 1. The week | 2. Who's where | 3. What happened |
| --- | --- | --- | --- |
| Lead, by 844 | the next night, 72 to about 370: date, show, time, the three faces with "Ep n" | the board, 72 to about 480: three faces across, three or four rows | the newest story, about 150 to 560: the faces of who left, its headline, who has seen it |
| Then | what I owe, to about 440 | what I owe, to about 560 | above it, 72 to 150: what's next and what I owe, one line each |
| Then | the first of the ready or coming nights | the first person's card, its head at least | the couch's first words under the story |
| By 667 | lead, owe, the head of the nights | lead and owe | next, owe, the story's faces and headline |
| Must not be there | a second show's art as large as the lead | cells that say anything but an episode | more than one story |

| Situation | What changes in the first view |
| --- | --- |
| A | the due plate is there, and the lead is still the lead |
| B | the lead is tonight in all three; the largest type is the time left; both friends' faces read as here now |
| C | no plate; the space goes to the episodes ready to watch |
| D | the lead isn't a hole: a date weeks off in 1, the finished board in 2, the finale in 3 |
| E | one question fills the lead's place, with its answers as the only buttons |
| F | the board turns from columns to groups; a night names three people and counts the rest |
| G | sports never takes the lead from a show, unless a game of mine is on |

## The two readers

| | The grandma | The data lover |
| --- | --- | --- |
| 1 | reads it like a calendar; needs the date and the day in words | needs the numbers on the nights behind, or it's a schedule |
| 2 | needs the faces and "Ep" said on every figure, or it's a spreadsheet | reads the gaps at once; wants to tap a square |
| 3 | reads pictures and one line; needs to know why a story is closed | needs a number in each story, or it's a magazine |

## The directions against R1 to R5, before they're drawn

| | R1 | R2 | R3 | R4 | R5 |
| --- | --- | --- | --- | --- | --- |
| Today | fails: nine | fails: it looks like Tonight | fails: five notations | fails: standings first | fails: eleven doors |
| 1 | holds: three or four | at risk: one show's art could read as Tonight, so the date leads and the faces are in it | holds | holds: the calendar everyone knows | holds |
| 2 | holds if the board is read by one rule | holds: it can only be a couch | best: the figure is the board | at risk: figures before words | holds, the plate under it |
| 3 | at risk: the next line, the plate, a story, its talk | at risk: a story could read as Tonight, so its kicker names the show and the second story shows under it | holds | best: a face first | at risk: two lines over the story before anything is said |

## The gap

No direction answers "what's next for me" and "who's where" in one block except a night that carries its people, and that shows one show
at a time. The board shows every show and says "when" only in small type. Whichever is chosen, the other's answer has to be the second
thing on the page.

*Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
