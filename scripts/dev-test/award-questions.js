// An award show's two questions (src/lib/game/awards/ask.js) written out whole for a real ceremony, ready to paste into ChatGPT, and an answer marked against what's known. It calls nobody.
//
// Needs: a ceremony's file, kept outside the repo: { show, year, date, awards: [{ id, name, big, onTv, order, nominees: [{ id, name, kind, with, film }], winners: [id] }] } (~/.gys/awards/*.json).
//
//   node scripts/dev-test/award-questions.js write  --file=~/.gys/awards/oscars-2026.json --out=<folder> [--name="The 98th Academy Awards (the Oscars)"] [--plain] [--only=tv]
//        ask-nominees.txt, ask-winners.txt, and ask-winners.book.json (the codes: needed to read an answer; it doesn't say who won).
//   node scripts/dev-test/award-questions.js nominees --file=<the same> --answer=<a text file of the reply>
//        what it missed, what it made up, how long it was, and which awards it lost.
//   node scripts/dev-test/award-questions.js winners  --file=<the same> --book=<ask-winners.book.json> --answer=<a text file: the reply, or the link's address>
//        right, wrong and left out.
//   node scripts/dev-test/award-questions.js ideal  --file=<the same>      how long a perfect nominees answer is, by how many awards it holds
/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require('fs');
const os = require('os');
const path = require('path');
const ask = require('../../src/lib/game/awards/ask.js');
const { matchLists, asList } = require('../../src/lib/game/awards/lists.js');

const args = Object.fromEntries(process.argv.slice(3).map((a) => (([, k, v]) => [k, v ?? true])(/^--([^=]+)(?:=([\s\S]*))?$/.exec(a) || [])));
const at = (p) => path.resolve(String(p).replace(/^~/, os.homedir()));
const file = JSON.parse(fs.readFileSync(at(args.file), 'utf8'));
// What people wait for comes last on the night, so it goes first here.
const known = asList([...file.awards].sort((a, b) => Number(!!b.big) - Number(!!a.big) || b.order - a.order).filter((a) => args.only !== 'tv' || a.onTv)
  .map((a) => ({ key: a.id, name: a.name, big: !!a.big, onTv: a.onTv ?? null, kind: a.nominees[0] && a.nominees[0].kind, winners: a.winners, nominees: a.nominees.map((n) => ({ key: n.id, name: n.name, for: n.kind === 'person' || n.kind === 'song' ? n.filmName || n.with || '' : '' })) })));
const show = typeof args.name === 'string' ? args.name : file.show;
const name = (k) => known.flatMap((a) => [a, ...a.nominees]).find((x) => x.key === k)?.name || k;

const does = {
  write() {
    const out = at(args.out);
    fs.writeFileSync(path.join(out, 'ask-nominees.txt'), ask.nomineesQuestion({ show, year: file.year, date: file.date }) + '\n');
    const book = ask.makeWinners({ awards: known });
    const q = ask.winnersQuestion(book, { show, year: file.year, date: file.date, origin: 'https://www.gameyourshow.com/r', plain: !!args.plain });
    fs.writeFileSync(path.join(out, 'ask-winners.txt'), q + '\n');
    fs.writeFileSync(path.join(out, 'ask-winners.book.json'), JSON.stringify(book, null, 1) + '\n');
    console.log(`${known.length} awards, ${known.reduce((n, a) => n + a.nominees.length, 0)} nominees; the winners' question is ${q.length} characters, its link about ${`https://www.gameyourshow.com/r/?r=${book.run}-${book.found}&a=`.length + known.length * 4}.`);
  },
  nominees() {
    const reply = fs.readFileSync(at(args.answer), 'utf8');
    const got = ask.readNominees(reply);
    if (!got.ok || !got.announced) return console.log(got);
    const m = matchLists(known, got.awards);
    console.log(`${reply.length} characters, ${got.awards.length} awards (${known.length} known), ${got.others.length} more only named. ${got.date} ${got.starts} ${got.zone} ${got.channel}`);
    for (const a of m.onlyA) console.log(`  lost     ${a.name}`);
    for (const a of m.onlyB) console.log(`  extra    ${a.name}`);
    for (const p of m.pairs) {
      for (const n of p.onlyA) console.log(`  missing  ${p.a.name}: ${n.name}`);
      for (const n of p.onlyB) console.log(`  not one  ${p.b.name}: ${n.name}`);
    }
    console.log(`  ${m.pairs.reduce((n, p) => n + p.pairs.length, 0)} nominees right.`, got.notes.length ? got.notes : '');
    console.log('  The awards in its order:', got.awards.slice(0, 10).map((a) => a.name + (a.big ? '*' : '')).join(', '));
    console.log('  How likely adds up to 100 (within 5):', got.awards.filter((a) => a.nominees.every((n) => n.likely !== null) && Math.abs(a.nominees.reduce((n, x) => n + x.likely, 0) - 100) <= 5).length, 'of', got.awards.length);
  },
  winners() {
    const book = JSON.parse(fs.readFileSync(at(args.book), 'utf8'));
    const got = ask.readWinners(book, fs.readFileSync(at(args.answer), 'utf8'));
    let right = 0;
    for (const a of known) {
      const g = got.winners[a.key];
      if (!g) console.log(`  left out ${a.name}`);
      else if ([...g].sort().join() === [...a.winners].sort().join()) right++;
      else console.log(`  WRONG    ${a.name}: said ${g.map(name).join(' and ')}, it was ${a.winners.map(name).join(' and ')}`);
    }
    console.log(`${right} right of ${known.length}.`, got.refused || '', got.problems);
  },
  ideal() {
    for (const n of [known.length, 12, 8].filter((x, i, l) => x <= known.length && l.indexOf(x) === i)) {
      // As the question asks for it: an award's own fields on lines, a nominee on one.
      const rows = known.slice(0, n).map((a) => `    {\n      "award": ${JSON.stringify(a.name)},\n      "goesTo": "${a.kind}",\n      "big": ${a.big},\n      "onTv": ${a.onTv},\n      "nominees": [\n${a.nominees.map((x) => `        ${JSON.stringify({ name: x.name, ...(x.for ? { for: x.for } : {}), likely: 20 })}`).join(',\n')}\n      ]\n    }`);
      const s = `{\n  "announced": true,\n  "ceremony": ${JSON.stringify(show)},\n  "date": "${file.date}",\n  "starts": "20:00",\n  "zone": "ET",\n  "channel": ${JSON.stringify(file.network)},\n  "awards": [\n${rows.join(',\n')}\n  ],\n  "others": ${JSON.stringify(known.slice(n).map((a) => a.name))},\n  "sources": ["https://www.example.com/the-nominees"]\n}`;
      const back = ask.readNominees(s);
      const m = matchLists(known.slice(0, n), back.awards);
      console.log(`${n} awards in full: ${s.length} characters. Read back: ${m.pairs.reduce((k, p) => k + p.pairs.length, 0)} of ${known.slice(0, n).reduce((k, a) => k + a.nominees.length, 0)} nominees, ${m.onlyA.length + m.onlyB.length} awards astray.`);
    }
  },
};
if (!does[process.argv[2]]) throw new Error('write, nominees, winners or ideal: see the top of this file');
does[process.argv[2]]();
