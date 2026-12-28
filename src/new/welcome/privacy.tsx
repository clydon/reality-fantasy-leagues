import type { ReactNode } from "react";
import { Part } from "./about";

// Privacy (/privacy, open to anyone): what's kept about somebody, who sees it, where it goes and how to have it gone. Google asks for a page like it before its sign-in's for everybody, and the
// people who play here should have one anyway. Short, plain, and nobody's lawyer.
//
// Every sentence is so in the code, and has to stay so: whoever changes what one says changes it here, and CHANGED with it. Where each comes from:
//   what's kept        the tables with a user_id (db/migrations); the password's hash is Better Auth's (lib/auth.ts)
//   Google             auth.ts socialProviders: the email, profile and openid scopes and nothing else; encryptOAuthTokens
//   when you're here   server/visits.ts and user_steps (0505, 30 days); user_days (0157) and user_last_seen, for good; Caddy's log (scripts/server/setup.sh, 30 days); the session's row, which had the address till `who-they-are`; that branch's own tables, once they're here
//   who sees what      server/guard.ts and lib/sharing.ts; server/couch-joins.ts couchInvite; the desk's Act as them (server/desk-person-actions.ts)
//   the party          rooms/src: room.ts LIVES_MS and LOBBY.after, worker.ts `over` and Gate, lobbies.ts REPORTS_KEPT; the phone's own, play/keep.ts; a night kept, server/nights.ts
//   who helps          docs/HOSTING.md, "The stack". A new service that's given anything of anybody's is a line in HELP
//   deleted            server/desk-person-actions.ts deleteAccount: by a site admin's hand, since nobody can do it themselves yet

/** Where somebody writes about any of it. The one place it's said. */
export const CONTACT = "hello@gameyourshow.com";
/** The day the words last changed; app/sitemap.ts has it too. */
export const CHANGED = "December 27, 2026";
/** What branch `who-they-are` brings, all in one release: roughly where somebody is, what their phone's set to and how they first got here, seen by whoever runs the site; and a sign-in no longer
 *  keeping the internet address. False, and the page says what was so before it: it's only ever put up with that release, or as false. */
const WHO_THEY_ARE: boolean = false;

const Write = () => (
  <a href={`mailto:${CONTACT}`} className="font-semibold text-foreground underline underline-offset-[3px] [overflow-wrap:anywhere]">
    {CONTACT}
  </a>
);

const List = ({ of }: { of: ReactNode[] }) => (
  <ul className="flex list-disc flex-col gap-1.5 pl-5 marker:text-muted-foreground">
    {of.map((x, i) => (
      <li key={i}>{x}</li>
    ))}
  </ul>
);

const Pairs = ({ of }: { of: [who: string, what: ReactNode][] }) => (
  <dl className="flex flex-col gap-4">
    {of.map(([who, what]) => (
      <div key={who}>
        <dt className="type-row text-foreground">{who}</dt>
        <dd className="mt-0.5">{what}</dd>
      </div>
    ))}
  </dl>
);

const KEPT = [
  "Your username, your face or photo, and your email if you gave one",
  "Your password, scrambled so nobody can read it, us included",
  "The shows and teams you follow, and how far you’ve watched",
  "Your games, picks and points",
  "What you write, react with and vote for, and what you say happened in an episode",
  "Your settings, your time zone, and where to send notifications if you turn them on",
];

const SEES: [string, ReactNode][] = [
  ["Your couch", "Your name and face, your games and points, your picks once they lock, what you write there, what you watch and how far you’ve got. To hide what you watch, tap your picture, then Who sees what I watch."],
  ["Somebody who’s only in one game, or one watch along, with you", "That game, or that watch along and what’s said in it. Not the rest of your couch."],
  ["Anybody with an invite link", "The couch’s name, its games, and the names and drawn faces of the people there. Never your photo."],
  ["Strangers, if you join something open to everybody", "In a public lobby: your name, face, answers, points and what you write. In a season’s open pool: your name and points, if you’re near the top."],
  ["Whoever runs the site", "Anything we keep, except your password. To fix something, they can open the site as you. Each time is written down, but you aren’t told."],
];

const HELP: [string, ReactNode][] = [
  ["Oracle and Neon", "The site runs on Oracle’s computers, in Virginia. What we keep is in a database at Neon, in Ohio."],
  [
    "Cloudflare",
    WHO_THEY_ARE
      ? "Runs the party game’s rooms. A small page of ours there also works out roughly where you are from your internet connection. That page writes nothing down."
      : "Runs the party game’s rooms.",
  ],
  ["GitHub", "Runs the job that sends reminders, which reads the database to know who needs one."],
  ["Resend", "Sends our emails, so it gets your email address and what the email says. It also emails whoever runs the site, with your name, when you make an account."],
  ["Google, Apple or whoever makes your browser", "Carries notifications to your phone. They’re locked, so it can’t read them."],
  [
    "OpenAI and Anthropic",
    "What you type, like names and chats, is checked for hate by OpenAI. It gets the words, not who wrote them, and says it doesn’t keep them. If you describe a game you’d like, add a moment to watch for or tell us a result’s wrong, those words go to ChatGPT or Claude. How many are on your couch and what its games are called can go too, but not your name, and never your chats.",
  ],
  ["KLIPY", "Finds GIFs. It gets the words you search for, from us and not from you."],
  [
    "Where pictures and scores come from",
    "Your phone loads many pictures straight from TMDB, TVmaze, ESPN, KLIPY, Wikimedia and other sites, and some scores from ESPN. Those sites can see your internet address, as they would if you visited them. Reddit can’t: we fetch its comments for you.",
  ],
];

export function Privacy() {
  return (
    <div data-privacy className="mx-auto max-w-[640px]">
      <Part id="short" title="The short of it">
        <p>We keep what your games need, and a note of when you’re here.</p>
        <p>We don’t sell any of it. There are no ads, and no ad or tracking companies on our pages.</p>
        <p>
          Want your account deleted? Write to <Write />.
        </p>
      </Part>
      <Part id="kept" title="What we keep">
        <p>If you have an account:</p>
        <List of={KEPT} />
        <p>We keep it until your account’s deleted. A few things stay after that: they’re listed further down.</p>
      </Part>
      <Part id="google" title="If you sign in with Google">
        <p>Google gives us your name, your email address and a link to your Google picture. We use them to make your account and sign you in.</p>
        <p>It also gives us a sign-in key. We keep it locked and don’t use it for anything else. We don’t ask for your Gmail, contacts, files or anything else there, and we can’t see them.</p>
      </Part>
      <Part id="here" title="When you’re here">
        <p>
          Whoever runs the site can see a list of when you came, on what kind of phone or computer, which pages you opened, and when you did something, like save a pick. It never says what you picked or what you wrote. It goes
          back 30 days.
        </p>
        {WHO_THEY_ARE && (
          <>
            <p>With each visit they can also see roughly where you were (town, region and country), and the language and time zone your phone is set to. That goes after 30 days too.</p>
            <p>
              The newest of those stays with your account until it’s deleted. So does what you’re on, like an Android phone with Chrome, and whether you’ve installed the app. For new accounts, so does the name of the site you
              first came from, like google.com, but never which page or what you searched for.
            </p>
            <p>Where you are is a guess from your internet connection, often a town or two out. We never ask for your phone’s own location.</p>
          </>
        )}
        <p>Whoever runs the site is told when you make an account, and gets a notification when you come by.</p>
        <p>We also keep the last time you came and which days you were here, until your account’s deleted. Each day is a point for you on your couch.</p>
        <p>
          Like most websites, our server notes each visit, account or not: your internet address, the page and your browser. That’s to keep the site running and stop trouble, and those notes go after 30 days.{" "}
          {WHO_THEY_ARE
            ? "We don’t write that address down anywhere else, except scrambled, in the party game (below)."
            : "When you sign in, we keep that address and browser until you sign out or your account’s deleted."}
        </p>
      </Part>
      <Part id="sees" title="Who can see what">
        <Pairs of={SEES} />
        <p>Your friends can’t see your email.</p>
      </Part>
      <Part id="party" title="The party game">
        <p>You don’t need an account. A room keeps everybody’s name, face, answers and messages while it’s open, and deletes them a few hours after the game.</p>
        <p>Your phone remembers your name, your face and your last few games. If you’re signed in, or tap Keep this night, the final table goes in your account, with everybody’s names. You can take it out again.</p>
        <p>
          In a public lobby, if a message is reported or stopped by our filter, we keep it, with the two before it and the name, for two weeks or until the next report after that. We also keep a scrambled mark of your internet connection, so one person can’t fill a
          lobby or come straight back after being silenced. It goes when the room does or about a day later, or with the report if there’s one.
        </p>
        <p>
          Whoever runs the site gets a notification when somebody joins a public lobby, with the name they chose{WHO_THEY_ARE && " and their region, which we don’t keep"}. When friends open a room, it says only which game and how
          many are in it.
        </p>
      </Part>
      <Part id="help" title="Who helps us run it">
        <p>These companies do a job for us, and get only what’s here.</p>
        <Pairs of={HELP} />
      </Part>
      <Part id="phone" title="On your phone">
        <p>Our cookies are only for signing you in. Your phone also keeps copies of your pages so they open fast, your place in what you’re watching, and a few choices.</p>
        {WHO_THEY_ARE && <p>Before you have an account, it also remembers the name of the site you came from, for a week at most. We only get that if you make an account.</p>}
        <p>Signing out clears the copies. Clearing this site’s data in your browser clears the rest.</p>
      </Part>
      <Part id="yours" title="Change it, or have it deleted">
        <p>Tap your picture to change your name, face, photo, email or password, or to turn off notifications. You can delete messages you’ve written on your couch.</p>
        <p>We only email you about your account: to check an address is yours, to set a new password, or to say you’re in. There’s nothing to unsubscribe from.</p>
        <p>
          <b className="font-semibold text-foreground">To delete your account,</b> write to <Write />, or tap your picture, then Help, then Report a problem. There’s no button for it yet, so a person does it.
        </p>
        <p>Your name, email, password, photo, shows and visits go{WHO_THEY_ARE && ", with where you were"}, and so do games only you played. These stay:</p>
        <List
          of={[
            "Messages you wrote to your couch, with your name on them",
            "Your place in games you played with other people",
            "What you said happened in an episode, without your name",
            "Problems you reported to us, with your name",
            "Our own record of changes made to the site and to accounts, which can have your name in it, and your email if we changed it for you",
          ]}
        />
        <p>We also keep copies of the database, in case something breaks and to try changes on before they go live. They’re on the computer of whoever runs the site. What you’ve deleted can still be in an older copy, and there’s no set day those go.</p>
      </Part>
      <Part id="children" title="Children">
        <p>Game Your Show is for friends and families who watch together. Public lobbies are meant for adults, since strangers talk there. We don’t ask or check anybody’s age.</p>
        <p>
          If your child has an account and you’d like it deleted, write to <Write />.
        </p>
      </Part>
      <Part id="write" title="Questions?">
        <p>
          Write to <Write />.
        </p>
        <p>When what we do changes, this page will too, with a new date. It last changed on {CHANGED}.</p>
      </Part>
    </div>
  );
}
