"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { changePassword, requestPasswordReset } from "@/lib/auth-client";
import { colourName, colourOf, pictureUrl } from "@/lib/people";
import { dealtFace, faceSeed, ownFace } from "@/lib/faces";
import { profileApi, useAfterProfile, useProfile } from "../data";
import type { Worn } from "../face-maker/maker";
import { FacePage } from "../face-maker/page";
import { useMe } from "../session";
import { useAction } from "../ui/busy";
import { Avatar } from "../ui/bars";
import { Btn } from "../ui/parts";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import { isName, NO_NAME, usernamesFor } from "../way-in";
import { Field } from "../welcome/account";
import { Segmented } from "./controls";

// Settings' sheets (docs/PLAN-new-design.md step 15 part 1; the mock's settings.js and its profile's Edit): your profile (your
// name, face, colour and picture), Change password, Report a problem, How each game works.

/**
 * Edit your profile (your page's card): your face, on a page of its own (../face-maker), and your name (the one your couch sees, as short as you like; what you sign in with is
 * made from it, and said). The face saves with its page's button; the name with its own, since what you'd sign in with may be somebody's already, and it renames
 * your seat in every game you play.
 */
export function ProfileSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const me = useMe();
  const { data: p } = useProfile(open);
  const after = useAfterProfile();
  const router = useRouter();
  const [draft, setDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState<"name" | "face" | null>(null);
  const [making, setMaking] = useState(false);
  const [unkept, setUnkept] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const name = draft ?? p?.name ?? "";
  const changed = !!p && name.trim() !== p.name;
  // What they'd sign in as: as they do now where the name still fits it, else made from the new one, and the next where somebody has that.
  const signIn = p?.account.username ?? null;
  const [taken, setTaken] = useState<string | null>(null);
  const tint = colourName(colourOf(me.id, p?.colour));
  const logins = useMemo(() => (isName(name) ? usernamesFor(name, tint) : []), [name, tint]);
  // (sam_owl, and sam_rose from when they were in rose, are still Sam's.)
  const login = (signIn && signIn.replace(/_[a-z]+\d*$/, "") === logins[0] ? signIn : [signIn, taken].find((u) => !!u && logins.includes(u))) ?? logins[0] ?? null;

  const saveName = async () => {
    if (!login) return setError(NO_NAME);
    setBusy("name");
    setError(null);
    try {
      const out = await profileApi.save({ name: name.trim(), username: login });
      await after(out);
      setDraft(null);
      // The signed-in layout says your name too (the hub's top, the profile sheet's title).
      router.refresh();
      // (Its first word: lib/server/person-name.ts.)
      toast(`Saved: your couch sees you as ${out.name.split(" ")[0]}`);
    } catch (e) {
      const next = logins[logins.indexOf(login) + 1];
      if ((e as { status?: number }).status === 409 && next) {
        setTaken(next);
        setError(`There’s a ${login} here already, so you’d sign in as ${next}. Tap again if that’s fine.`);
      } else setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  /** What the page came back with. A photo that was there already is left as it is, with the color; the face you drew takes a photo's place. */
  const wear = async (w: Worn) => {
    if (!p || busy) return;
    const was = { face: p.face, colour: p.colour };
    setBusy("face");
    setUnkept(null);
    try {
      const kept = !!w.photo && !w.photo.blob;
      const saved = await profileApi.save({ colour: w.colour, ...(!kept && { face: ownFace(w.code) }) });
      // (After the face: keeping one takes away the photo there was.)
      if (w.photo?.blob) await profileApi.picture(w.photo.blob);
      await after(w.photo?.blob ? undefined : saved);
      setMaking(false);
      // (A photo that went can't come back, so there's no Undo that says it can.)
      toast(w.photo?.blob ? "Saved: your photo" : "Saved: your face", p.picture != null || w.photo ? {} : { undo: async () => void (await after(await profileApi.save(was))) });
    } catch (e) {
      setUnkept((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  // Yours as the profile read has it, else as the signed-in layout read it (release 1.3).
  const own = p ?? me.face ?? null;
  const seed = p ? faceSeed(me.id, p.drawn) : null;
  const start: Worn | null = !p ? null : { code: seed ?? dealtFace(me.id), colour: colourOf(me.id, p.colour), photo: p.picture != null ? { url: pictureUrl(me.id, p.picture) } : null };
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Your profile"
      // A site admin acting as them (the desk's Act as them; the Viewing as bar above says whose) changes what their couch sees, each change
      // a line in their desk History.
      subtitle={me.impersonating ? "Changes go in their desk History" : "What your couch sees of you"}
      foot={
        <Btn wide data-profile-done onClick={() => onOpenChange(false)}>
          Done
        </Btn>
      }
    >
      <div data-profile-sheet className="flex flex-col">
        <button type="button" data-your-face disabled={!start} onClick={() => setMaking(true)} className="nd-press flex min-h-[84px] items-center gap-4 rounded-[4px] bg-secondary p-2.5 pr-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground">
          <Avatar id={me.id} name={p?.name ?? me.name} size={64} colour={own ? colourOf(me.id, own.colour) : undefined} />
          <b className="min-w-0 flex-1 text-row font-bold">Your face</b>
          <ChevronRight className="size-6 flex-none text-muted-foreground" aria-hidden />
        </button>
        {start && <FacePage open={making} start={start} photo busy={busy === "face"} problem={unkept} onClose={() => (setMaking(false), setUnkept(null))} onDone={(w) => void wear(w)} />}

        <div className="mt-5">
          <Field
            id="profile-name"
            label="Your name"
            value={name}
            onChange={(e) => {
              setDraft(e.target.value);
              setError(null);
            }}
            autoComplete="given-name"
            autoCapitalize="words"
            spellCheck={false}
            maxLength={20}
            aria-invalid={error ? true : undefined}
            aria-describedby="profile-name-note"
            disabled={!p}
          />
          {/* What it's for, and what they sign in with (the user, 2026-12-21: "it's not clear if 'your name' is also your sign in username, or if it's just
              display name"). Mo signs in as mo1. */}
          <p id="profile-name-note" data-profile-name-note className="mt-1.5 text-detail text-muted-foreground">
            {!signIn ? "Your couch sees it." : signIn === p?.name.toLowerCase() ? "Your couch sees it, and you sign in with it." : `Your couch sees it. You sign in as ${signIn}.`}
          </p>
          {error && (
            <p role="alert" data-profile-error className="mt-2 text-detail font-semibold text-destructive">
              {error}
            </p>
          )}
          {changed && (
            <Btn tone="ink" wide className="mt-3" data-profile-save disabled={busy === "name" || !name.trim()} action={saveName}>
              {busy === "name" ? "Saving…" : login && login !== signIn ? `Save · you'll sign in as ${login}` : "Save"}
            </Btn>
          )}
        </div>
      </div>
    </Sheet>
  );
}

/** Change password: the one you have, then the new one twice (Better Auth's changePassword; other phones stay signed in). */
export function PasswordSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { data: p } = useProfile(open);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const close = (o: boolean) => {
    if (!o) {
      setCurrent("");
      setNext("");
      setAgain("");
      setError(null);
    }
    onOpenChange(o);
  };
  const save = async () => {
    setError(null);
    if (next.length < 8) return setError("Make the new password at least 8 characters.");
    if (next !== again) return setError("The two new passwords don't match.");
    setBusy(true);
    try {
      const r = await changePassword({ currentPassword: current, newPassword: next });
      if (r.error) setError(r.error.code === "INVALID_PASSWORD" ? "That isn't your password now." : r.error.message || "Couldn't change it. Try again.");
      else {
        close(false);
        toast("Password changed");
      }
    } catch {
      setError("Couldn't reach the server. Try again.");
    } finally {
      setBusy(false);
    }
  };
  // Forgot it? (piece 5: signed in but without the password now, Change password was a dead end): with an email of your own on the
  // account, the sign-in page's reset link sent to it; else asked of the site admin, through Report a problem's route.
  const forgot = async () => {
    setBusy(true);
    try {
      const email = p?.account.email;
      if (email) {
        await requestPasswordReset({ email, redirectTo: "/reset-password" });
        toast(`Link sent to ${email.replace(/^(.).*(@.*)$/, "$1•••$2")}`);
      } else {
        const res = await fetch("/api/reports", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ type: "issue", message: "Asked for a new password: signed in, but forgot the one I have.", route: window.location.pathname, leagueId: null, leagueName: null, installed: false }),
        });
        if (!res.ok) throw new Error();
        toast("Asked. The site admin will get you a new one");
      }
      close(false);
    } catch {
      toast.quiet("Couldn't ask. Try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet open={open} onOpenChange={close} title="Change password" subtitle="At least 8 characters">
      <form
        data-password-sheet
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <div>
          <Field id="pw-current" label="Your password now" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
          <button type="button" data-password-forgot disabled={busy || !p} onClick={() => void forgot()} className="-mb-1 mt-1 min-h-11 text-body-small font-semibold underline underline-offset-[3px] disabled:opacity-60">
            {p?.account.email ? "Forgot it? Email me a link" : "Forgot it? Ask for a new one"}
          </button>
        </div>
        <Field id="pw-next" label="New password" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
        <Field id="pw-again" label="New password again" type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
        {error && (
          <p role="alert" className="text-detail font-semibold text-destructive">
            {error}
          </p>
        )}
        <Btn type="submit" tone="ink" wide disabled={busy || !current || !next || !again}>
          {busy ? "Saving…" : "Change password"}
        </Btn>
      </form>
    </Sheet>
  );
}

/** A first password, for an account that has none (a friend's letters, or Google): how they'd sign in on another phone. */
export function FirstPasswordSheet({ open, onOpenChange, username, onSaved }: { open: boolean; onOpenChange: (open: boolean) => void; username: string | null; onSaved: () => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { state, run } = useAction();
  const save = async () => {
    setError(null);
    const res = await fetch("/api/me/password", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password }) }).catch(() => null);
    if (!res?.ok) return setError(((await res?.json().catch(() => null)) as { error?: string } | null)?.error ?? "Couldn't reach the server. Try again.");
    setPassword("");
    onSaved();
    onOpenChange(false);
    toast("Password saved");
  };
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Choose a password" subtitle="To sign in on another phone">
      <form
        data-first-password
        className="flex flex-col gap-3 pb-1"
        onSubmit={(e) => {
          e.preventDefault();
          if (password) void run(save, { quiet: true });
        }}
      >
        {username && (
          <p className="text-body-small text-muted-foreground">
            You sign in as <b className="font-bold text-foreground">{username}</b>
          </p>
        )}
        <input type="text" name="username" autoComplete="username" value={username ?? ""} readOnly tabIndex={-1} aria-hidden className="sr-only" />
        <Field id="pw-first" label="A password" type="password" autoComplete="new-password" placeholder="8 characters or more" value={password} onChange={(e) => setPassword(e.target.value)} />
        <p role="alert" className="min-h-5 text-detail font-semibold text-live">
          {error}
        </p>
        <Btn type="submit" tone="ink" wide disabled={!password || state !== "idle"} aria-busy={state === "busy" || undefined}>
          {state === "busy" ? "Saving…" : "Save it"}
        </Btn>
      </form>
    </Sheet>
  );
}

/** Report a problem (the mock's Help; classic's report form): a problem or an idea, in your words, straight to us. */
export function ReportSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [type, setType] = useState<"issue" | "feature">("issue");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ type, message: text.trim(), route: window.location.pathname, leagueId: null, leagueName: null, installed: window.matchMedia("(display-mode: standalone)").matches }),
      });
      if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error || "Couldn't send it. Try again.");
      setText("");
      onOpenChange(false);
      toast("Sent. Thanks: we read every one");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Report a problem" subtitle="Goes straight to us">
      <div data-report-sheet className="flex flex-col gap-3">
        {/* One connected choice at 44px (the check: two separate 36px tiles). */}
        <Segmented<"issue" | "feature">
          label="What it is"
          options={[
            { id: "issue", title: "Something's wrong" },
            { id: "feature", title: "An idea" },
          ]}
          value={type}
          onPick={setType}
          attrs={(id) => ({ "data-report-type": id })}
        />
        <label className="block">
          <span className="sr-only">What happened</span>
          <textarea
            data-report-text
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={5}
            maxLength={4000}
            placeholder={type === "issue" ? "What happened, and where?" : "What would make it better?"}
            className="block w-full resize-y rounded-[3px] bg-background p-3 text-body leading-snug outline-1 -outline-offset-1 outline-input placeholder:text-muted-foreground focus:outline-2 focus:outline-foreground"
          />
        </label>
        {error && (
          <p role="alert" className="text-detail font-semibold text-destructive">
            {error}
          </p>
        )}
        <Btn tone="ink" wide data-report-send disabled={busy || !text.trim()} onClick={send}>
          {busy ? "Sending…" : "Send it"}
        </Btn>
      </div>
    </Sheet>
  );
}
