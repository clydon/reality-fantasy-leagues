# A new password, and an address that isn't there (2026-12-23, branch `small-doors`)

The user, on their phone, of a page that wasn't there yet: "not only does that not exist but the layout is extremely old." The two doors nobody plans to
come to, and the last page of the old design somebody new could land on.

## Who's here, and what they need

**A new password:** somebody locked out, a little cross, on a phone, from their inbox. One thing to type. They've often forgotten what they sign in with
too, so the page says it. What can go wrong: too short; the link's an hour old; they tapped it twice; they asked on another phone.

**An address that isn't there:** they followed something old, or typed a friend's code after the slash. They want on, not an explanation.

## The shape

| | First thing seen | Then | One way on |
| --- | --- | --- | --- |
| New password | New password | Hi, Sam. You sign in as sam_owl | one field, Save it and go in: straight to Home, signed in |
| The link's used or too old | That link's finished | Each one works once, and only for an hour | Send another to sam@…, one tap on the phone that asked; else the email first |
| Not there | a channel's colour bars, Nothing's on here | That page doesn't exist, or it's moved | Go home (theirs, or the front page); a code first, where it can only be one |

- What's wrong is said under the field, before anything's sent where it can be. Whether the link's still good is known before anything's typed.
- Having the inbox is having the address: setting a password from an email confirms it too.
- One look for our emails (`src/lib/server/letter.ts`): a few plain lines and a button. The link goes straight to our page at the site's own address.
- **Every other phone is signed out, and stops getting notifications** (the main session, 2026-12-23): the other person who uses this page is getting
  somebody out of their account. It's said under the field. Changing it in Settings, knowing the old one, leaves them in.

## Where

`src/new/welcome/password.tsx`, `not-here.tsx`; `src/lib/server/new-password.ts` over Better Auth's own token; `app/global-not-found.tsx` (Next's, on by a
flag in next.config.ts) answers anything that isn't a route of ours without going through AuthGate, and `app/(new)/not-found.tsx` a show or a game that
isn't. Walked: `scripts/dev-test/check-small-doors.js`, at 390 by 667 and 844, 320 and a computer.
