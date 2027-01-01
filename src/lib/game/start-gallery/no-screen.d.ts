export interface NoScreen {
  id: string;
  at: string;
  why: string;
}
export const NO_SCREEN: (NoScreen & { on: (spec: Record<string, unknown>) => boolean })[];
export const couchSays: boolean;
export function noScreen(spec: unknown, had?: unknown): NoScreen | null;
export function withoutHeld<T>(spec: T): { spec: T; out: { at: string; name: string; why: string }[] };
