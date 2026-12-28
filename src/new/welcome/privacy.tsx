import type { ReactNode } from "react";
import { Part } from "./about";

// Privacy (/privacy, open to anyone): what's kept about somebody, who sees it, where it goes and how to have it gone. Google asks for a page like it before its sign-in's for everybody, and the
// people who play here should have one anyway. Brief and professional, in the terms a reader of one expects (the user, 2026-12-27: "Be more ... professional ... they don't need colorful language").
//
// Every sentence is so in the code, and has to stay so: whoever changes what one says changes it here, and CHANGED with it. Where each comes from:
//   what's kept        the tables with a user_id (db/migrations); the password's hash is Better Auth's (lib/auth.ts)
//   Google             auth.ts socialProviders: the email, profile and openid scopes and nothing else; encryptOAuthTokens
//   when you're here   server/visits.ts and user_steps (0505, 30 days); user_days (0157) and user_last_seen, for good; Caddy's log (scripts/server/setup.sh, 30 days), the one place with the address on the net (no sign-in has it: 0543)
//   where you are      server/whereabouts.ts: user_about (with the account), visit_about (30 days); lib/came-from.ts, a week on the phone; the rooms' Worker GET /where makes a place of the connection
//   who sees what      server/guard.ts and lib/sharing.ts; server/couch-joins.ts couchInvite; the desk's Act as them (server/desk-person-actions.ts)
//   the party          rooms/src: room.ts LIVES_MS and LOBBY.after, worker.ts `over` and Gate, lobbies.ts REPORTS_KEPT; the phone's own, play/keep.ts; a night kept, server/nights.ts
//   who helps          docs/HOSTING.md, "The stack". A new kind of service that's given anything of anybody's is a line in HELP: what it does, never whose it is
//   deleted            server/gone.ts, by whoever it is (settings/delete-account.tsx) or a site admin; what's retained is what's left after it (scripts/dev-test/check-account-gone.js)

/** Where somebody writes about any of it. The one place it's said. */
export const CONTACT = "hello@gameyourshow.com";
/** The day the words last changed; app/sitemap.ts has it too. */
export const CHANGED = "December 28, 2026";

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

const COLLECTED: [string, ReactNode][] = [
  ["Account", "Username, profile picture, time zone and settings, and your email address if you provide one."],
  ["Playing without an account", "If you join a lobby without signing up, we keep your picks and points under a name we choose for you or, in a private lobby, the name you give. They’re deleted after 30 days without a visit, unless you create an account."],
  ["Activity", "The shows and teams you follow, your viewing progress, games, picks, points, messages, reactions and poll answers, and the episode results you submit."],
  ["Usage", "When you visit, the pages you open, the actions you take and your type of device, kept for 30 days. Your last visit and the days you were active are kept with your account. Anything you watch with Just me on isn’t included. We also count how far visits get through steps such as joining a lobby or creating an account, using a random number that isn’t linked to your account or IP address. The number is deleted after about 30 days, and daily totals are kept."],
  [
    "Location and device",
    "Your approximate location (city, region and country), based on your IP address, and your language, time zone and device. We never request your precise location. Each visit’s record is kept for 30 days, and the most recent is kept with your account. For new accounts, we also keep the domain of the site that referred you.",
  ],
  ["Server logs", "IP address, page requested and browser, kept for 30 days."],
  ["Sign-in sessions", "The browser used, kept until you sign out or the session expires. Your IP address isn’t stored with your account."],
];

const SEES: [string, ReactNode][] = [
  ["Your couch", "Your name, profile picture, games, points and messages, your picks once they lock, the shows you watch and your progress. You can hide what you watch in settings."],
  ["People in a single game or watch along with you", "That game or watch along only."],
  ["Anyone with an invite link", "The couch’s name, its games, and its members’ names and avatars. Photos aren’t shown."],
  ["Public lobbies and open pools", "In a lobby: your display name, avatar, answers, points and messages. In an open pool: your name and points."],
];

/** Who's given anything of anybody's, by what they do and never by name (the user, 2026-12-27: "I rather not reveal my secrets"): a policy owes people the kinds, not the companies. A new KIND is a line here. */
const HELP: [string, ReactNode][] = [
  ["Hosting and database", "Servers, storage and scheduled tasks. Our servers and database are in the United States."],
  ["Party games", "Real-time game rooms, and approximate location."],
  ["Email and notifications", "Delivery of account emails and push notifications. The contents of push notifications are encrypted."],
  // (A second check of what people type, rooms/src/meaning.ts and server/typed.ts, is off till its key's on the server: a line here the day it is. Our own filter runs on our own machine.)
  [
    "AI features",
    "When you describe a game, add a moment or report an incorrect result, that text is processed by a third-party AI service, and may include the number of people on your couch and the names of its games. Your name and messages aren’t included.",
  ],
  ["GIF search", "Your search terms, sent from our servers."],
  ["Images and scores", "Some load directly from third-party sources, which receive your IP address."],
];

export function Privacy() {
  return (
    <div data-privacy className="mx-auto max-w-[640px]">
      <Part id="overview" title="Overview">
        <p>Game Your Show collects the information it needs to run your account and your games. We don’t sell personal information, show ads, or use advertising or third-party trackers.</p>
        <p>Last updated {CHANGED}.</p>
      </Part>
      <Part id="collected" title="Information we collect">
        <Pairs of={COLLECTED} />
      </Part>
      <Part id="google" title="Google sign-in">
        <p>If you sign in with Google, we receive your name, email address and profile picture link, and use them only to create your account and sign you in. We don’t request access to Gmail, contacts, files or any other Google data.</p>
        <p>Our use of this information complies with the Google API Services User Data Policy.</p>
      </Part>
      <Part id="security" title="Security">
        <p>
          Passwords are hashed with scrypt, an industry-standard algorithm, and can’t be read by anyone, including us. Connections to the site are encrypted with TLS, and Google access tokens are encrypted in our database.
        </p>
      </Part>
      <Part id="use" title="How we use it">
        <p>We use your information to operate, improve and secure the service, and to respond when you contact us. We email you about your account, and when you ask us to.</p>
        <p>
          Site administrators can access account information to operate and support the service. This includes viewing the site as a user to resolve a problem, which is logged. Administrators are notified when an account is created,
          when a member visits, and when someone joins a public lobby, with their approximate location.
        </p>
      </Part>
      <Part id="sees" title="What other people can see">
        <Pairs of={SEES} />
        <p>Your email address is never shown to other members.</p>
      </Part>
      <Part id="party" title="Party games without an account">
        <p>Rooms store display names, avatars, answers and messages while they’re open. Names, avatars and messages are deleted within hours of the game ending. If you’re signed in or choose Keep this night, the final results are saved to your account, and you can remove them.</p>
        <p>
          If a message in a public lobby is reported or filtered, we keep it, the two messages before it and the display name for two weeks. To prevent abuse, we store a hashed identifier of your connection. It’s deleted with
          the room, within about a day, or with the report.
        </p>
      </Part>
      <Part id="help" title="How we share information">
        <p>Apart from what other people can see, we share information only with service providers that help us operate the site, or when required by law.</p>
        <Pairs of={HELP} />
      </Part>
      <Part id="phone" title="Cookies and local storage">
        <p>
          We use cookies only to keep you signed in. The app also stores cached pages, your place in what you’re watching, and preferences on your device, and a random visit number in the browser tab until you close it. Before you have an account, it stores the domain of the site that referred you, for up to a week.
          Signing out clears cached pages, and clearing this site’s data in your browser removes the rest.
        </p>
      </Part>
      <Part id="yours" title="Retention and deletion">
        <p>We keep account information until the account is deleted. You can edit your profile, password and notifications, change or remove your email address, and delete messages you’ve posted to your couch.</p>
        <p>
          To delete your account, go to Settings, Account, Delete my account. You can also email <Write />. Deletion is immediate and permanent. It removes your name, email address, password, photo, shows, visit history, location and device information, and any games only
          you played. We retain:
        </p>
        <List
          of={[
            "Messages you posted to a couch, with your name",
            "Your name and results in games you shared with other people",
            "Episode results you submitted, without your name",
            "Problem reports you sent, without your name",
            "Administrative logs, without your name or email address",
          ]}
        />
        <p>Deleted information may remain in database backups, which have no fixed retention period.</p>
      </Part>
      <Part id="children" title="Children">
        <p>Game Your Show is not intended for children under 13, and public lobbies are intended for adults. If you believe a child has provided personal information, contact us and we’ll delete it.</p>
      </Part>
      <Part id="write" title="Changes and contact">
        <p>
          We’ll update this page and its date when our practices change. For questions or requests, email <Write />.
        </p>
      </Part>
    </div>
  );
}
