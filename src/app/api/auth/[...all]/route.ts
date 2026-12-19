import { auth } from "@/lib/auth";
import { toNextJsHandler } from "better-auth/next-js";
import { counted } from "@/lib/server/looks";

// Counted as requests (looks.ts): the session's read on every page load, sign-in's; background work waits for them.
const handler = toNextJsHandler(auth);
export const POST = counted(handler.POST);
export const GET = counted(handler.GET);
