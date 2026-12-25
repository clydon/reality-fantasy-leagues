/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
// Nobody on a couch loses their animal to somebody who's just joined it (src/lib/server/settle-faces.ts; seen on a real game, December 24, 2026):
// two who never picked one, a stranger given the first one's as they sign up, and a second stranger after them. On the database .env.local names
// (a local one only), with accounts and a couch of its own (zt-face-), taken away after. Run with `npm test`, or
//   AUTH_DATABASE_URL=... node --test tests/settle-faces.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src"), "@db": path.join(ROOT, "db") } });
const { ANIMALS, bunchFace, defaultAnimal, freeFace, resolveFaces } = jiti("../src/lib/faces.ts");
const URL_ = process.env.AUTH_DATABASE_URL || "";
const LOCAL = /@(localhost|127\.0\.0\.1)[:/]/.test(URL_);

test("the next free animal, from where it starts, round to the first, and the initial once they've all gone", () => {
  assert.equal(freeFace("fox", new Set()), "animal:fox");
  assert.equal(freeFace("fox", new Set(["animal:fox", "animal:bear"])), "animal:panda");
  assert.equal(freeFace("snail", new Set(["animal:snail"])), `animal:${ANIMALS[0]}`);
  assert.equal(freeFace("fox", new Set(ANIMALS.map(bunchFace))), "initial");
});

test("somebody who joins takes nobody's animal", { skip: !LOCAL && "no local database" }, async () => {
  const { pool } = jiti("../src/lib/server/db.ts");
  const { settleFaces } = jiti("../src/lib/server/settle-faces.ts");
  const { facesNear } = jiti("../src/lib/server/own-face.ts");
  const tag = `zt-face-${crypto.randomBytes(4).toString("hex")}`;
  const [ann, bob, kit, dee] = ["ann", "bob", "kit", "dee"].map((x) => `${tag}-${x}`);
  const couch = crypto.randomUUID();
  const join = (id) => pool.query("INSERT INTO couch_members (couch_id, user_id, role, via) VALUES ($1, $2, 'member', 'couch')", [couch, id]);
  const pick = (id, face) => pool.query("INSERT INTO user_settings (user_id, face) VALUES ($1, $2) ON CONFLICT (user_id) DO UPDATE SET face = $2", [id, face]);
  const seenBy = async (id) => Object.fromEntries([...(await facesNear(id)).drawn].map(([who, f]) => [who.slice(tag.length + 1), f]));
  try {
    for (const id of [ann, bob, kit, dee])
      await pool.query(`INSERT INTO "user" (id, name, email, "emailVerified", "createdAt", "updatedAt", username) VALUES ($1, $2, $3, false, now(), now(), $4)`, [id, id.slice(tag.length + 1), `${id}@example.invalid`, id.replace(/-/g, "_")]);
    await pool.query("INSERT INTO couches (id, name) VALUES ($1, $2)", [couch, tag]);
    await join(ann);
    await join(bob);
    const before = await seenBy(ann);
    assert.deepEqual(before, Object.fromEntries([...resolveFaces([{ id: ann, face: null }, { id: bob, face: null }])].map(([id, f]) => [id.slice(tag.length + 1), f])));

    // Kit signs up on a link, given the animal Ann's been all along.
    await pick(kit, before.ann);
    await join(kit);
    assert.notEqual((await seenBy(bob)).ann, before.ann, "what went wrong: hers went to him");
    await settleFaces(kit);
    const with3 = await seenBy(bob);
    assert.deepEqual([with3.ann, with3.bob], [before.ann, before.bob], "the two who were there are who they were");
    assert.equal(new Set(Object.values(with3)).size, 3, "and he's somebody else");

    // Dee is given nothing, and her id's animal is whoever's it is.
    await join(dee);
    await settleFaces(dee);
    const with4 = await seenBy(kit);
    assert.deepEqual([with4.ann, with4.bob, with4.kit], [with3.ann, with3.bob, with3.kit]);
    assert.equal(new Set(Object.values(with4)).size, 4);
    assert.ok(with4.dee.startsWith("animal:") && defaultAnimal(dee));
  } finally {
    await pool.query("DELETE FROM couches WHERE id = $1", [couch]);
    await pool.query(`DELETE FROM "user" WHERE id = ANY($1)`, [[ann, bob, kit, dee]]);
    await pool.end();
  }
});
