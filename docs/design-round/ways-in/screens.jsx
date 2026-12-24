/* eslint-disable */
// The ways in, drawn (docs/PLAN-ways-in.md): each screen at 390 by 780 in the app's own styles, with made-up people. Drawn by draw.js, beside this
// file; a one-off for this round, and nothing in the app reads it. The words on the screens are the proposal's: src/new/ has none of this yet.
import React from "react";
import { Bell, BookOpen, ChartColumn, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronsUpDown, Eye, Gamepad2, ListOrdered, LogOut, MessageCircle, PartyPopper, Plus, Send, Settings2, Sofa, Tv, UserPlus, Users, X } from "lucide-react";

const W = 390;
const H = 780;
const who = {
  riley: { name: "Riley", a: "panda", c: "#5089c9" },
  jo: { name: "Nell", a: "owl", c: "#a76bb0" },
  sam: { name: "Sam", a: "fox", c: "#8db85e" },
  dad: { name: "Dad", a: "bear", c: "#cfc8bb" },
  theo: { name: "Theo", a: "otter", c: "#f2804b" },
  lou: { name: "Lou", a: "koala", c: "#e86f9a" },
  mo: { name: "Mo", a: "penguin", c: "#8db85e" },
  bea: { name: "Bea", a: "bee", c: "#5089c9" },
  kit: { name: "Kit", a: "tiger", c: "#cfc8bb" },
  gran: { name: "Gran", a: "chicken", c: "#e86f9a" },
  ivy: { name: "Ivy", a: "frog", c: "#f2804b" },
};
/** Name, colour, record, chance to win. */
const team = {
  HOU: ["Texans", "03202f", "5W 9L", "68%"], PHI: ["Eagles", "004c54", "4W 10L", "32%"], GB: ["Packers", "203731", "8W 6L", "40%"], CHI: ["Bears", "0b162a", "11W 3L", "60%"],
  BUF: ["Bills", "00338d", "12W 2L", "59%"], DEN: ["Broncos", "fb4f14", "11W 3L", "41%"], LAR: ["Rams", "003594", "8W 6L", "40%"], SEA: ["Seahawks", "002244", "9W 5L", "60%"],
  LV: ["Raiders", "101010", "3W 11L", "30%"], DAL: ["Cowboys", "003594", "9W 6L", "55%"], WSH: ["Commanders", "5a1414", "7W 8L", "45%"], BAL: ["Ravens", "241773", "10W 5L", "57%"],
  CIN: ["Bengals", "fb4f14", "9W 5L", "71%"], IND: ["Colts", "002c5f", "4W 10L", "29%"], KC: ["Chiefs", "e31837", "10W 5L", "52%"], LAC: ["Chargers", "0080c6", "9W 6L", "48%"],
};
/** src/new/sports/team-field.ts, by hand. */
const field = (k, state = "rest") => {
  const css = `#${team[k][1]}`;
  if (state === "ask") return `oklch(from ${css} clamp(0.36, l, 0.46) max(c, 0.075) h)`;
  if (state === "lit") return `oklch(from ${css} clamp(0.46, l, 0.6) max(c, min(0.1, calc(c * 4))) h)`;
  return `oklch(from ${css} clamp(0.22, calc(l * 0.62), 0.32) calc(c * 0.8) h)`;
};

// ---------- the app's own parts ----------
const Face = ({ p, size = 34, round, className = "" }) => (
  <span className={`relative inline-block flex-none overflow-hidden ${round ? "rounded-full" : "rounded-[3px]"} ${className}`} style={{ width: size, height: size, background: who[p].c, boxShadow: round ? "0 0 0 2px rgba(8,10,16,.9)" : undefined }}>
    <img src={`faces/${who[p].a}.svg`} alt="" className={`absolute ${round ? "inset-[7%] size-[86%]" : "inset-0 size-full"}`} />
  </span>
);
const Stack = ({ ps, size = 28, round }) => (
  <span className="flex flex-none items-center">
    {ps.map((p, i) => (
      <Face key={p} p={p} size={size} round={round} className={i ? (round ? "-ml-2" : "ml-1") : ""} />
    ))}
  </span>
);
const Wordmark = ({ k = 1 }) => (
  <span className="block origin-left" style={{ transform: `scale(${k})` }}>
    <span className="type-caption flex items-center text-[22px]">
      <span className="text-transparent [-webkit-text-stroke:1.3px_var(--foreground)]">Game</span>
      <span className="mx-[3px] bg-foreground py-[3px] pl-[9px] pr-[13px] text-[18px] text-background [clip-path:polygon(7px_0,100%_0,calc(100%_-_7px)_100%,0_100%)]">Your</span>
      <span className="text-transparent [-webkit-text-stroke:1.3px_var(--foreground)]">Show</span>
    </span>
  </span>
);
const Phone = ({ id, children, bg = "bg-background" }) => (
  <section id={id} data-shot className={`dark relative isolate overflow-hidden text-foreground ${bg}`} style={{ width: W, height: `var(--phone-h, ${H}px)` }}>
    {children}
  </section>
);
const Btn = ({ tone = "optional", children, className = "", go }) => (
  <span data-go={go} className={`type-button flex h-[52px] items-center justify-center gap-2 rounded-[3px] px-4 ${tone === "must" ? "bg-chyron text-chyron-foreground" : "outline-1 -outline-offset-1 outline-edge"} ${className}`}>{children}</span>
);
const Switch = ({ on }) => (
  <span className={`relative h-[30px] w-[52px] flex-none rounded-full ${on ? "bg-[color-mix(in_oklab,var(--good)_78%,var(--background))]" : "bg-secondary shadow-[inset_0_0_0_1px_var(--edge)]"}`}>
    <i className={`absolute top-[3px] grid size-6 place-items-center rounded-full ${on ? "left-[25px] bg-foreground text-background" : "left-[3px] bg-muted-foreground"}`}>{on && <Check className="size-3.5" strokeWidth={3.5} />}</i>
  </span>
);
const Sheet = ({ title, sub, children }) => (
  <>
    <span className="absolute inset-0 z-10 bg-[var(--scrim)]" />
    <div className="absolute inset-x-0 bottom-0 z-20 rounded-t-[14px] bg-card pb-[22px] shadow-sheet">
      <span className="mx-auto mt-2.5 block h-1 w-10 rounded-full bg-input" />
      <div className="flex items-center justify-between gap-3 px-4 pb-2.5 pt-2.5">
        <div className="min-w-0">
          <div className="type-sheet-title">{title}</div>
          {sub && <div className="type-sub mt-[5px] font-medium text-muted-foreground">{sub}</div>}
        </div>
        <X className="mr-3 size-5 flex-none" />
      </div>
      <div className="px-4">{children}</div>
    </div>
  </>
);
const Row = ({ icon: I, title, value, line, red, go }) => (
  <div data-go={go} className={`flex min-h-[54px] items-center gap-3 border-t border-border px-3.5 py-2 first:border-t-0 ${red ? "text-live" : ""}`}>
    {I && <I className={`size-5 flex-none ${red ? "" : "text-muted-foreground"}`} />}
    <span className="min-w-0 flex-1">
      <b className="type-row block">{title}</b>
      {line && <span className="mt-0.5 block text-detail leading-snug text-muted-foreground">{line}</span>}
    </span>
    {value && <span className="text-body-small text-muted-foreground">{value}</span>}
    {!red && <ChevronRight className="size-5 flex-none text-muted-foreground" />}
  </div>
);
const Toast = ({ children }) => (
  <div className="absolute inset-x-4 bottom-4 z-10 flex h-12 items-center overflow-hidden rounded-[3px] bg-plate text-row font-bold shadow-plate">
    <span className="grid h-full w-11 place-items-center bg-good text-good-foreground [clip-path:polygon(0_0,100%_0,calc(100%-10px)_100%,0_100%)]">
      <Check className="size-5" strokeWidth={3} />
    </span>
    <span className="pl-3">{children}</span>
  </div>
);

// ---------- a week's games ----------
const Bug = ({ net, time }) => (
  <span className="absolute bottom-0 left-1/2 top-2 z-[2] flex w-[70px] -translate-x-1/2 flex-col items-center justify-center bg-[rgba(6,8,12,.86)] text-center [clip-path:polygon(6px_0,calc(100%-6px)_0,100%_100%,0_100%)]">
    <b className="type-num whitespace-nowrap text-num-row">{time}</b>
    {net && <span className="max-w-full truncate px-1.5 text-badge font-semibold text-muted-foreground">{net}</span>}
  </span>
);
/** Who picked a side; yours has a star after it. */
const Names = ({ ps, side }) => (
  <span className={`flex min-w-0 items-center gap-1.5 ${side === "home" ? "justify-end" : ""}`}>
    {ps.length ? (
      <>
        <span className="flex gap-[3px]">
          {ps.slice(0, 2).map((p) => (
            <Face key={p} p={p.replace("*", "")} size={18} className={p.endsWith("*") ? "outline-[1.5px] outline-offset-1 outline-white" : ""} />
          ))}
        </span>
        <span className="truncate">{ps.length > 2 ? `${ps[0].endsWith("*") ? "You" : who[ps[0]].name} +${ps.length - 1}` : ps.map((p) => (p.endsWith("*") ? "You" : who[p].name)).join(", ")}</span>
      </>
    ) : side === "away" ? (
      <span className="text-muted-foreground">No picks yet</span>
    ) : null}
  </span>
);
const Game = ({ a, h, time, net, yours, away = [], home = [], band = true, says = {} }) => (
  <div className="overflow-hidden rounded-[2px]" style={{ background: `linear-gradient(90deg, ${field(a, yours === a ? "lit" : "rest")} 0 40%, ${field(h, yours === h ? "lit" : "rest")} 60% 100%)` }}>
    <div className="relative grid h-14 grid-cols-2">
      {[[a, "away"], [h, "home"]].map(([k, side]) => (
        <span key={k} className="relative block">
          {yours === k && <span className="absolute inset-x-0 top-0 h-[3px] bg-white" />}
          <span className={`flex h-full flex-col justify-center ${side === "away" ? "items-end pr-[46px]" : "items-start pl-[46px]"}`}>
            <span className="type-caption text-[19px] text-white">{team[k][0]}</span>
            <span className="type-num mt-1 whitespace-nowrap text-[12.5px] text-white">
              {says[k] ?? `${team[k][2].replace(" ", "")} · ${team[k][3]}`}
            </span>
          </span>
        </span>
      ))}
      <Bug time={time} net={net} />
    </div>
    {band && (
      <div className="grid h-11 grid-cols-[1fr_36px_1fr] items-center bg-black/50 pl-3 pr-2 text-[12.5px] font-semibold text-white/90">
        <Names ps={away} side="away" />
        <span />
        <span className="flex min-w-0 items-center justify-end gap-1">
          <Names ps={home} side="home" />
          <ChevronRight className="size-4 flex-none text-muted-foreground" />
        </span>
      </div>
    )}
  </div>
);
const Stadium = ({ h, fade = 0.4, pos = "50% 40%" }) => (
  <span className="absolute inset-x-0 top-0 -z-10 overflow-hidden" style={{ height: h }}>
    <img src="art/stadium.webp" alt="" className="size-full object-cover" style={{ objectPosition: pos }} />
    <span className="absolute inset-0" style={{ background: `linear-gradient(180deg, rgba(11,14,21,.55), rgba(11,14,21,${fade}) 40%, rgba(11,14,21,.86) 78%, var(--background))` }} />
  </span>
);
const Label = ({ children }) => <p className="mb-1.5 mt-4 text-badge font-bold uppercase tracking-[0.06em] text-muted-foreground">{children}</p>;
const Week = ({ n, mine, left, back = "Home", go, children }) => (
  <>
    <Stadium h={128} fade={0.5} />
    <div className="flex items-center justify-between px-4 pt-4 text-row font-semibold">
      <span data-go={go} className="flex items-center gap-1">
        <ChevronLeft className="-ml-1 size-5" />
        {back}
      </span>
      <span className="text-[22px] leading-none tracking-[1px]">···</span>
    </div>
    <h1 className="type-title px-4 pt-6 text-[42px]">Week {n} picks</h1>
    <p className="px-4 pt-4 text-body-small text-muted-foreground">
      <b className="type-num mr-1 text-num text-foreground">{mine}</b>
      {left}
    </p>
    {children}
  </>
);

// ---------- 1. sending it ----------
const WeekBehind = () => (
  <Week n={16} mine="16" left="of 16 picked" back="Games">
    <div className="px-4">
      <Label>Today</Label>
      <Game a="HOU" h="PHI" time="8:15 PM" net="Prime Video" yours="HOU" away={["riley*", "jo"]} home={["sam"]} />
    </div>
  </Week>
);
const SendToday = () => (
  <Phone id="send-today">
    <WeekBehind />
    <Sheet title="Week 16 picks" sub="NFL">
      <div className="rounded-[4px] bg-background">
        <Row icon={BookOpen} title="How it plays" value="4 rules" />
        <Row icon={ChartColumn} title="Your picks" />
      </div>
      <Btn className="mt-3">
        <Send className="size-[18px]" />
        Send it to someone
      </Btn>
      <p className="mt-2.5 text-center text-body-small text-foreground/85">Whoever joins is on your couch too, The Sunday Couch.</p>
      <p className="mt-1.5 text-center text-body-small text-muted-foreground">
        Or tell them: gameyourshow.com/join/<b className="type-num text-body tracking-[0.08em] text-foreground">QKR8ET</b>
      </p>
      <div className="mt-3 rounded-[4px] bg-background">
        <Row icon={LogOut} title="Leave this game" red />
      </div>
    </Sheet>
  </Phone>
);
const SendAfter = ({ id = "send-after", on = false }) => (
  <Phone id={id}>
    <WeekBehind />
    <Sheet title="Send it">
      <div className="relative isolate overflow-hidden rounded-[4px] px-3.5 pb-3.5 pt-[58px]">
        <img src="art/stadium.webp" alt="" className="absolute inset-0 -z-20 size-full object-cover" />
        <span className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(11,14,21,.2),rgba(11,14,21,.88))]" />
        <b className="type-title block text-[32px]">Week 16 picks</b>
        <span className="mt-2.5 flex items-center gap-2.5 text-body-small font-semibold">
          <Stack ps={["riley", "jo", "sam"]} size={26} />3 playing
        </span>
      </div>
      <div data-go={on ? "send-after" : "send-on"} className="mt-3 flex min-h-[76px] items-center gap-3 rounded-[4px] bg-background px-3.5 py-3">
        <span className="min-w-0 flex-1">
          <b className="type-head block">Invite to the couch too?</b>
          <span className="mt-0.5 block text-body-small text-muted-foreground">{on ? "Yes, onto The Sunday Couch" : "No, just the weekly picks"}</span>
        </span>
        <Switch on={on} />
      </div>
      <Btn tone="must" className="mt-3 h-14 text-body" go={on ? "link-today" : "link-after"}>
        <Send className="size-[18px]" />
        Send it
      </Btn>
      <p className="mt-3 text-center text-body-small text-muted-foreground">
        Or read it out: gameyourshow.com/join/<b className="type-num text-body tracking-[0.08em] text-foreground">{on ? "QKR8ET" : "T4KW9P"}</b>
      </p>
    </Sheet>
  </Phone>
);
const SendOn = () => <SendAfter id="send-on" on />;

// ---------- 2. what Dad opens ----------
const LinkToday = () => (
  <Phone id="link-today">
    <Stadium h={430} fade={0.25} pos="60% 50%" />
    <div className="px-4 pt-4">
      <Wordmark />
    </div>
    <div className="absolute inset-x-0 top-[318px] px-4">
      <p className="text-body font-semibold">Riley wants you in this one</p>
      <h1 className="type-caption mt-1.5 text-[40px] italic leading-[.9]">Pick&rsquo;em · Week 16</h1>
      <p className="mt-2 text-body text-foreground/85">NFL 2026</p>
      <p className="mt-6 text-num font-extrabold leading-tight tracking-[-0.01em]">Pick who wins each game.</p>
      <p className="mt-3 flex items-center gap-2.5 text-body-small text-muted-foreground">
        <span className="type-num grid size-[30px] place-items-center rounded-[3px] text-body text-[#0b0e15]" style={{ background: who.riley.c }}>
          R
        </span>
        Riley, Nell and 1 more are playing
      </p>
      <Btn tone="must" className="mt-5" go="home-today">
        Play it
      </Btn>
      <p className="mt-3 text-center text-detail text-muted-foreground">
        Already have an account? <b className="text-foreground underline underline-offset-[3px]">Sign in</b>
      </p>
      <p className="mt-3 text-center text-body-small text-muted-foreground">You&rsquo;ll join The Sunday Couch, the group playing it.</p>
    </div>
  </Phone>
);
const Half = ({ k, side, yours, lost, go }) => (
  <span data-go={go} className="relative block h-full" style={{ background: field(k, yours ? "lit" : lost ? "rest" : "ask"), clipPath: side === "away" ? "polygon(0 0,100% 0,calc(100% - 22px) 100%,0 100%)" : "polygon(22px 0,100% 0,100% 100%,0 100%)", marginLeft: side === "home" ? -20 : 0, opacity: lost ? 0.55 : 1 }}>
    {yours && <span className="absolute inset-x-0 top-0 h-[3px] bg-white" />}
    {yours && <span className={`type-label absolute top-[3px] bg-[rgba(6,8,12,.72)] px-2.5 py-1 text-[11px] ${side === "away" ? "left-0" : "right-0"}`}>Your pick</span>}
    <span className={`absolute bottom-4 ${side === "away" ? "left-3.5" : "right-3.5 text-right"}`}>
      <b className="type-caption block text-[34px] text-white">{team[k][0]}</b>
      <span className="mt-1 block text-detail font-semibold text-white/75">{team[k][2]}</span>
    </span>
  </span>
);
const LinkPage = ({ picked }) => (
  <>
    <Stadium h={300} fade={0.3} pos="60% 45%" />
    <div className="px-4 pt-4">
      <Wordmark />
    </div>
    <div className="px-4 pt-[70px]">
      <p className="text-body font-semibold">Riley wants you in this one</p>
      <h1 className="type-title mt-2 text-[52px]">Week 16 picks</h1>
      <p className="mt-3.5 flex items-center gap-2.5 text-body-small font-semibold text-foreground/85">
        <Stack ps={["riley", "jo", "sam"]} size={28} />
        Riley, Nell and Sam are playing
      </p>
    </div>
    <h2 className="px-4 pt-7 text-[24px] font-extrabold leading-tight tracking-[-0.01em]">Who wins tonight?</h2>
    <div className="relative mt-3 grid h-[176px] grid-cols-2">
      <Half k="HOU" side="away" yours={picked === "HOU"} lost={picked === "PHI"} go="name-after-hou" />
      <Half k="PHI" side="home" yours={picked === "PHI"} lost={picked === "HOU"} go="name-after" />
      <span className="absolute left-1/2 top-[34px] flex h-[56px] w-[104px] -translate-x-1/2 flex-col items-center justify-center bg-background shadow-plate [clip-path:polygon(12px_0,100%_0,calc(100%-12px)_100%,0_100%)]">
        <b className="type-num text-num">8:15 PM</b>
        <span className="text-badge font-semibold text-muted-foreground">Prime Video</span>
      </span>
    </div>
    <div className="px-4 pt-2 opacity-45">
      <Label>Then tomorrow</Label>
      <div className="flex flex-col gap-1.5">
        <Game a="GB" h="CHI" time="1 PM" net="Netflix" band={false} />
        <Game a="BUF" h="DEN" time="4:30 PM" net="Netflix" band={false} />
        <Game a="LAR" h="SEA" time="8:15 PM" net="Fox" band={false} />
      </div>
      <Label>Then Saturday</Label>
      <Game a="CIN" h="IND" time="4:30 PM" net="NFL Net" band={false} />
    </div>
  </>
);
const LinkAfter = () => (
  <Phone id="link-after">
    <LinkPage />
  </Phone>
);
const NameAfter = ({ pick = "PHI", x = "" }) => (
  <Phone id={`name-after${x}`}>
    <LinkPage picked={pick} />
    <Sheet title="Who are you?">
      <div className="flex items-end gap-3">
        <span className="relative">
          <Face p="dad" size={84} />
          <span className="absolute -bottom-1.5 -right-1.5 grid size-7 place-items-center rounded-full bg-background shadow-[inset_0_0_0_1.5px_var(--edge)]">
            <ChevronDown className="size-4" strokeWidth={2.75} />
          </span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="mb-1.5 block text-body-small font-semibold">Your name</span>
          <span className="flex h-[52px] items-center rounded-[3px] bg-background px-3.5 text-body outline-2 -outline-offset-1 outline-foreground">
            Dad
            <i className="ml-0.5 h-5 w-[1.5px] bg-foreground" />
          </span>
        </span>
      </div>
      <Btn tone="must" className="mt-5 h-14 text-body" go={`in-after${x}`}>
        That&rsquo;s me
      </Btn>
      <p className="mt-3.5 text-center text-body-small text-muted-foreground">
        Been here before? <b className="text-foreground underline underline-offset-[3px]">Sign in</b>
      </p>
    </Sheet>
  </Phone>
);
const InAfter = ({ pick = "PHI", x = "" }) => (
  <Phone id={`in-after${x}`}>
    <Week n={16} mine="1" go={`home-day1${x}`} left={<>of 16 picked · <b className="text-foreground">the next locks tomorrow, 1 PM</b></>}>
      <div className="px-4">
        <Label>Today</Label>
        <Game a="HOU" h="PHI" time="8:15 PM" net="Prime Video" yours={pick} away={pick === "HOU" ? ["dad*", "riley", "jo"] : ["riley", "jo"]} home={pick === "HOU" ? ["sam"] : ["dad*", "sam"]} />
        <Label>Tomorrow</Label>
        <div className="flex flex-col gap-2">
          <Game a="GB" h="CHI" time="1 PM" net="Netflix" away={["jo"]} home={["riley", "sam"]} />
          <Game a="BUF" h="DEN" time="4:30 PM" net="Netflix" away={["riley", "jo"]} home={["sam"]} />
          <Game a="LAR" h="SEA" time="8:15 PM" net="Fox" away={["jo"]} home={["riley"]} />
        </div>
      </div>
    </Week>
    <Toast>You&rsquo;re in</Toast>
  </Phone>
);

// ---------- 3. Dad's Home ----------
const Strip = ({ a, h, time, yours, dim = 0 }) => (
  <div className="relative grid h-[66px] grid-cols-2 overflow-hidden" style={{ opacity: 1 - dim }}>
    {[[a, "away"], [h, "home"]].map(([k, side]) => (
      <span
        key={k}
        className="relative flex items-center px-4"
        style={{ background: field(k, yours === k ? "lit" : "rest"), justifyContent: side === "away" ? "flex-start" : "flex-end", clipPath: side === "away" ? "polygon(0 0,100% 0,calc(100% - 16px) 100%,0 100%)" : "polygon(16px 0,100% 0,100% 100%,0 100%)", marginLeft: side === "home" ? -16 : 0 }}
      >
        {yours === k && <span className="absolute inset-x-0 top-0 h-[3px] bg-white" />}
        <b className={`type-caption text-white ${team[k][0].length > 9 ? "text-[20px]" : "text-[24px]"}`}>{team[k][0]}</b>
      </span>
    ))}
    <span className="absolute left-1/2 top-1/2 flex h-7 -translate-x-1/2 -translate-y-1/2 items-center whitespace-nowrap rounded-[3px] bg-[rgba(6,8,12,.78)] px-2.5 text-body-small font-bold text-white">{time}</span>
  </div>
);
const HomeTop = ({ me, couch, games }) => (
  <header className="absolute inset-x-0 top-0 z-[6] flex items-center justify-between px-4 pt-3 text-white">
    <span className="min-w-0">
      <Wordmark k={0.8} />
      {couch && (
        <span className="mt-0.5 flex items-center gap-0.5 text-detail font-semibold text-white/90">
          {couch}
          <ChevronDown className="size-4" />
        </span>
      )}
    </span>
    <span className="flex items-center gap-3">
      {games && (
        <span className="flex h-9 items-center gap-1.5 rounded-[3px] bg-white/[.17] px-3 text-row font-bold">
          Games
          <span className="type-num grid h-[19px] min-w-[19px] place-items-center rounded-full bg-white px-1 text-detail text-[#0b0e15]">1</span>
        </span>
      )}
      <Bell className="size-5" />
      <Face p={me} size={34} round />
    </span>
  </header>
);
const Bar = ({ title, line, go }) => (
  <span data-go={go} className="relative isolate flex h-[70px] items-center gap-3 px-4 text-chyron-foreground">
    <span className="absolute inset-0 -z-10 bg-chyron [clip-path:polygon(0_0,100%_0,calc(100%_-_15px)_100%,0_100%)]" />
    <span className="min-w-0 flex-1">
      <b className="type-caption block text-[26px]">{title}</b>
      <span className="mt-1 block truncate text-body-small font-semibold opacity-80">{line}</span>
    </span>
    <ChevronRight className="mr-3 size-7 flex-none" strokeWidth={2.75} />
  </span>
);
const Tile = ({ img, name, tag, on, faces = [], bg, pos = "50% 50%" }) => (
  <span className="relative w-[70px] flex-none text-center">
    <span className="relative block h-[98px] overflow-hidden rounded-[4px] bg-card" style={bg ? { background: bg } : undefined}>
      {img && <img src={`art/${img}.webp`} alt="" className="absolute inset-0 size-full object-cover" style={{ objectPosition: pos }} />}
      {img && <span className="absolute inset-0 bg-[linear-gradient(180deg,transparent_30%,rgba(6,8,12,.85))]" />}
      <b className={`type-caption absolute inset-x-1 ${img ? "bottom-2" : "top-1/2 -translate-y-1/2 italic"} leading-[.95]`} style={{ fontSize: img ? 14 : 24, whiteSpace: "pre-line" }}>
        {name}
      </b>
      {!on && <span className="absolute inset-0 bg-[#0a0d13]/40" />}
      {on && tag && <span className="absolute inset-x-0 top-0 h-[3px] bg-white" />}
    </span>
    {faces.length > 0 && (
      <span className="absolute bottom-[21px] right-[-5px] flex">
        <Stack ps={faces} size={26} round />
      </span>
    )}
    {tag && <span className={`mt-1.5 block whitespace-nowrap text-[12px] leading-tight ${on ? "font-bold text-white" : "font-semibold text-white/80"}`}>{tag}</span>}
  </span>
);
const AddTile = () => (
  <span className="w-[70px] flex-none text-center">
    <span className="grid h-[98px] place-items-center rounded-[4px] bg-white/[.13]">
      <Plus className="size-6" strokeWidth={2.5} />
    </span>
    <span className="mt-1.5 block text-[12px] font-semibold leading-tight text-white/80">Add</span>
  </span>
);
const NFL = "#2a5aa0";
const HomeBack = () => (
  <span className="absolute inset-0 -z-10 bg-[linear-gradient(100deg,#06080c_0_44%,#0a3038_60%,#062127)]">
    <span className="absolute inset-0 bg-[linear-gradient(180deg,transparent_36%,rgba(5,18,22,.96)_62%,#0b0e15)]" />
  </span>
);
const Says = ({ b, s }) => (
  <div className="px-4 pt-5">
    <b className="block text-[20px] font-bold leading-tight">{b}</b>
    <span className="mt-0.5 block text-row text-white/85">{s}</span>
  </div>
);
const Fifth = ({ left, b, s, door, go }) => (
  <div data-go={go} className="flex items-center gap-3 px-4 pt-4">
    {left}
    <span className="min-w-0 flex-1">
      <b className="block text-row font-bold">{b}</b>
      <span className="block text-body-small text-white/80">{s}</span>
    </span>
    {door && <ChevronRight className="size-5 text-white/80" />}
  </div>
);
const HomeToday = () => (
  <Phone id="home-today" bg="bg-[#06080c]">
    <HomeBack />
    <HomeTop me="dad" couch="The Sunday Couch" games />
    <div className="px-4 pt-[82px]">
      <h1 className="type-title text-[94px]">NFL</h1>
      <span className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-[3px] bg-white/[.24] px-3 text-row font-bold">
        Go to NFL
        <ChevronRight className="size-4" />
      </span>
    </div>
    <div className="mt-3 flex flex-col gap-1">
      <Strip a="HOU" h="PHI" time="8:15 PM" />
      <Strip a="GB" h="CHI" time="Fri 1 PM" dim={0.35} />
    </div>
    <Says b="16 games, from 8:15 PM" s="Week 16" />
    <div className="px-4 pt-3">
      <Bar title="Make your picks" line="Week 16, by 8:15 PM tonight" />
    </div>
    <Fifth left={<Stack ps={["riley", "jo"]} size={36} round />} b="Riley and Nell follow it too" s="4 of you on the couch" />
    <div className="flex gap-2 px-4 pt-4">
      <Tile name="NFL" tag="Tonight" on bg={NFL} />
      <Tile img="survivor" name={"Survivor\n51"} tag="13 episodes" faces={["riley", "jo"]} pos="62% 50%" />
      <Tile img="below-deck" name={"Below\nDeck"} tag="Mon 8 PM" faces={["sam"]} pos="30% 50%" />
      <Tile img="challenge" name={"The\nChallenge"} tag="14 episodes" faces={["riley"]} pos="60% 40%" />
      <Tile img="traitors" name={"The\nTraitors"} tag="12 episodes" faces={["jo"]} />
    </div>
  </Phone>
);
const HomeDay1 = ({ pick = "PHI", x = "" }) => (
  <Phone id={`home-day1${x}`} bg="bg-[#06080c]">
    <HomeBack />
    <HomeTop me="dad" />
    <div className="px-4 pt-[92px]">
      <h1 className="type-title whitespace-nowrap text-[60px]">Week 16 picks</h1>
    </div>
    <div className="mt-6 flex flex-col gap-1">
      <Strip a="HOU" h="PHI" time="8:15 PM" yours={pick} />
      <Strip a="GB" h="CHI" time="Fri 1 PM" dim={0.2} />
      <Strip a="BUF" h="DEN" time="Fri 4:30 PM" dim={0.45} />
    </div>
    <Says b={`You said ${team[pick][0]} tonight`} s="15 more to pick" />
    <div className="px-4 pt-3">
      <Bar title="Make your picks" line="The next one locks Friday, 1 PM" go="ask-riley" />
    </div>
    <Fifth left={<Stack ps={["riley", "jo", "sam"]} size={36} round />} b="Riley, Nell and Sam are in it" s="4 of you playing" />
    <div className="flex gap-2 px-4 pt-4">
      <Tile name="NFL" tag="Tonight" on bg={NFL} />
      <AddTile />
    </div>
  </Phone>
);
const HomeNext = () => (
  <Phone id="home-next" bg="bg-[#06080c]">
    <HomeBack />
    <HomeTop me="dad" />
    <div className="px-4 pt-[92px]">
      <h1 className="type-title whitespace-nowrap text-[60px]">Week 17 picks</h1>
    </div>
    <div className="mt-6 flex flex-col gap-1">
      <Strip a="DAL" h="WSH" time="Thu 8:15 PM" />
      <Strip a="BAL" h="CIN" time="Sun 1 PM" dim={0.2} />
      <Strip a="KC" h="LAC" time="Sun 4:25 PM" dim={0.45} />
    </div>
    <Says b="11 of 16 last week" s="1st of 5, one ahead of Riley" />
    <div className="px-4 pt-3">
      <Bar title="Make your picks" line="Week 17, by 8:15 PM Thursday" />
    </div>
    <Fifth
      door
      left={
        <span className="grid size-9 flex-none place-items-center rounded-full bg-white/[.17]">
          <Sofa className="size-5" />
        </span>
      }
      b="Start a couch of your own"
      s="Your shows, with your people"
    />
    <div className="flex gap-2 px-4 pt-4">
      <Tile name="NFL" tag="Thu 8:15 PM" on bg={NFL} />
      <AddTile />
    </div>
  </Phone>
);

// ---------- 4. on the couch by mistake ----------
const CouchBehind = () => (
  <>
    <HomeBack />
    <HomeTop me="riley" couch="The Sunday Couch" games />
    <div className="px-4 pt-[82px]">
      <h1 className="type-title text-[94px]">NFL</h1>
    </div>
    <div className="mt-14 flex flex-col gap-1">
      <Strip a="HOU" h="PHI" time="8:15 PM" />
      <Strip a="GB" h="CHI" time="Fri 1 PM" dim={0.35} />
    </div>
  </>
);
const NflTile = ({ w = 56, h = 40, px = 18 }) => (
  <span className="type-caption grid flex-none place-items-center rounded-[3px] italic" style={{ width: w, height: h, fontSize: px, background: NFL }}>
    NFL
  </span>
);
const Lou = () => (
  <span className="flex items-center gap-3">
    <Face p="lou" size={36} />
    Lou
  </span>
);
const LouSheet = () => (
  <Phone id="lou-sheet">
    <CouchBehind />
    <Sheet title={<Lou />} sub="On the couch since this afternoon">
      <div className="flex min-h-[64px] items-center gap-3 pb-1">
        <NflTile />
        <span>
          <b className="type-row block">NFL</b>
          <span className="block text-detail text-muted-foreground">Playing Week 16 picks</span>
        </span>
      </div>
      <div className="mt-3 rounded-[4px] bg-background">
        <Row icon={Gamepad2} title="Just this game" line="Keeps the picks, and comes off the couch" go="lou-ask" />
      </div>
      <p className="mt-4 text-detail leading-snug text-muted-foreground">Only what Lou shares. A show watched privately never shows here.</p>
    </Sheet>
  </Phone>
);
const Gone = ({ icon: I, children }) => (
  <li className="flex items-center gap-3 border-t border-border px-3.5 py-2.5 text-row first:border-t-0">
    <I className="size-5 flex-none text-muted-foreground" />
    <span className="flex-1">{children}</span>
  </li>
);
const LouAsk = () => (
  <Phone id="lou-ask">
    <CouchBehind />
    <Sheet title={<Lou />} sub="Just this game?">
      <p className="type-head mb-2">Lou keeps</p>
      <div className="flex min-h-[56px] items-center gap-3 rounded-[4px] bg-background px-3.5">
        <NflTile w={44} h={32} px={15} />
        <b className="type-row flex-1">The weekly picks</b>
      </div>
      <p className="type-head mb-2 mt-5">And stops seeing</p>
      <ul className="rounded-[4px] bg-background">
        <Gone icon={MessageCircle}>The couch&rsquo;s Chat</Gone>
        <Gone icon={Tv}>What you all watch, and how far you are</Gone>
        <Gone icon={Gamepad2}>Your 6 other games</Gone>
      </ul>
      <div className="mt-5 grid grid-cols-2 gap-2.5">
        <Btn className="h-[50px] whitespace-nowrap px-2">Keep on the couch</Btn>
        <Btn className="h-[50px]">Just this game</Btn>
      </div>
      <p className="mt-3 text-center text-body-small text-muted-foreground">Nobody gets a message about it.</p>
    </Sheet>
  </Phone>
);

// ---------- 5. the coworker ----------
const Cast = ({ ps, size = 26 }) => (
  <span className="flex gap-[3px]">
    {ps.map((p) => (
      <img key={p} src={`cast/${p}.webp`} alt="" className="rounded-[2px] object-cover object-top" style={{ width: size, height: size }} />
    ))}
  </span>
);
const teams = { riley: ["devin", "ana", "rob", "jelly", "mike"], jo: ["eric", "maggie", "thien_an", "devin", "ori"], theo: ["cristian", "jelly", "sharonda", "lewis", "ana"], sam: ["mike", "linnea", "rob", "ori", "eric"] };
const Standing = ({ n, p, you, pts, ep }) => (
  <div className={`flex min-h-[62px] items-center gap-3 border-t border-border px-3 ${you ? "bg-[linear-gradient(90deg,rgba(243,246,251,.14),rgba(243,246,251,.03))] shadow-[inset_0_2px_0_var(--foreground)]" : ""}`}>
    <span className={`type-num w-5 text-num ${you ? "" : "text-muted-foreground"}`}>{n}</span>
    <Face p={p} size={34} />
    <span className="min-w-0 flex-1">
      <b className="type-row flex items-baseline gap-2">
        {you ? "You" : who[p].name}
        <span className="text-detail font-normal text-muted-foreground">{ep}</span>
      </b>
      <span className="mt-1 block">
        <Cast ps={teams[p]} size={24} />
      </span>
    </span>
    <b className="type-num text-num">{pts}</b>
  </div>
);
const LeagueTop = ({ back }) => (
  <>
    <span className="absolute inset-x-0 top-0 -z-10 h-[214px] overflow-hidden">
      <img src="art/survivor.webp" alt="" className="size-full object-cover" style={{ objectPosition: "58% 60%" }} />
      <span className="absolute inset-0 bg-[linear-gradient(180deg,rgba(11,14,21,.45),rgba(11,14,21,.15)_40%,rgba(11,14,21,.8)_82%,var(--background))]" />
    </span>
    <div className="flex items-center justify-between px-4 pt-4 text-row font-semibold">
      <span className="flex h-9 items-center gap-1 rounded-[3px] bg-[rgba(11,14,21,.72)] pl-1.5 pr-3">
        <ChevronLeft className="size-5" />
        {back}
      </span>
      <span className="grid h-9 w-11 place-items-center rounded-[3px] bg-[rgba(11,14,21,.72)] text-[20px] leading-none">···</span>
    </div>
    <div className="px-4 pt-[62px]">
      <h1 className="type-title text-[46px]">Lineup League</h1>
      <p className="mt-2 text-row font-semibold text-foreground/85">Survivor 51</p>
    </div>
  </>
);
const TabBar = ({ on, tabs }) => (
  <div className="absolute inset-x-0 bottom-0 z-[5] grid h-[62px] border-t border-border bg-panel-menu" style={{ gridTemplateColumns: `repeat(${tabs.length},1fr)` }}>
    {tabs.map(([t, I]) => (
      <span key={t} className={`relative flex flex-col items-center justify-center gap-1 text-[11px] font-bold ${t === on ? "text-chyron-line" : "text-muted-foreground"}`}>
        {t === on && <span className="absolute inset-x-6 top-0 h-[2px] bg-chyron-line" />}
        <I className="size-5" />
        {t}
      </span>
    ))}
  </div>
);
const Table = ({ me }) => (
  <div className="mx-4 mt-5 overflow-hidden rounded-[4px] bg-card">
    <Standing n={1} p="riley" you={me === "riley"} pts={me === "riley" ? "26.5" : "22"} ep={me === "riley" ? "" : "on Episode 7"} />
    <Standing n={2} p="jo" pts="21" ep="on Episode 6" />
    <Standing n={3} p="theo" you={me === "theo"} pts="18" ep={me === "theo" ? "" : "on Episode 6"} />
    <Standing n={4} p="sam" pts="16.5" ep="on Episode 6" />
  </div>
);
const TheoGame = () => (
  <Phone id="theo-game">
    <LeagueTop back="Home" />
    <div className="mx-4 mt-6 overflow-hidden rounded-[4px] bg-card p-3 outline-1 -outline-offset-1 outline-edge">
      <p className="mb-2.5 text-body-small">
        <b>Episode 6</b> <span className="text-muted-foreground">· before you watch it</span>
      </p>
      <Btn tone="must">Set your lineup</Btn>
    </div>
    <Table me="theo" />
    <TabBar on="Games" tabs={[["Tonight", Tv], ["Episodes", ListOrdered], ["Games", Gamepad2], ["Castaways", Users]]} />
  </Phone>
);
const bars = [3, 5, 1.5, 6, 2.5];
const TheoSeen = () => (
  <Phone id="theo-seen">
    <LeagueTop back="Games" />
    <Table me="riley" />
    <Sheet
      title={
        <span className="flex items-center gap-3">
          <Face p="theo" size={36} />
          Theo
        </span>
      }
      sub="You invited him"
    >
      <div className="flex items-end justify-between rounded-[4px] bg-background px-3.5 pb-3 pt-4">
        <span>
          <b className="type-score block text-[40px]">18</b>
          <span className="mt-1.5 block text-body-small text-muted-foreground">3rd of 4</span>
        </span>
        <span className="flex items-end gap-2">
          {bars.map((b, i) => (
            <span key={i} className="flex w-[28px] flex-col items-center gap-1">
              <b className="type-num text-detail">{b}</b>
              <i className="block w-full rounded-t-[2px] bg-foreground/80" style={{ height: b * 7 }} />
              <span className="text-badge text-muted-foreground">Ep {i + 1}</span>
            </span>
          ))}
        </span>
      </div>
      <div className="mt-3 rounded-[4px] bg-background px-3.5 py-3">
        <Cast ps={teams.theo} size={58} />
      </div>
      <div className="mt-3 rounded-[4px] bg-background">
        <Row icon={UserPlus} title="Invite to the couch" />
      </div>
    </Sheet>
  </Phone>
);

// ---------- 6. the week's over ----------
const Empty = ({ size = 56 }) => (
  <span className="grid flex-none place-items-center rounded-[3px] bg-secondary text-muted-foreground outline-1 -outline-offset-1 outline-edge" style={{ width: size, height: size }}>
    <Plus className="size-6" />
  </span>
);
const Place = ({ n, p, right, you }) => (
  <div className={`flex min-h-[52px] items-center gap-3 border-t border-border px-3 first:border-t-0 ${you ? "bg-foreground/[.08] shadow-[inset_0_2px_0_var(--foreground)]" : ""}`}>
    <span className={`type-num w-5 text-num ${n === 1 ? "text-good" : "text-muted-foreground"}`}>{n}</span>
    <Face p={p} size={30} />
    <b className="type-row flex-1">{you ? "You" : who[p].name}</b>
    <span className="text-body-small text-muted-foreground">
      <b className="type-num text-num text-foreground">{right}</b> of 16
    </span>
  </div>
);
const AskRiley = () => (
  <Phone id="ask-riley">
    <Week n={16} mine="Final" left="Monday night’s in" back="Games" />
    <div className="mx-4 mt-4 overflow-hidden rounded-[4px] bg-card">
      <Place n={1} p="dad" right={11} />
      <Place n={2} p="riley" right={10} you />
      <Place n={3} p="jo" right={9} />
      <Place n={4} p="lou" right={8} />
      <Place n={5} p="sam" right={7} />
    </div>
    <div className="mx-4 mt-5 rounded-[4px] bg-card p-4">
      <span className="flex items-center gap-2">
        <Face p="riley" size={56} />
        <Face p="jo" size={56} />
        <Face p="sam" size={56} />
        <Empty />
      </span>
      <p className="mt-4 text-[22px] font-extrabold leading-[1.15] tracking-[-0.01em]">
        Dad made every pick.
        <br />
        Invite him to the couch?
      </p>
      <Btn tone="must" className="mt-4" go="dad-seat">
        Invite him
      </Btn>
      <p data-go="home-next" className="type-row pt-4 text-center text-muted-foreground">Just the picks</p>
    </div>
  </Phone>
);
const DadSeat = () => (
  <Phone id="dad-seat" bg="bg-[#06080c]">
    <HomeBack />
    <HomeTop me="dad" />
    <div className="px-4 pt-[108px]">
      <h1 className="type-title text-[62px]">Riley saved you a seat</h1>
      <span className="mt-6 flex items-center gap-2">
        <Face p="riley" size={64} />
        <Face p="jo" size={64} />
        <Face p="sam" size={64} />
        <span className="ml-1 rounded-[3px] leading-none outline-2 outline-offset-2 outline-white">
          <Face p="dad" size={64} className="block" />
        </span>
      </span>
      <p className="mt-5 text-[20px] font-bold">The Sunday Couch</p>
      <p className="mt-0.5 text-row text-white/85">What they&rsquo;re watching. They&rsquo;d see yours too.</p>
      <span className="mt-3 flex gap-2">
        <Tile img="survivor" name={"Survivor\n51"} on pos="62% 50%" />
        <Tile img="below-deck" name={"Below\nDeck"} on pos="30% 50%" />
        <Tile img="challenge" name={"The\nChallenge"} on pos="60% 40%" />
        <Tile img="traitors" name={"The\nTraitors"} on />
      </span>
      <Btn tone="must" className="mt-7 h-14 text-body" go="home-today">
        Join them
      </Btn>
      <p data-go="home-next" className="type-row pt-4 text-center text-white/85">Just the picks, thanks</p>
    </div>
  </Phone>
);

// ---------- 7. a party ----------
const Mark = ({ k, size = 30 }) => (
  <span className="type-caption grid flex-none place-items-center rounded-[3px] text-white [clip-path:polygon(0_0,100%_0,100%_68%,76%_100%,0_100%)]" style={{ width: size, height: size, fontSize: size * 0.4, background: k === "DEN" ? "#fb4f14" : "#000", boxShadow: "inset 0 0 0 1px rgba(255,255,255,.35)" }}>
    {k}
  </span>
);
const RoundX = () => (
  <span className="grid size-11 flex-none place-items-center rounded-full bg-card">
    <X className="size-5" />
  </span>
);
const Say = ({ children }) => (
  <div className="absolute inset-x-0 bottom-0 border-t border-border bg-[#080a10] px-3 pb-2.5 pt-2">
    <span className="flex h-12 items-center rounded-full bg-card pl-4 text-body text-muted-foreground">{children}</span>
  </div>
);
const Line = ({ p, t }) => (
  <div className="flex gap-2.5">
    <Face p={p} size={34} />
    <span>
      <b className="block text-row font-bold leading-tight" style={{ color: `color-mix(in oklab, ${who[p].c} 80%, white)` }}>
        {who[p].name}
      </b>
      <span className="text-body leading-snug">{t}</span>
    </span>
  </div>
);
const Chips = ({ items }) => (
  <div className="mx-4 mt-2 flex overflow-hidden rounded-[3px] bg-card">
    {items.map(([t, v, on]) => (
      <span key={t} className={`min-w-0 flex-1 border-l border-border px-2.5 py-2 first:border-l-0 ${on ? "chosen" : ""}`}>
        <span className="block truncate text-badge font-bold text-muted-foreground">{t}</span>
        <b className="type-num mt-1 block text-[19px]">{v}</b>
      </span>
    ))}
  </div>
);
const Rule = ({ children }) => (
  <div className="flex items-center gap-3 px-4 text-detail text-muted-foreground">
    <i className="h-px flex-1 bg-border" />
    {children}
    <i className="h-px flex-1 bg-border" />
  </div>
);
const WaParty = () => (
  <Phone id="wa-party" bg="bg-[#080a10]">
    <div className="flex items-center gap-2.5 px-4 pt-3">
      <RoundX />
      <Mark k="DEN" />
      <b className="type-caption text-[19px]">at</b>
      <Mark k="LV" />
      <span className="ml-auto text-right">
        <b className="type-num block text-num">4:25 PM</b>
        <span className="block text-body-small text-muted-foreground">in 12 minutes</span>
      </span>
    </div>
    <div className="mx-4 mt-3 flex h-[60px] items-center gap-2.5 rounded-[3px] bg-card pl-3 pr-2">
      <Stack ps={["riley", "jo", "sam"]} size={30} />
      <b className="text-row">3 here</b>
      <span data-go="party-lobby" className="ml-auto flex h-11 items-center gap-2 rounded-[3px] bg-white/[.17] px-3.5 text-row font-bold">
        <PartyPopper className="size-[18px]" />
        Throw a party
      </span>
    </div>
    <Chips items={[["Week 17 picks", "2nd", true], ["Betting pool", "1st"], ["Questions", "At kickoff"]]} />
    <div className="mx-4 mt-2 rounded-[3px] bg-card p-3">
      <Game a="DEN" h="LV" time="4:25" net="CBS" yours="DEN" away={["riley*", "jo"]} home={["dad", "sam", "lou"]} says={{ DEN: "12W3L · 78%", LV: "3W12L · 22%" }} />
    </div>
    <div className="pt-5">
      <Rule>Before the game</Rule>
    </div>
    <div className="flex flex-col gap-4 px-4 pt-4">
      <Line p="jo" t="Mo, Bea and Kit want in on this one" />
      <Line p="sam" t="Gran and Ivy too. They’re new to it" />
      <Line p="riley" t="Hang on, I’ll throw a party" />
    </div>
    <Say>Say something</Say>
  </Phone>
);
const Fields = () => (
  <span className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,#26282b,#17191b_60%,#0c0d0f)]">
    <span className="absolute inset-y-0 left-0 w-[58%] bg-[linear-gradient(180deg,#6e1c0b,#9c1c06_34%,#7a0f04_60%,#2b0705)] [clip-path:polygon(0_0,100%_0,76%_100%,0_100%)]" />
  </span>
);
const Turn = ({ l, v }) => (
  <span className="flex h-[52px] flex-1 items-center justify-between rounded-[3px] bg-white/[.16] pl-3 pr-2">
    <span>
      <span className="block text-detail text-white/80">{l}</span>
      <b className="block text-body-small leading-tight">{v}</b>
    </span>
    <ChevronsUpDown className="size-4 text-white/80" />
  </span>
);
const Pet = ({ p, x, y, s = 62, you, name = true }) => (
  <span className="absolute text-center" style={{ left: x, top: y, width: s }}>
    <span className={`block leading-none ${you ? "rounded-[3px] outline-[3px] outline-white" : ""}`}>
      <Face p={p} size={s} className="block" />
    </span>
    {name && <b className="mt-1.5 block text-detail leading-none">{you ? "You" : who[p].name}</b>}
  </span>
);
const PartyLobby = () => (
  <Phone id="party-lobby" bg="bg-[#06080c]">
    <Fields />
    <div className="flex items-center gap-2.5 px-4 pt-3">
      <Face p="riley" size={30} />
      <b className="flex-1 text-body">Riley&rsquo;s party</b>
      <span className="grid size-10 place-items-center rounded-full bg-[#06080c]/55">
        <Settings2 className="size-5" />
      </span>
      <span className="grid size-10 place-items-center rounded-full bg-[#06080c]/55">
        <X className="size-5" />
      </span>
    </div>
    <p className="flex items-center justify-between px-4 pt-2 text-row font-bold text-white/90">
      Go to gameyourshow.com/play and enter
      <Eye className="size-5" />
    </p>
    <b className="type-score block px-3.5 text-[84px] tracking-[.02em]" style={{ lineHeight: 1.02 }}>
      KQRM
    </b>
    <div className="mt-2 flex gap-1.5 px-4">
      <Turn l="New people" v="Can join" />
      <Turn l="New people" v="Can type" />
    </div>
    <p className="flex items-baseline justify-between px-4 pt-3 text-body font-bold">
      <span className="flex items-baseline gap-1.5">
        <b className="type-num text-[26px]">8</b>here
        <ChevronDown className="size-4 self-center" />
      </span>
      <span className="text-body-small font-semibold text-white/85">Nell and Sam came with you</span>
    </p>
    <div className="relative mt-2 h-[214px]">
      <Pet p="riley" x={16} y={118} you />
      <Pet p="jo" x={90} y={118} />
      <Pet p="sam" x={164} y={118} />
      <Pet p="mo" x={238} y={118} />
      <Pet p="gran" x={312} y={118} />
      <Pet p="bea" x={90} y={56} name={false} />
      <Pet p="kit" x={164} y={56} name={false} />
      <Pet p="ivy" x={312} y={56} name={false} />
      <span className="absolute right-4 top-[14px] z-[2] flex items-center gap-2 whitespace-nowrap rounded-[3px] bg-plate px-2 py-1.5 text-body-small font-bold">
        <Face p="gran" size={20} />
        I&rsquo;m in!
      </span>
    </div>
    <div className="mx-3 bg-[#0b1018]">
      <span className="block h-[4px] w-1/3 bg-white" />
      <p className="flex items-center justify-between px-3.5 pb-2 pt-2.5">
        <b className="text-[18px] font-extrabold">Who wins?</b>
        <span className="text-body-small font-semibold text-muted-foreground">Your picks, 1 of 3</span>
      </p>
      <div className="grid h-[52px] grid-cols-2 gap-[3px]">
        <span className="type-caption flex items-center bg-[#182033] pl-3.5 text-[21px] shadow-[inset_4px_0_0_#fb4f14]">Broncos</span>
        <span className="type-caption flex items-center justify-end bg-[#182033] pr-3.5 text-[21px] shadow-[inset_-4px_0_0_#a5acaf]">Raiders</span>
      </div>
    </div>
    <div className="mt-3 flex gap-1.5 px-4">
      <span className="flex h-[62px] w-[136px] flex-none flex-col justify-center bg-white/[.24] pl-4 [clip-path:polygon(0_0,100%_0,calc(100%-13px)_100%,0_100%)]">
        <b className="type-caption text-[23px]">Send code</b>
        <span className="mt-1 text-detail font-semibold text-white/85">To friends</span>
      </span>
      <span data-go="ask-couch" className="relative flex h-[62px] flex-1 items-center bg-chyron pl-4 text-chyron-foreground [clip-path:polygon(0_0,100%_0,calc(100%-13px)_100%,0_100%)]">
        <span>
          <b className="type-caption block text-[23px]">Start it</b>
          <span className="mt-1 block text-detail font-semibold opacity-80">All 8 of you</span>
        </span>
        <ChevronRight className="absolute right-5 size-7" strokeWidth={2.75} />
      </span>
    </div>
    <div className="absolute inset-x-4 bottom-3 flex h-12 items-center rounded-full bg-[#06080c]/65 pl-4 text-body text-white/80 outline-1 -outline-offset-1 outline-white/45">Say something to all 8</div>
  </Phone>
);
const Coin = ({ n, c, on }) => (
  <span className={`type-num relative grid place-items-center rounded-full text-[#121018] ${on ? "size-9 text-[15px] outline-2 outline-offset-2 outline-white" : "size-7 text-[13px]"}`} style={{ background: `repeating-conic-gradient(#f3f6fb 0 20deg, ${c} 20deg 45deg)` }}>
    <i className="absolute inset-[4px] rounded-full" style={{ background: `color-mix(in oklab, ${c} 82%, white)` }} />
    <span className="relative">{n}</span>
  </span>
);
const Asked = ({ id, me, chips, say }) => (
  <Phone id={id} bg="bg-[#080a10]">
    <div className="flex items-center gap-2.5 px-4 pt-3">
      <RoundX />
      <Mark k="DEN" />
      <b className="type-num text-[26px]">0</b>
      <b className="type-num ml-2 text-[26px]">0</b>
      <Mark k="LV" />
      <span className="ml-auto text-right">
        <b className="type-caption block text-[17px]">1st · 15:00</b>
        <b className="type-num mt-1 inline-block text-row underline underline-offset-[3px]">KQRM</b>
      </span>
    </div>
    {chips}
    <div className="mx-4 mt-2 flex h-[52px] items-center gap-2.5 rounded-[3px] bg-card px-3">
      <Face p={me} size={32} className="outline-2 outline-offset-1 outline-white" />
      <b className="type-num text-[22px]">200</b>
      <span className="text-body text-muted-foreground">points, 8 playing</span>
      <ChevronRight className="ml-auto size-4 text-muted-foreground" />
    </div>
    <img src="art/field.webp" alt="" className="mt-1.5 block w-full" />
    <div className="ml-3 mr-7 bg-plate p-3 [clip-path:polygon(0_0,100%_0,calc(100%-12px)_100%,0_100%)]">
      <div className="flex gap-2.5">
        <span className="relative h-10 w-[42px] flex-none">
          <Mark k="DEN" size={27} />
          <span className="absolute left-3.5 top-3.5">
            <Mark k="LV" size={27} />
          </span>
        </span>
        <span>
          <span className="block text-detail text-muted-foreground">No points yet, both teams together</span>
          <b className="mt-0.5 block text-[18px] font-extrabold leading-tight">
            Do they get to <i className="type-num">10</i> by the end of the 1st quarter?
          </b>
        </span>
      </div>
      <div className="mr-3 mt-3 grid h-[52px] grid-cols-2 gap-1.5">
        {[["Yes", 22], ["No", 18]].map(([t, n]) => (
          <span key={t} className="flex items-center justify-between px-3 outline-1 -outline-offset-1 outline-edge">
            <b className="text-row">{t}</b>
            <span className="text-detail text-muted-foreground">
              wins <b className="text-foreground">{n}</b>
            </span>
          </span>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-3 pl-1">
        <Coin n={10} c="#5089c9" />
        <Coin n={20} c="#a76bb0" on />
        <Coin n={40} c="#f2804b" />
      </div>
    </div>
    <div className="flex flex-col gap-3.5 px-4 pt-5">{say}</div>
    <Say>Say something to all 8</Say>
  </Phone>
);
const talk = (
  <>
    <Line p="gran" t="Are we the orange ones?" />
    <Line p="jo" t="We are, Gran" />
  </>
);
const AskCouch = () => <Asked id="ask-couch" me="jo" say={talk} chips={<Chips items={[["Week 17 picks", "3rd"], ["Betting pool", "2nd"], ["This party", "200", true]]} />} />;
const AskGuest = () => <Asked id="ask-guest" me="mo" say={talk} chips={null} />;

/** The same, had he said Texans: only for the page to tap through. */
const HOU = { pick: "HOU", x: "-hou" };
export const OTHERS = [() => <NameAfter {...HOU} />, () => <InAfter {...HOU} />, () => <HomeDay1 {...HOU} />];
export const SCREENS = [SendToday, SendAfter, SendOn, LinkToday, LinkAfter, NameAfter, InAfter, HomeToday, HomeDay1, HomeNext, LouSheet, LouAsk, TheoGame, TheoSeen, AskRiley, DadSeat, WaParty, PartyLobby, AskCouch, AskGuest];
export const All = () => (
  <main className="flex flex-wrap gap-6 p-6">
    {[...SCREENS, ...OTHERS].map((S, i) => (
      <S key={i} />
    ))}
  </main>
);
