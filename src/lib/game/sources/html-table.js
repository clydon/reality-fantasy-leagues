// A wiki's table as a grid of words (for src/lib/game/sources: Wikipedia's and Fandom's season tables, fetched as HTML through
// the wiki's own API, where its templates are already filled in). Rows and columns that span are spread out, so every cell
// of the grid holds the words of the table cell that covers it: grid[r][c] can be read straight down a column or along a row.
//
// Not an HTML parser: it reads <table>, <tr>, <th>/<td> and their rowspan/colspan, which is all a MediaWiki table is. Words
// are the cell's text; an image says its alt text or, failing that, the page it links to (the Survivor Wiki's vote table
// shows who was voted out as a picture). Footnote marks, styles and hidden sort keys are dropped. No dependencies.

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '-', mdash: '-' };
const decode = (s) => s.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16))).replace(/&([a-z]+);/gi, (m, n) => (n in ENT ? ENT[n] : m));

/** A cell's words. */
function words(html) {
  return decode(
    String(html)
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<sup[\s\S]*?<\/sup>/gi, '')
      .replace(/<span[^>]*display:\s*none[^>]*>[\s\S]*?<\/span>/gi, '')
      // a picture with no words beside it: who it shows (alt, else the page it links to)
      .replace(/<a[^>]*title="([^"]*)"[^>]*>\s*<img[^>]*>\s*<\/a>/gi, ' $1 ')
      .replace(/<img[^>]*alt="([^"]*)"[^>]*>/gi, ' $1 ')
      .replace(/<br\s*\/?>/gi, ' / ')
      .replace(/<\/(p|div|li)>/gi, ' / ')
      .replace(/<[^>]+>/g, '')
  )
    .replace(/\s+/g, ' ')
    .replace(/( \/)+ *$/g, '')
    .replace(/^ *(\/ )+/g, '')
    .trim();
}

/** Every table in a piece of HTML, outermost only, each as its inner HTML. */
function tablesIn(html) {
  const out = [];
  const re = /<(\/?)table\b[^>]*>/gi;
  let depth = 0;
  let start = 0;
  for (let m = re.exec(html); m; m = re.exec(html)) {
    if (!m[1]) {
      if (depth === 0) start = re.lastIndex;
      depth++;
    } else if (depth > 0 && --depth === 0) out.push(html.slice(start, m.index));
  }
  return out;
}

/** One table's grid: grid[row][column] = { text, head, row, col, bg? } where row and col are the cell's own first row and column. */
function gridOf(tableHtml) {
  const grid = [];
  const rows = String(tableHtml).split(/<tr\b[^>]*>/i).slice(1);
  rows.forEach((rowHtml, r) => {
    grid[r] = grid[r] || [];
    let c = 0;
    const cell = /<(th|td)\b([^>]*)>([\s\S]*?)(?=<(?:th|td)\b|<\/tr>|$)/gi;
    for (let m = cell.exec(rowHtml); m; m = cell.exec(rowHtml)) {
      while (grid[r][c]) c++;
      const span = (name) => Math.max(1, Number((new RegExp(`${name}\\s*=\\s*"?(\\d+)`, 'i').exec(m[2]) || [])[1]) || 1);
      const value = { text: words(m[3].replace(/<\/t[hd]>\s*$/i, '')), head: m[1].toLowerCase() === 'th', row: r, col: c };
      // Its colour, where the page gives it one: some charts say what happened by that alone.
      const bg = (/(?:background(?:-color)?|bgcolor)\s*[:=]\s*"?\s*([#a-z0-9]+)/i.exec(m[2]) || [])[1];
      if (bg) value.bg = bg.toLowerCase();
      for (let dr = 0; dr < span('rowspan'); dr++) {
        grid[r + dr] = grid[r + dr] || [];
        for (let dc = 0; dc < span('colspan'); dc++) grid[r + dr][c + dc] = value;
      }
      c += span('colspan');
    }
  });
  return grid.filter((row) => row.length);
}

/** Every table of some HTML as a grid. */
const gridsIn = (html) => tablesIn(html).map(gridOf);

module.exports = { words, tablesIn, gridOf, gridsIn };
