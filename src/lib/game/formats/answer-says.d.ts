// Typings for answer-says.js.

/** A full research answer says nobody left: "no" for everyone, or in so many words. Never from "unknown". */
export function saysNobodyLeft(payload: unknown): boolean;
/** It answers something about somebody ("no" and 0 are answers); one that couldn't tell anything isn't an answer. */
export function saysAnything(payload: unknown): boolean;
