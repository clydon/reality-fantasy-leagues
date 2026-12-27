"use client";

import { useSyncExternalStore } from "react";

// Whether somebody's writing in the talk, for the calls: one never comes over somebody mid-word. The cursor alone doesn't say so. On Android the Back
// button puts the keyboard away and leaves the cursor in the box, so whoever had said one word was never asked again that night (December 24, on a
// real game). So it's letters in the box, or a key a moment ago; and when the keyboard goes, the box is let go of with it.

/** A game's box, and an episode's. */
const BOX = "[data-sport-chat-input], [data-watch-say]";
/** A key this recently, and they're mid-word with the box still empty, or just sent and starting the next. */
export const KEY_MS = 4_000;
/** What a phone's keyboard takes at the least: a smaller change is the browser's own bars (ui/sheet.tsx useKeyboardLift). */
export const KEYBOARD_PX = 120;
/** One keyboard changing for another (its emoji, its microphone) drops for a moment. */
const GONE_MS = 300;

export const writing = (o: { focused: boolean; text: string; sinceKey: number }): boolean => o.focused && (!!o.text.trim() || o.sinceKey < KEY_MS);

/** Told each height the screen has left while the box has the cursor: whether a keyboard that was up has gone. */
export function keyboardWatch(first: number): (height: number) => boolean {
  let tallest = first;
  let up = false;
  return (height) => {
    tallest = Math.max(tallest, height);
    if (tallest - height > KEYBOARD_PX) up = true;
    else if (up) {
      up = false;
      return true;
    }
    return false;
  };
}

let keyAt = -Infinity;
const box = () => {
  const e = document.activeElement;
  return e instanceof HTMLInputElement && e.matches(BOX) ? e : null;
};
const read = () => {
  const b = box();
  return !!b && writing({ focused: true, text: b.value, sinceKey: performance.now() - keyAt });
};

function listen(tell: () => void): () => void {
  let later: number | undefined;
  let gone: number | undefined;
  let watch: ((height: number) => boolean) | null = null;
  const vv = window.visualViewport;
  const height = () => vv?.height ?? window.innerHeight;
  const key = (e: Event) => {
    if (e.target !== box()) return;
    keyAt = performance.now();
    window.clearTimeout(later);
    later = window.setTimeout(tell, KEY_MS + 50);
    tell();
  };
  const moved = () => {
    watch = box() ? keyboardWatch(height()) : null;
    window.clearTimeout(gone);
    tell();
  };
  const resized = () => {
    if (!watch) return;
    window.clearTimeout(gone);
    const b = box();
    if (watch(height()) && b) gone = window.setTimeout(() => b === box() && b.blur(), GONE_MS);
  };
  document.addEventListener("focusin", moved);
  document.addEventListener("focusout", moved);
  document.addEventListener("keydown", key);
  document.addEventListener("input", key);
  vv?.addEventListener("resize", resized);
  moved();
  return () => {
    window.clearTimeout(later);
    window.clearTimeout(gone);
    document.removeEventListener("focusin", moved);
    document.removeEventListener("focusout", moved);
    document.removeEventListener("keydown", key);
    document.removeEventListener("input", key);
    vv?.removeEventListener("resize", resized);
  };
}

/** Somebody's writing in the talk's box. */
export const useWriting = (): boolean => useSyncExternalStore(listen, read, () => false);
