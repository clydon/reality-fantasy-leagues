// A chat's JSON with a comma after the last thing in a list or an object ('"changes": [],\n}'), which JSON doesn't allow and chats write anyway: the comma goes,
// and nothing else is touched. Strings are read as strings, so one that holds ",}" keeps it.
//
// Plain CommonJS, browser-safe, like everything in formats/.
function withoutTrailingCommas(text) {
  // A whole string first (so nothing inside one is looked at), else a comma with only space between it and a closing bracket.
  return String(text ?? '').replace(/"(?:\\[\s\S]|[^"\\])*"|,(?=\s*[}\]])/g, (m) => (m === ',' ? '' : m));
}

module.exports = { withoutTrailingCommas };
