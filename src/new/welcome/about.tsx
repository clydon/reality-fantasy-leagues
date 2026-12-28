import type { ReactNode } from "react";
import SMALL from "@/lib/small-print.json";
import { Btn } from "../ui/parts";

// About Game Your Show: what this is, how a wrong result is put right, whose the pictures are, and what to do about one of yours. One page
// for everybody: /about, open to anyone (app/(new)/about), and in the app behind your picture, Help (settings/you-help.tsx), which gives
// it `onReport`. Its short lines are the foot of the signed-out page and of /play's door too (src/lib/small-print.json: change one there
// and it's changed everywhere; `address`, once there's one that takes mail, is where a stranger writes). When /terms is live its link goes
// under the last part.
//
// What the sources ask for: TMDB its logo and its notice, word for word; TVmaze a link (CC BY-SA); Wikimedia Commons its photographers'
// credit; KLIPY its name. A new outside source is a line in FROM.

/** TMDB's approved logo ("alt short"), from TMDB's own logos page. */
const TMDB_LOGO = "https://www.themoviedb.org/assets/2/v4/logos/v2/blue_short-8e7b30f73a4020692ccca9c88bafe5dcb6f8a62a4c6bc55cd9ba82bb2cd95f6c.svg";

const A = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer" className="font-semibold text-foreground underline underline-offset-[3px]">
    {children}
  </a>
);

/** What it's of, then whose. */
const FROM: [id: string, of: string, whose: ReactNode][] = [
  [
    "tmdb",
    "Shows’ art and cast photos",
    <>
      {/* eslint-disable-next-line @next/next/no-img-element -- TMDB's own logo file, as its attribution page gives it */}
      <img src={TMDB_LOGO} alt="TMDB" className="mb-2 mt-1.5 h-4 w-auto" />
      Most are from <A href="https://www.themoviedb.org">TMDB</A>, the rest from TVmaze, the networks and pages about the shows. This product uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.
    </>,
  ],
  [
    "tvmaze",
    "TV listings",
    <>
      <A href="https://www.tvmaze.com">TVmaze</A>, and some posters and photos too (CC BY-SA).
    </>,
  ],
  ["recaps", "What happened in an episode", <>Recaps, read by our AI. Tap a result to see which ones.</>],
  [
    "espn",
    "Sports scores, stats and photos",
    <>
      <A href="https://www.espn.com">ESPN</A>, which we aren’t connected with. Football projections are from <A href="https://sleeper.com">Sleeper</A>, and Formula 1’s drivers from <A href="https://jolpi.ca">Jolpica</A>.
    </>,
  ],
  [
    "wikimedia",
    "More athletes’ photos",
    <>
      <A href="https://commons.wikimedia.org">Wikimedia Commons</A>, by their photographers, under Creative Commons licences. Each photo’s own page names who took it.
    </>,
  ],
  [
    "talk",
    "Comments and GIFs",
    <>
      Comments are from <A href="https://www.reddit.com">Reddit</A>, by the people who wrote them. GIFs are powered by <A href="https://klipy.com">KLIPY</A>.
    </>,
  ],
];

/** One part of it; Privacy's are the same (privacy.tsx). */
export const Part = ({ id, title, children }: { id: string; title: string; children: ReactNode }) => (
  <section data-about-part={id} className="border-t border-border pb-7 pt-5 first:border-t-0">
    <h2 className="type-section text-balance">{title}</h2>
    <div className="mt-2 flex flex-col gap-3 type-body text-pretty text-foreground/85">{children}</div>
  </section>
);

/** `onReport`: signed in, the way to tell us from here. */
export function About({ onReport }: { onReport?: () => void }) {
  return (
    <div data-about className="mx-auto max-w-[640px]">
      <Part id="fun" title="Points, not money">
        <p>{SMALL.fun}</p>
        <p>No money to bet, and no prize to win. Any odds you see are only for points.</p>
      </Part>
      <Part id="ai" title="You have the last word">
        <p>{SMALL.ai}</p>
        <p>
          After an episode it reads the recaps and adds up everybody’s points. AI can get things wrong, so if something looks off, tap it and say what happened. It looks again, and whoever runs your game can
          settle it by hand, right then.
        </p>
        <p>Sports scores don’t come from AI. They’re ESPN’s.</p>
      </Part>
      <Part id="said" title="Swearing’s fine. Hate isn’t">
        <p>Names, chats and anything else you type are checked for slurs and hate before anybody else sees them. Our own filter reads them, and so can OpenAI’s, which doesn’t keep them.</p>
      </Part>
      <Part id="apart" title="We’re not official">
        <p>{SMALL.apart} None of them has endorsed us, either.</p>
        <p>Names, pictures and logos belong to their owners. They’re here so you know what a game’s about.</p>
      </Part>
      <Part id="from" title="Where it all comes from">
        <dl className="flex flex-col gap-4">
          {FROM.map(([id, of, whose]) => (
            <div key={id} data-credit={id}>
              <dt className="type-row text-foreground">{of}</dt>
              <dd className="mt-0.5 type-sub leading-normal text-muted-foreground">{whose}</dd>
            </div>
          ))}
        </dl>
      </Part>
      <Part id="down" title="Is something here yours?">
        <p>If you’d like it taken down, tell us what it is and we’ll take it down.</p>
        {onReport ? (
          <Btn wide data-about-report onClick={onReport}>
            Ask us to take something down
          </Btn>
        ) : SMALL.address ? (
          <p>
            Write to <b className="select-all font-semibold text-foreground">{SMALL.address}</b>.
          </p>
        ) : (
          <p>Once you’re signed in, tap your picture, then Help, then Report a problem. It comes straight to us.</p>
        )}
      </Part>
    </div>
  );
}
