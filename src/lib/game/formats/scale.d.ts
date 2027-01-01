// Types for formats/scale.js: how big a show's points are.
import type { Points } from "./rulebook-schema";
/** Points to a step of the ladder. */
export const SCALE: number;
export function scaled<T>(v: T, by?: number): T;
export function scaledTable<T extends Record<string, Points> | null | undefined>(points: T, by?: number): T;
export function scaledEvents<T extends object>(events: T[], by?: number): T[];
/** 1 for a sport, else SCALE. */
export function scaleOf(blocks: unknown): number;
