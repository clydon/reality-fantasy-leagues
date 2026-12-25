"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ImagePlus, Trash2 } from "lucide-react";
import { changePassword, requestPasswordReset } from "@/lib/auth-client";
import { colourOf, initialOf, PALETTE, pictureUrl } from "@/lib/people";
import { BUNCH, bunchFace, faceSeed } from "@/lib/faces";
import { faceUri } from "../ui/face-art";
import { profileApi, useAfterProfile, useProfile, type Profile } from "../data";
import { useMe } from "../session";
import { useAction } from "../ui/busy";
import { Btn } from "../ui/parts";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import { isName, NO_NAME, usernamesFor } from "../way-in";
import { Field } from "../welcome/account";
import { Ask, Segmented } from "./controls";

// Settings' sheets (docs/PLAN-new-design.md step 15 part 1; the mock's settings.js and its profile's Edit): your profile (your
// name, face, colour and picture), Change password, Report a problem, How each game works.

/** A face as you'd wear it: `pick` (a face choice, src/lib/faces.ts) drawn on your colour; your picture when `picture` is set.
 *  `pending`: your choice isn't in yet (release 1.3), so a quiet block, never the face your id makes. `offer`: a face on offer (the
 *  picker's, one being tried on), not the face you wear, so it isn't marked as yours (data-face-of: check-face-first-paint.js). */
function FaceTile({ id, name, colour, pick, picture, size, round = 4, pending = false, offer = false }: { id: string; name: string; colour: string; pick: string | null; picture?: number | null; size: number; round?: number; pending?: boolean; offer?: boolean }) {
  if (pending) return <span data-profile-face="pending" data-face-of={id} className="flex-none bg-secondary" style={{ width: size, height: size, borderRadius: round }} aria-hidden />;
  const seed = picture != null ? null : faceSeed(id, pick);
  return (
    <span
      data-profile-face={picture != null ? "picture" : seed ? "art" : "initial"}
      data-face-of={offer ? undefined : id}
      className="type-num relative grid flex-none place-items-center overflow-hidden text-[#121018]"
      style={{ width: size, height: size, borderRadius: round, fontSize: Math.round(size * 0.46), background: colour }}
      aria-hidden
    >
      {/* Under a picture, its colour alone while it loads. */}
      {!seed && picture == null && initialOf(name)}
      {seed && (
        // eslint-disable-next-line @next/next/no-img-element -- a face drawn here from its seed (a data URL), nothing fetched
        <img src={faceUri(seed)} alt="" draggable={false} className="absolute inset-0 size-full" />
      )}
      {picture != null && (
        // eslint-disable-next-line @next/next/no-img-element -- your own small picture, kept by the browser (?v=)
        <img src={pictureUrl(id, picture)} alt="" className="absolute inset-0 size-full object-cover" />
      )}
    </span>
  );
}

/**
 * Your face (BACKLOG 600; the user, 2026-12-20: "pick from the bunch as long as no one else on the couch has the same"; 2026-12-21: "If
 * there's only a set number of options make sure the UI doesn't repeat them"): your default animal first (Original: the one your id
 * picks, or the next free one near you), your initial, then every other animal, each once, all in one grid. An animal someone else on
 * one of your couches wears is theirs: dimmed, with their name, and a tap says whose. A tap only tries one on (the big face and the foot
 * show it as your couch will see it); Wear it saves, Keep mine puts yours back.
 */
function FacePicker({ me, name, colour, current, original, hasPicture, taken, trying, onTry }: { me: string; name: string; colour: string; current: string | null; original: string; hasPicture: boolean; taken: Profile["taken"]; trying: string | null | undefined; onTry: (face: string | null) => void }) {
  const whose = new Map(taken.map((t) => [t.face, t.name]));
  // An animal you picked that's also your Original is the Original tile (one tile each).
  const shown = trying !== undefined ? trying : hasPicture ? "picture" : current === original ? null : current;
  const tiles: { face: string | null; draw: string; label: string; caption?: string }[] = [
    { face: null, draw: original, label: `Your own animal, the ${original.slice(original.indexOf(":") + 1).replace("-", " ")}`, caption: "Original" },
    { face: "initial", draw: "initial", label: `Your initial, ${initialOf(name)}`, caption: "Initial" },
    ...BUNCH.map(bunchFace).filter((f) => f !== original).map((f) => ({ face: f, draw: f, label: `The ${f.slice(f.indexOf(":") + 1).replace("-", " ")}` })),
  ];
  return (
    <div data-face-picker>
      <div role="radiogroup" aria-label="Your face" className="grid grid-cols-5 gap-2">
        {tiles.map((t) => {
          const on = shown === t.face;
          const theirs = t.face ? whose.get(t.face) : undefined;
          return (
            <button
              key={t.face ?? "own"}
              type="button"
              role="radio"
              aria-checked={on}
              aria-disabled={theirs ? true : undefined}
              aria-label={theirs ? `${t.label}: ${theirs} wears it` : t.label}
              data-face-choice={t.face ?? "own"}
              data-taken={theirs ? "" : undefined}
              onClick={() => (theirs ? toast.quiet(`${theirs} wears that face on your couch`) : onTry(t.face))}
              className={`nd-press relative aspect-square overflow-hidden rounded-[4px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground ${on ? "outline-2 outline-offset-2 outline-foreground" : ""}`}
            >
              <span className={theirs ? "opacity-35 grayscale" : ""}>
                <FaceTile id={me} name={name} colour={colour} pick={t.draw} size={64} round={0} offer />
              </span>
              {(t.caption || theirs) && (
                <span className={`absolute inset-x-0 bottom-0 truncate px-1 py-0.5 text-center text-badge font-semibold ${theirs ? "bg-background/85 text-foreground" : "bg-background/70 text-foreground"}`}>{theirs ?? t.caption}</span>
              )}
              {on && (
                <span aria-hidden className="absolute right-1 top-1 grid size-[18px] place-items-center rounded-full bg-foreground text-background">
                  <Check className="size-3" strokeWidth={3.5} />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** A picture made small in the browser: the middle square, 256 by 256, as a JPEG (~10-30 KB). */
async function squarePicture(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    if (!side) throw new Error("Couldn't read that picture. Try another.");
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Couldn't read that picture. Try another.");
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 256, 256);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't read that picture. Try another."))), "image/jpeg", 0.85)
    );
  } catch (e) {
    throw e instanceof Error && e.message.startsWith("Couldn't") ? e : new Error("Couldn't read that picture. Try another.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Edit your profile (the mock's me card's Edit): your name (the one your couch sees, as short as you like; what you sign in with is made from it, and
 * said), your colour and your picture. The colour and the picture save as you choose them; the name saves with its button, since what you'd sign in
 * with may be somebody's already, and it renames your seat in every game you play.
 */
export function ProfileSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const me = useMe();
  const { data: p } = useProfile(open);
  const after = useAfterProfile();
  const router = useRouter();
  const [draft, setDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState<"name" | "colour" | "picture" | "face" | null>(null);
  // A face being tried on (undefined: none): shown on the big face and the foot until Wear it or Keep mine.
  const [trying, setTrying] = useState<string | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const name = draft ?? p?.name ?? "";
  const changed = !!p && name.trim() !== p.name;
  // What they'd sign in as: as they do now where the name still fits it, else made from the new one, and the next where somebody has that.
  const signIn = p?.account.username ?? null;
  const [taken, setTaken] = useState<string | null>(null);
  const animal = p?.drawn.startsWith("animal:") ? p.drawn.slice(7) : "owl";
  const logins = useMemo(() => (isName(name) ? usernamesFor(name, animal) : []), [name, animal]);
  const login = [signIn, taken].find((u) => !!u && logins.includes(u)) ?? logins[0] ?? null;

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

  const pickColour = async (hex: string) => {
    if (!p || busy) return;
    const was = p.colour;
    setBusy("colour");
    try {
      await after(await profileApi.save({ colour: hex }));
      toast("Saved: your colour", {
        undo: async () => {
          await after(await profileApi.save({ colour: was }));
        },
      });
    } catch (e) {
      toast.quiet((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const tryFace = (face: string | null) => setTrying(p && face === p.face && p.picture == null ? undefined : face);

  const wearFace = async () => {
    if (!p || trying === undefined || busy) return;
    const was = p.face;
    const hadPicture = p.picture != null;
    setBusy("face");
    try {
      await after(await profileApi.save({ face: trying }));
      setTrying(undefined);
      // Undo puts the face back; a picture that went can't come back (the foot said so before Wear it).
      toast("Saved: your face", hadPicture ? {} : { undo: async () => void (await after(await profileApi.save({ face: was }))) });
    } catch (e) {
      toast.quiet((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const choosePicture = async (f: File | undefined) => {
    if (!f) return;
    setBusy("picture");
    setError(null);
    try {
      await profileApi.picture(await squarePicture(f));
      await after();
      toast("Saved: your picture");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
      if (file.current) file.current.value = "";
    }
  };

  const removePicture = async () => {
    setRemoving(false);
    setBusy("picture");
    try {
      await profileApi.removePicture();
      await after();
      toast("Picture removed: your face is back");
    } catch (e) {
      toast.quiet((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const chosen = p ? colourOf(me.id, p.colour) : null;
  const shownName = p?.name ?? me.name;
  // Yours as the profile read has it, else as the signed-in layout read it (release 1.3), else not known yet: a quiet block.
  const own = p ?? me.face ?? null;
  const colour = colourOf(me.id, own?.colour);
  // The face shown: the one being tried on, else yours (your picture over it).
  // As your couch will see it: a default is its animal (the one you have now, or your Original when you try going back to it).
  const pick = trying !== undefined ? (trying ?? p?.original ?? null) : p ? p.drawn : (own?.face ?? null);
  const picture = trying !== undefined ? null : (own?.picture ?? null);
  const foot =
    trying !== undefined && p ? (
      <div data-face-foot className="flex flex-col gap-2.5">
        {/* As the couch will see it: a Squares tile's 30 px and a row's 46, then the two ways on. */}
        <div className="flex items-center gap-2.5">
          <FaceTile id={me.id} name={shownName} colour={colour} pick={trying} size={30} round={7} offer />
          <FaceTile id={me.id} name={shownName} colour={colour} pick={trying} size={46} round={4} offer />
          <span className="min-w-0 flex-1 text-detail leading-snug text-muted-foreground">{p.picture != null ? "How your couch sees you. Your picture goes." : "How your couch sees you"}</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Btn className="h-11" data-face-keep onClick={() => setTrying(undefined)}>
            Keep mine
          </Btn>
          <Btn tone="ink" className="h-11" data-face-wear disabled={busy === "face"} action={wearFace}>
            {busy === "face" ? "Saving…" : "Wear it"}
          </Btn>
        </div>
      </div>
    ) : (
      // Everything here saves as it's picked (the name by its own button): Done says so, where an X alone left people wondering.
      <Btn wide data-profile-done onClick={() => onOpenChange(false)}>
        Done
      </Btn>
    );
  return (
    <Sheet
      open={open}
      onOpenChange={(o) => {
        if (!o) setTrying(undefined);
        onOpenChange(o);
      }}
      title="Your profile"
      // A site admin acting as them (the desk's Act as them; the Viewing as bar above says whose) changes what their couch sees, each change
      // a line in their desk History.
      subtitle={me.impersonating ? "Changes go in their desk History" : "What your couch sees of you"}
      foot={foot}
    >
      <div data-profile-sheet className="flex flex-col">
        <div className="flex items-center gap-4">
          <FaceTile id={me.id} name={shownName} colour={colour} pick={pick} picture={picture} size={88} pending={!own && trying === undefined} offer={trying !== undefined} />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <input ref={file} type="file" accept="image/*" className="sr-only" data-picture-input onChange={(e) => choosePicture(e.target.files?.[0])} tabIndex={-1} aria-hidden />
            <Btn className="h-11 justify-start" data-picture-choose disabled={!p || busy === "picture"} onClick={() => file.current?.click()}>
              <ImagePlus className="size-5" aria-hidden />
              {busy === "picture" ? "Saving…" : p?.picture != null ? "Change photo" : "Choose a photo"}
            </Btn>
            {p?.picture != null && (
              <button type="button" data-picture-remove disabled={busy === "picture" || removing} onClick={() => setRemoving(true)} className="flex h-11 items-center gap-2 text-body-small font-semibold text-muted-foreground">
                <Trash2 className="size-4" aria-hidden />
                Remove it
              </button>
            )}
          </div>
        </div>
        {/* Undo can't bring a removed picture back: it asks first, in place. */}
        {removing && (
          <div className="mt-3">
            <Ask data="picture-remove" title="Remove your picture?" line="Your face shows instead." keep="Keep it" go="Remove it" onKeep={() => setRemoving(false)} onGo={() => void removePicture()} />
          </div>
        )}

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

        <p className="mb-2 mt-5 text-body-small font-semibold">Your face</p>
        {p ? (
          <FacePicker me={me.id} name={shownName} colour={colour} current={p.face} original={p.original} hasPicture={p.picture != null} taken={p.taken} trying={trying} onTry={tryFace} />
        ) : (
          <div aria-busy className="h-[360px] animate-pulse rounded-[4px] bg-card motion-reduce:animate-none" />
        )}

        <p className="mb-2 mt-5 text-body-small font-semibold">Your colour</p>
                <div role="radiogroup" aria-label="Your colour" className="grid grid-cols-6 gap-2">
          {PALETTE.map((c) => {
            const on = chosen === c.hex;
            return (
              <button
                key={c.hex}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={c.name}
                data-colour={c.hex}
                disabled={!p || busy === "colour"}
                onClick={() => !on && pickColour(c.hex)}
                className={`grid aspect-square place-items-center rounded-[3px] text-[#121018] ${on ? "outline-2 outline-offset-2 outline-foreground" : ""}`}
                style={{ background: c.hex }}
              >
                {on && <Check className="size-4" strokeWidth={3} aria-hidden />}
              </button>
            );
          })}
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
