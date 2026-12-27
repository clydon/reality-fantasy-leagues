"use strict";
// An email with a slip in it is asked about, and a real one never is (src/lib/email-slip.ts). Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like every test here */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { emailSlip, isEmail } = jiti("../src/lib/email-slip.ts");

test("the everyday slips, each with what they'll have meant", () => {
  const meant = {
    "gmail.com": ["gmial.com", "gmal.com", "gnail.com", "gamil.com", "gmail.con", "gmaill.com", "gmail.co", "gmail,com", "gmailcom", "gmail", "gmail.comm", "gmail.com.", "GMIAL.COM", "gmai.com"],
    "yahoo.com": ["yaho.com", "yahooo.com", "yhaoo.com", "yahoo.con", "yaho.con"],
    "hotmail.com": ["hotmial.com", "hotmal.com", "hotnail.com", "hotmail.cmo"],
    "icloud.com": ["iclod.com", "icoud.com", "icloud.con"],
    "outlook.com": ["outlok.com", "outloook.com", "outlook.vom"],
    "example.com": ["example.con"],
  };
  for (const [is, all] of Object.entries(meant)) for (const d of all) assert.equal(emailSlip(`Rose.K@${d}`), d === "gmail.co" ? "Rose.K@gmail.com" : `Rose.K@${is}`, d);
});

test("one that's real, or isn't finished, is never asked about", () => {
  for (const d of ["gmail.com", "Gmail.com", "ymail.com", "mail.com", "email.com", "me.com", "yahoo.ca", "yahoo.co.uk", "hotmail.fr", "hotmail.co.uk", "live.ca", "outlook.de", "aol.com", "aim.com", "proton.me", "example.co", "example.org", "school.edu", "a.co", "gmx.com", "comcast.net"])
    assert.equal(emailSlip(`rose@${d}`), null, d);
  for (const e of ["", "rose", "rose@", "@gmial.com", "rose k@gmial.com"]) assert.equal(emailSlip(e), null, e);
});

test("whether it's an address at all", () => {
  assert.deepEqual(["rose@example.com", " rose@example.co.uk ", "r+tv@example.org"].map(isEmail), [true, true, true]);
  assert.deepEqual(["rose", "rose@", "rose@example", "rose@gmail,com", "ro se@example.com", "rose@example."].map(isEmail), [false, false, false, false, false, false]);
});
