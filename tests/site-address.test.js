// The site's own address (src/lib/server/site.ts). On our own server a route is told it was asked at "https://localhost:3000" (Next
// behind Caddy), so a link built from the request opened on localhost on somebody's phone: ChatGPT's link home, from 2026-12-17 to
// 2026-12-22, and where it lands. The address comes from one place, and no route builds one from its request.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(root, "src") } });
const { siteOf } = jiti("../src/lib/server/site.ts");

const as = (env, fn) => {
  const was = { NODE_ENV: process.env.NODE_ENV, BETTER_AUTH_URL: process.env.BETTER_AUTH_URL };
  Object.assign(process.env, env);
  for (const [k, v] of Object.entries(env)) if (v === undefined) delete process.env[k];
  try {
    return fn();
  } finally {
    for (const [k, v] of Object.entries(was)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
  }
};

test("in production the site's address is the one it's reached at, whatever the request says", () => {
  // What Next gives a route behind Caddy.
  const req = new Request("https://localhost:3000/r?r=ABC123-00000&a=x");
  as({ NODE_ENV: "production", BETTER_AUTH_URL: "https://www.gameyourshow.com" }, () => assert.equal(siteOf(req), "https://www.gameyourshow.com"));
  as({ NODE_ENV: "production", BETTER_AUTH_URL: "https://www.gameyourshow.com/" }, () => assert.equal(siteOf(req), "https://www.gameyourshow.com"));
});

test("a development server is wherever it was asked", () => {
  as({ NODE_ENV: "development", BETTER_AUTH_URL: "http://localhost:3014" }, () => assert.equal(siteOf(new Request("http://localhost:3042/api/x")), "http://localhost:3042"));
  as({ NODE_ENV: "production", BETTER_AUTH_URL: undefined }, () => assert.equal(siteOf(new Request("http://localhost:3042/api/x")), "http://localhost:3042"));
});

// A part's own address checked against the request it came in (api/screen): never sent anywhere.
const FINE = new Set(["src/app/api/screen/route.ts"]);

test("no route builds an address from its request", () => {
  const found = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const at = path.join(dir, e.name);
      if (e.isDirectory()) walk(at);
      else if (/^route\.tsx?$/.test(e.name)) {
        const name = path.relative(root, at).replace(/\\/g, "/");
        if (FINE.has(name)) continue;
        fs.readFileSync(at, "utf8").split(/\r?\n/).forEach((line, i) => {
          if (/^\s*(\/\/|\*)/.test(line)) return;
          // `new URL(req.url).origin`, `url.origin`, or `new URL(to, req.url)`: siteOf(req) instead.
          if (/\.url\)\.origin|\burl\.origin\b|nextUrl\.origin|new URL\([^()]*,\s*req(uest)?\.url\)/.test(line)) found.push(`${name}:${i + 1} ${line.trim().slice(0, 120)}`);
        });
      }
    }
  };
  walk(path.join(root, "src", "app"));
  assert.deepEqual(found, []);
});
