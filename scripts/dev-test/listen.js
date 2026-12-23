// Dev-only: a stand-in's server on a free port, never one fetch refuses by rule (a "bad port": 1720 among them, and this PC hands out low ones; found
// 2026-12-23, when a stand-in Reddit and a stand-in ESPN each looked like the real one being down). await listen(server): the port.
module.exports = async function listen(server) {
  for (let i = 0; ; i++) {
    const port = 20_000 + Math.floor(Math.random() * 25_000);
    const ok = await new Promise((done) => {
      server.once("error", () => done(false));
      server.listen(port, "127.0.0.1", () => done(true));
    });
    server.removeAllListeners("error");
    if (ok) return port;
    if (i > 50) throw new Error("No free port");
  }
};
