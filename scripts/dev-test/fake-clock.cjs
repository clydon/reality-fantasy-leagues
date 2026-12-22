// Dev-only: a Node process's clock moved to the moment a file names, so a local dev server answers as it would have then (the
// Impeccable-only Tonight pass's re-shoot, 2026-12-21: Survivor 51's stages at their real dates, the evening of an airing on the
// Wednesday it aired). Preloaded into the dev server; the file is re-read every second, so a world script moves the clock without a
// restart. Date and Date.now only (timers, performance.now and the database's now() keep the real time).
//
//   GYS_CLOCK_FILE=.ui-atlas/ti/clock.json NODE_OPTIONS="--require <abs path>/scripts/dev-test/fake-clock.cjs" npx next dev -p 3032
//   the file: { "at": "2026-10-14T16:58:00-04:00", "set": <Date.now() when written> }: the clock reads `at` at `set` and runs on
//   from there; no file, or { "at": null }, is the real time. tonight-lab-world.js writes it; tonight-lab-shots.js sets the browser's.
//
// Never in production: it does nothing without GYS_CLOCK_FILE, and nothing outside scripts/dev-test loads it.
const fs = require("fs");

const file = process.env.GYS_CLOCK_FILE;
if (file && !globalThis.__gysFakeClock) {
  globalThis.__gysFakeClock = true;
  const Real = Date;
  let off = 0;
  const read = () => {
    try {
      const { at, set } = JSON.parse(fs.readFileSync(file, "utf8"));
      off = at ? Real.parse(at) - set : 0;
    } catch {
      off = 0;
    }
  };
  read();
  setInterval(read, 1000).unref();
  function FakeDate(...args) {
    if (!new.target) return new Real(Real.now() + off).toString();
    return Reflect.construct(Real, args.length ? args : [Real.now() + off], new.target);
  }
  FakeDate.prototype = Real.prototype;
  FakeDate.now = () => Real.now() + off;
  FakeDate.parse = Real.parse;
  FakeDate.UTC = Real.UTC;
  globalThis.Date = FakeDate;
}
