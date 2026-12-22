import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireAuth } from "@/lib/server/auth-helpers";
import { pool } from "@/lib/server/db";
import { HubStage } from "@/new/dev/hub-stage/lab";
import { stageExtra } from "@/new/dev/hub-stage/read";

// The hub stage (the hub's redesign, round 3, pass B, 2026-12-22: docs/design-round/hub-j-shape.md): local development only; never an
// authenticated production feature.
export default async function HubStagePage() {
  if (process.env.NODE_ENV !== "development") notFound();
  const h = await headers();
  if (!/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(h.get("host") || "")) notFound();
  const user = await requireAuth(new Request("http://localhost/home/hub-stage", { headers: { cookie: h.get("cookie") ?? "" } })).catch(() => null);
  if (!user) notFound();
  const { rows } = await pool.query("SELECT couch_id FROM couch_members WHERE user_id = $1 ORDER BY joined_at LIMIT 1", [user.id]);
  if (!rows[0]) notFound();
  const extra = await stageExtra(user, rows[0].couch_id);
  return (
    <Suspense fallback={null}>
      <HubStage extra={extra} />
    </Suspense>
  );
}
