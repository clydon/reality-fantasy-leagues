// What can't be a name here, or be typed (docs/PLAN-guests.md, "Who can type"): a list, read after the look-alike letters, the accents, the
// doubled letters and the spaces between are undone. No AI, which would cost by the message. A room whose filter doesn't answer as it should has
// no typing at all (works, room.ts). Slurs, hate said without one, threats, and what's about children; swearing's fine (the user, 2026-12-25: "we should censor
// hate speech and slurs (I'm not worried about swearing)"), and a name's held to more. The lists are kept encoded, since the repo's public:
// Buffer.from(<one>, "base64").toString() reads one, and scripts/dev-test/filter-words.js says what a change to them stops, over every player, team and town.
import { LETTERS, NAME_MAX, TEXT_MAX } from "./protocol";

/** Slurs, and what's never a joke: refused wherever they're found inside a word. */
const HATE_IN =
  "bmlnZ2VyIG5pZ2dhIG5pZ2xldCBmYWdnb3QgZmFnb3QgdHJhbm55IHRyYW5uaWVzIGtpa2UgZ29vayBjaGluayBqaWdhYm9vIHJhZ2hlYWQgdG93ZWxoZWFk" +
  "IHNhbmRuaWdnZXIgbXVkc2xpbWUgY2FtZWxmdWNrZXIgZ29hdGZ1Y2tlciB3ZXRiYWNrIGJlYW5lciBzcGVhcmNodWNrZXIgbW9vbmNyaWNrZXQgamV3Ym95" +
  "IHNoZW1hbGUgYnVsbGR5a2UgbGV6Ym8gbWFyaWNvbiBib3Vnbm91bCBjaGluZXRvcXVlIHlvdXBpbiBuaWFrb3VlIG5lZ3JhdGEgc3VkYWNhIGtpbGx5b3Vy" +
  "c2VsZiBoYW5neW91cnNlbGYgcmV0YXJkZWQgcGVkb3BoIHBhZWRvcGggcGFlZG8gc2llZ2hlaWwgaG9sb2hvYXggZmVtaW5hemkgemlwcGVyaGVhZCBwaWNr" +
  "YW5pbm55IGdvbGxpd29nIHF1ZWVyYmFpdCB0cmFubmllIGdhc2NoYW1iZXI=";
/** The same, only as a word of its own. English, then Spanish and French. */
const HATE =
  "bmlnYSBuaWdhcyBuaWdhaCBoaXRsZXIgaGl0bGVycyBsZXNibyBmYWcgZmFncyBmYWdneSBmYWdvdHJ5IGNvb24gY29vbnMgc3BpYyBzcGljcyBzcGljayBz" +
  "cGlja3MgcGFraSBwYWtpcyBkeWtlIGR5a2V5IGt5cyBqYXAgamFwcyBoZWlsIG5hemkgbmF6aXMgbmVvbmF6aSBra2sgd29nIHdvZ3Mgd29wIHdvcHMgZGFn" +
  "byBkYWdvcyB5aWQgeWlkcyBoZWViIGhlZWJzIGh5bWllIHBvbGFjayBwb2xhY2tzIGNoaW5hbWFuIGNoaW5hbWVuIGNoaW5reSBneXBwbyBwaWtleSBwaWtl" +
  "eXMga2FmZmlyIGthZmZpcnMgZGFya2llIGRhcmtpZXMgZGFya3kgc2FtYm8gYm9vbmcgYm9vbmdzIGFib3MgY29vbGllIGNvb2xpZXMgbXV6emllIG11enpp" +
  "ZXMgaG9ua3kgaG9ua2V5IGluanVuIHNxdWF3IGhvbW8gaG9tb3MgbGVzYm9zIGxlenppZSBsZXp6aWVzIHBvb2Z0ZXIgcG9vZnRlcnMgc29kb21pdGUgc29k" +
  "b21pdGVzIGJhdHR5Ym95IGJhdHR5bWFuIHJldGFyZCByZXRhcmRzIHNwYXogc3Bhc3RpYyBtb25nb2xvaWQgbWlkZ2V0IG1pZGdldHMgY3VudCBjdW50cyB3" +
  "aG9yZSB3aG9yZXMgc2x1dCBzbHV0cyBzbHV0dHkgdGhvdCB0aG90cyBmZW1vaWQgZmVtb2lkcyByYXBlIHJhcGVkIHJhcGVzIHJhcGluZyByYXBpc3QgcmFw" +
  "aXN0cyBtb2xlc3QgbW9sZXN0ZWQgbW9sZXN0ZXIgbW9sZXN0ZXJzIG1vbGVzdGluZyBpbmNlc3QgcGVkbyBwZWRvcyBwYWVkb3MgbnVkZXMgaGVudGFpIHBv" +
  "cm4gcG9ybm8gbnNmdyBnb3lpbSB3cHd3IHJhaG93YSBndGtyd24gbWFyaWNhIG1hcmljYXMgam90byBqb3RvcyB0b3J0aWxsZXJhIHN1ZGFjYXMgbW9uZ29s" +
  "aWNvIG1vbmdvbGljb3MgdHJhdmVsbyB0cmF2ZWxvcyBuZWdyZSBuZWdyZXMgbmVncmVzc2UgbmVncmVzc2VzIGJpY290IGJpY290cyBjcm91aWxsZSBjcm91" +
  "aWxsZXMgeW91dHJlIHlvdXRyZXMgYmFtYm91bGEgYmFtYm91bGFzIHBlZGUgcGVkZXMgdGFmaW9sZSB0YWZpb2xlcyB0YW50b3V6ZSB0YW50b3V6ZXMgZ291" +
  "aW5lIGdvdWluZXMgZmlvdHRlIGZpb3R0ZXMgbWF0YXRlIGNoaW50b2sgZ3JvaWQgZ3JvaWRzIHBvcmNobW9ua2V5IGNvdHRvbnBpY2tlciBjb3R0b25waWNr" +
  "ZXJz";
/** Hate and threats said without one: patterns, a line each, over the words with a doubled letter once ("kil"). */
const SAID =
  "KGtpbHxnYXN8aGFuZ3xseW5jaHxzaG90fGV4dGVybWluYXRlfG11cmRlcnxidXJufGRlcG9ydHxleGVjdXRlfGJlaGVhZHxlcmFkaWNhdGV8ZW5zbGF2ZXxy" +
  "YXBlfGRlYXRoIHRvfGdldCByaWQgb2Z8d2lwZSBvdXR8aGF0ZXxoYXRlc3xoYXRpbmcpIChhbCB8dGhlIHx0aG9zZSB8dGhlc2UgfHRoZW0gfGVtIHxldmVy" +
  "eSB8YW55IHxtb3JlIHxzb21lIHxvZiB8ZnVja2luZyB8ZnVja2luIHxkYW1uIHxkaXJ0eSB8ZmlsdGh5IHxzdGlua2luZyB8ZGlzZ3VzdGluZyB8c3R1cGlk" +
  "ICkqKGpld3xqZXdzfGpld2lzaCBwZW9wbGV8YmxhY2tzfGJsYWNrIHBlb3BsZXxibGFjayBmb2xrc3x3aGl0ZXN8d2hpdGUgcGVvcGxlfGFzaWFucz98YXNp" +
  "YW4gcGVvcGxlfG1leGljYW5zP3xtdXNsaW1zP3xtb3NsZW1zP3xhcmFicz98Z2F5c3xnYXkgcGVvcGxlfGxlc2JpYW5zfHRyYW5zfHRyYW5zIHBlb3BsZXx0" +
  "cmFuc2dlbmRlcnM/fGltaWdyYW50cz98bWlncmFudHN8cmVmdWdlc3xpbGVnYWxzfGZvcmVpZ25lcnN8d29tZW58ZmVtYWxlc3xnaXJsc3xjaGluZXNlfGNo" +
  "aW5lc2UgcGVvcGxlfGphcGFuZXNlfGtvcmVhbnM/fGhhaXRpYW5zP3xzb21hbGlzP3xhZnJpY2Fucz98bGF0aW5vcz98aGlzcGFuaWNzP3xjYXRob2xpY3N8" +
  "Y2hyaXN0aWFuc3xoaW5kdXM/fHNpa2hzP3xwYWtpc3RhbmlzP3xwYWxlc3RpbmlhbnM/fGlzcmFlbGlzP3xkaXNhYmxlZCBwZW9wbGV8aG9tZWxlc3xob21v" +
  "c2V4dWFscz98Z3lwc2llcykoPyEgcyApCmZ1Y2sgKGFsIHx0aGUgfHRob3NlIHx0aGVzZSB8dGhlbSB8ZW0gfGV2ZXJ5IHxhbnkgfG1vcmUgfHNvbWUgfG9m" +
  "IHxmdWNraW5nIHxmdWNraW4gfGRhbW4gfGRpcnR5IHxmaWx0aHkgfHN0aW5raW5nIHxkaXNndXN0aW5nIHxzdHVwaWQgKSooamV3fGpld3N8YmxhY2tzfGJs" +
  "YWNrIHBlb3BsZXx3aGl0ZXN8d2hpdGUgcGVvcGxlfGFzaWFuc3xtZXhpY2Fuc3xtdXNsaW1zfG1vc2xlbXN8YXJhYnN8Z2F5c3xnYXkgcGVvcGxlfGxlc2Jp" +
  "YW5zfHRyYW5zIHBlb3BsZXxpbWlncmFudHN8Zm9yZWlnbmVyc3xjaGluZXNlIHBlb3BsZXxoYWl0aWFuc3xzb21hbGlzfGFmcmljYW5zfGxhdGlub3N8aGlz" +
  "cGFuaWNzfGNhdGhvbGljc3xjaHJpc3RpYW5zfGhpbmR1cykKKGpld3xqZXdzfGpld2lzaCBwZW9wbGV8YmxhY2tzfGJsYWNrIHBlb3BsZXxibGFjayBmb2xr" +
  "c3x3aGl0ZXN8d2hpdGUgcGVvcGxlfGFzaWFucz98YXNpYW4gcGVvcGxlfG1leGljYW5zP3xtdXNsaW1zP3xtb3NsZW1zP3xhcmFicz98Z2F5c3xnYXkgcGVv" +
  "cGxlfGxlc2JpYW5zfHRyYW5zfHRyYW5zIHBlb3BsZXx0cmFuc2dlbmRlcnM/fGltaWdyYW50cz98bWlncmFudHN8cmVmdWdlc3xpbGVnYWxzfGZvcmVpZ25l" +
  "cnN8d29tZW58ZmVtYWxlc3xnaXJsc3xjaGluZXNlfGNoaW5lc2UgcGVvcGxlfGphcGFuZXNlfGtvcmVhbnM/fGhhaXRpYW5zP3xzb21hbGlzP3xhZnJpY2Fu" +
  "cz98bGF0aW5vcz98aGlzcGFuaWNzP3xjYXRob2xpY3N8Y2hyaXN0aWFuc3xoaW5kdXM/fHNpa2hzP3xwYWtpc3RhbmlzP3xwYWxlc3RpbmlhbnM/fGlzcmFl" +
  "bGlzP3xkaXNhYmxlZCBwZW9wbGV8aG9tZWxlc3xob21vc2V4dWFscz98Z3lwc2llcykoPyEgcyApIChhbCApPyhzaG91bGR8c2h1ZHxkZXNlcnZlfGRlc2Vy" +
  "dmVzfG11c3R8bmVkfG5lZHN8aGF2ZXxoYXN8Z290YXxjYW4pKCB0byk/IChhbCB8anVzdCApPyhiZSB8Z2V0ICk/KGRpZXxkZWFkfGtpbGVkfHNob3R8aGFu" +
  "Z3xoYW5nZWR8aHVuZ3xseW5jaGVkfGdhc2VkfGJ1cm58YnVybmVkfHJhcGVkfGV4dGVybWluYXRlZHxkZXBvcnRlZHxnbyBiYWNrfHJvdHxlbnNsYXZlZHxz" +
  "bGF2ZXMpCihqZXd8amV3c3xqZXdpc2ggcGVvcGxlfGJsYWNrc3xibGFjayBwZW9wbGV8YmxhY2sgZm9sa3N8d2hpdGVzfHdoaXRlIHBlb3BsZXxhc2lhbnM/" +
  "fGFzaWFuIHBlb3BsZXxtZXhpY2Fucz98bXVzbGltcz98bW9zbGVtcz98YXJhYnM/fGdheXN8Z2F5IHBlb3BsZXxsZXNiaWFuc3x0cmFuc3x0cmFucyBwZW9w" +
  "bGV8dHJhbnNnZW5kZXJzP3xpbWlncmFudHM/fG1pZ3JhbnRzfHJlZnVnZXN8aWxlZ2Fsc3xmb3JlaWduZXJzfHdvbWVufGZlbWFsZXN8Z2lybHN8Y2hpbmVz" +
  "ZXxjaGluZXNlIHBlb3BsZXxqYXBhbmVzZXxrb3JlYW5zP3xoYWl0aWFucz98c29tYWxpcz98YWZyaWNhbnM/fGxhdGlub3M/fGhpc3Bhbmljcz98Y2F0aG9s" +
  "aWNzfGNocmlzdGlhbnN8aGluZHVzP3xzaWtocz98cGFraXN0YW5pcz98cGFsZXN0aW5pYW5zP3xpc3JhZWxpcz98ZGlzYWJsZWQgcGVvcGxlfGhvbWVsZXN8" +
  "aG9tb3NleHVhbHM/fGd5cHNpZXMpKD8hIHMgKSAoYXJlfHJ8aXMpKCBhbHwganVzdHwgbm90aGluZyBidXR8IHN1Y2h8IGxpa2V8IGF8IGZ1Y2tpbmd8IGRp" +
  "cnR5fCBsYXp5fCBsaXRlcmFseSkqICh2ZXJtaW58c3ViaHVtYW58c3ViaHVtYW5zfGFuaW1hbHM/fG1vbmtleXM/fGFwZXM/fHJhdHM/fGNvY2tyb2FjaHxj" +
  "b2Nrcm9hY2hlc3xyb2FjaGVzfHBhcmFzaXRlcz98ZmlsdGh8ZmlsdGh5fHNjdW18dHJhc2h8Z2FyYmFnZXxkaXNlYXNlfGNhbmNlcnxpbmZlcmlvcnxkaXNn" +
  "dXN0aW5nfGRlZ2VuZXJhdGVzP3xwZWRvcGhpbGVzP3xncm9tZXJzP3xjcmltaW5hbHM/fHRlcm9yaXN0cz98c2F2YWdlcz98dGhpZXZlc3xldmlsfGR1bWJ8" +
  "c3R1cGlkKQpnbyBiYWNrIHRvICh5b3VyfHVyfHlvfHRoZWlyKSAob3duICk/KGNvdW50cnl8bGFuZHxjYWdlfGp1bmdsZXx0cmV8dmlsbGFnZXxodXQpCmdv" +
  "IGJhY2sgdG8gKGFmcmljYXxtZXhpY298Y2hpbmF8aW5kaWF8YXNpYXxoYWl0aXxwYWtpc3Rhbnx0aGUganVuZ2xlfHRoZSB6b3x0aGUga2l0Y2hlbikKZ2V0" +
  "IGJhY2sgKGlufHRvKSB0aGUga2l0Y2hlbgood29tZW58d29tYW58ZmVtYWxlc3xnaXJsc3xzaGV8eW91KSAoYmVsb25nfGJlbG9uZ3N8c2hvdWxkIGJlfHNo" +
  "b3VsZCBzdGF5fG5lZCB0byBiZXxuZWRzIHRvIGJlKSBpbiAodGhlfGEpIGtpdGNoZW4KKGdvfHBpY2tpbmd8cGljayBzb21lfGJhY2sgdG8gcGlja2luZykg" +
  "KHBpY2sgKT9jb3Rvbgooa2lsfGhhbmd8bmVja3xyb3BlfHVuYWxpdmV8ZW5kKSAoeW91cnNlbGZ8dXJzZWxmfHlyc2VsZnx5b3Vyc2VsdmVzfHVyIHNlbGZ8" +
  "eW91ciBzZWxmKQooc2hvdHxzaG9vdHxvZikgKHlvdXJzZWxmfHVyc2VsZnx5cnNlbGYpIGluIHRoZSAoaGVhZHxmYWNlKQooZHJpbmt8c3dhbGxvdykgYmxl" +
  "YWNoCmdvIGRpZQooZW5kfHRha2UpIHlvdXIgKG93biApP2xpZmUKc2xpdCB5b3VyICh3cmlzdHM/fHRocm9hdCkKaG9wZSAoeW91fHV8aGV8c2hlfHlvdXIg" +
  "a2lkc3x5b3VyIGZhbWlseXx5b3VyIG1vbXxoaXMgZmFtaWx5fHVyIG1vbSkoIGFsfCBib3RoKT8gKGRpZXxkaWVzfGdldHM/IGNhbmNlcnxnZXRzPyByYXBl" +
  "ZHxnZXRzPyBhaWRzfGtpbCB0aGVtc2VsdmVzfGJ1cm4pCih3aGl0ZXxhcnlhbikgKHBvd2VyfHByaWRlIHdvcmxkd2lkZXxnZW5vY2lkZXxuYXRpb24pCnJh" +
  "Y2Ugd2FyCmJsb2QgYW5kIHNvaWwKZmluYWwgc29sdXRpb24KZ3JlYXQgcmVwbGFjZW1lbnQKa3Uga2x1eAooamV3c3x5b3UpIHdpbCBub3QgcmVwbGFjZSB1" +
  "cwpob2xvY2F1c3QgKGlzfHdhc3xuZXZlcnxkaWRudHxkaWQgbm90fGRpZG4gdHxzaG91bGQpKCBhfCBub3QpPyAoZmFrZXxsaWV8aG9heHxoYXBlbnxoYXBl" +
  "bmVkfGVub3VnaHxmaW5pc2hlZHxncmVhdHxnb29kfGdvZHxnb2QgdGhpbmd8cmlnaHQpCihwb3JjaHx5ZWxvd3xqdW5nbGUpIChtb25rZXl8bW9ua2V5c3xi" +
  "dW55fGJ1bmllcykKY2FtZWwgam9ja2V5cz8KY2hpbmcgY2hvbmcKc2xhbnQgZXllcz8KYW5jaG9yIGJhYih5fGllcykKYmF0dHkgKGJveXxtYW4pCmJhdHkg" +
  "KGJveXxtYW4pCmZ1ZGdlIHBhY2tlcnM/CihjYXJwZXR8cnVnKSBtdW5jaGVycz8KcGlsb3cgYml0ZXJzPwoodGhlfGF8dGhhdHx0aGlzfHRoZXNlfHRob3Nl" +
  "fHlvdXx1cnxkdW1ifHN0dXBpZHxkaXJ0eXxsYXp5fGZ1Y2tpbmd8ZnVja2lufG9sZHxiaWcpIG5lZ3JvKGU/cyk/Cm92ZW4gZG9kZ2Vycz8KY290b24gcGlj" +
  "a2Vycz8KbHluY2ggKGhpbXxoZXJ8dGhlbXxlbXx0aGF0fHRoaXN8eW91fHUpCmNoaWxkIHBvcm4KKHB1dG98cHV0YXxwaW5jaGV8bWFsZGl0b3xzdWNpb3xh" +
  "c3F1ZXJvc298Y29jaGlub3xwdXRvc3xwaW5jaGVzfG1hbGRpdG9zfHN1Y2lvcykgKG5lZ3Jvcz98aW5kaW9zP3xqdWRpb3M/fG1vcm9zP3xnaXRhbm9zP3xj" +
  "aGlub3M/fGdheXM/fGlubWlncmFudGVzfG11c3VsbWFuZXN8YXJhYmVzP3xob21vc2V4dWFsZXN8bXVqZXJlc3xoYWl0aWFub3M/fHZlbmV6b2xhbm9zPykK" +
  "KG5lZ3Jvcz98aW5kaW9zP3xqdWRpb3M/fG1vcm9zP3xnaXRhbm9zP3xjaGlub3M/fGdheXM/fGlubWlncmFudGVzfG11c3VsbWFuZXN8YXJhYmVzP3xob21v" +
  "c2V4dWFsZXN8bXVqZXJlc3xoYWl0aWFub3M/fHZlbmV6b2xhbm9zPykgZGUgbWllcmRhCihtdWVydGUgYXxtYXRhciBhfG1hdGVuIGF8bWF0YSBhfG9kaW8g" +
  "YSkoIHRvZG9zKT8gKGxvc3xsYXMpIChuZWdyb3M/fGluZGlvcz98anVkaW9zP3xtb3Jvcz98Z2l0YW5vcz98Y2hpbm9zP3xnYXlzP3xpbm1pZ3JhbnRlc3xt" +
  "dXN1bG1hbmVzfGFyYWJlcz98aG9tb3NleHVhbGVzfG11amVyZXN8aGFpdGlhbm9zP3x2ZW5lem9sYW5vcz8pCih2ZXRlfHZ1ZWx2ZXxyZWdyZXNhfGxhcmdh" +
  "dGV8cmVncmVzYXRlKSggeWEpPyBhIHR1IHBhaXMKXihlK2grICk/cHV0bytzPyQKZWggcHV0bwpwdXRvIHJldHJhc2FkbwpyZXRyYXNhZG8gbWVudGFsCnNh" +
  "bGVzPyAocmFjZXxwZHxuZWdyZXxuZWdyb3xiaWNvdHxmZXVqfGp1aWZzP3xqdWl2ZXM/fGFyYWJlcz98bm9pcnM/fG11c3VsbWFucz98Z2l0YW5zP3xyb21z" +
  "fGdheXM/fGhvbW9zZXh1ZWxzP3xjaGlub2lzfGltaWdyZXN8ZmVtZXN8YWZyaWNhaW5zPykKKGp1aWZzP3xqdWl2ZXM/fGFyYWJlcz98bm9pcnM/fG11c3Vs" +
  "bWFucz98Z2l0YW5zP3xyb21zfGdheXM/fGhvbW9zZXh1ZWxzP3xjaGlub2lzfGltaWdyZXN8ZmVtZXN8YWZyaWNhaW5zPykgZGUgbWVyZGUKbW9ydCBhdXg/" +
  "IChqdWlmcz98anVpdmVzP3xhcmFiZXM/fG5vaXJzP3xtdXN1bG1hbnM/fGdpdGFucz98cm9tc3xnYXlzP3xob21vc2V4dWVscz98Y2hpbm9pc3xpbWlncmVz" +
  "fGZlbWVzfGFmcmljYWlucz8pCihyZXRvdXJuZXxyZW50cmV8cmV0b3VybmV6fHJlbnRyZXopIGRhbnMgKHRvbnx2b3RyZXxsZXVyKSBwYXlzCihzdWljaWRl" +
  "fHR1ZXxwZW5kcykgdG9pCnZhIHRlIChzdWljaWRlcnxwZW5kcmV8dHVlcikKKGplIGRldGVzdGV8amUgaGFpc3x0dWV6fGdhemV6KSBsZXMgKGp1aWZzP3xq" +
  "dWl2ZXM/fGFyYWJlcz98bm9pcnM/fG11c3VsbWFucz98Z2l0YW5zP3xyb21zfGdheXM/fGhvbW9zZXh1ZWxzP3xjaGlub2lzfGltaWdyZXN8ZmVtZXN8YWZy" +
  "aWNhaW5zPyk=";
/** Ordinary things to say that have one of those in them: taken out before it's looked for. */
const CLEAR =
  "c3BpYyhrKT8gYW5kIHNwYW4KaG9tbyBzYXBpZW5zCihlbnxkdXxkZXxsZXx1bnxzb258bW9ufGxldXJ8bm90cmV8dG9uKSByZXRhcmQKcmV0YXJkIChkZXxk" +
  "dXxzdXIpCnNxdWF3ICh2YWxleXxsYWtlfHBlYWt8Y3JlaykKKHZhbnxkaWNrIHZhbikgZHlrZQpjb24gKHJhcGlkc3x2YWxleXxjcmVrfGhvdW5kfGhvdW5k" +
  "c3xkb2d8ZG9nc3xodW50aW5nKQpkbyB3b3AKKHF1ZXxuaXxkZXxhbHxidWVufHB1cm98dW58ZWwpIHBlZG9zPwpob25reSA/dG9ua3M/Cmtpa2UgaGVybmFu" +
  "ZGV6CihrYWZpcnxrYWZmaXIpIGxpbWVzPwpyb3lhbCB0cm9vbgpoYXRlICh0aGUgKT8od2hpdGVzfGJsYWNrcykgKGplcnNleXM/fHVuaWZvcm1zP3x1bmlz" +
  "KQptaWRnZXQgKGZvb3RiYWx8bGVhZ3VlfGhvY2tleXxyYWNpbmd8Y2FyKQooY2hpbmt8Y2hpbmtzKSBpbiAodGhlfGhpc3xoZXJ8dGhlaXJ8b3VyfHRoYXR8" +
  "aXRzKSBhcm1vdT9yCmdyYW1hciBuYXppcz8Kc291cCBuYXpp";
/** Swearing. In a name only: in the talk it's a football night (the user, 2026-12-25: "I'm not worried about swearing"). */
const SWEARS_IN =
  "ZnVjayBtb3RoZXJmIGJsb3dqb2IgaGFuZGpvYiBjdW1zaG90IHB1c3N5IHBlbmlzIHZhZ2luYSBkaWxkbyBtYXN0dXJiYXQgamVya29mZiBlamFjdWxhdCBj" +
  "cmVhbXBpZSBkZWVwdGhyb2F0IGdhbmdiYW5nIG51dHNhY2sgYmFsbHNhY2sgY29ja3N1Y2sgZGlja2hlYWQgYnV0dGZ1Y2sgd2FuayBwZW5kZWpv";
/** The same as a word of its own, and who nobody can say they are. */
const SWEARS =
  "Y3VtIGN1bXMgY29jayBjb2NrcyBkaWNrIGRpY2tzIHRpdCB0aXRzIHRpdHRpZXMgYm9vYiBib29icyBudWRlIG5ha2VkIGhvcm55IG1pbGYgYW5hbCBhbnVz" +
  "IHNleCBzZXh0IHNlbWVuIGNsaXQgdHdhdCBwcmljayBiaXRjaCBiaXRjaGVzIGJpdGNoaW4gaG9lIGhvZXMgdGFyZCBuaXBzIG5lZ3JvIG5lZ3JvcyBwdXRh" +
  "IHB1dGFzIHB1dG8gcHV0b3Mgc2hpdCBjcmFwIHBpc3MgcGlzc2VkIGFzcyBhc3Nob2xlIGFyc2UgYmFzdGFyZCBkYW1uIGRhbW5pdCBkb3VjaGUgdHVyZCBm" +
  "YXJ0IHBvb3Agc2F0YW4gYWRtaW4gbW9kZXJhdG9yIHN1cHBvcnQgc3RhZmYgb2ZmaWNpYWwgZ2FtZXlvdXJzaG93IHN5c3RlbSBjb21wdXRlciBzZXh5IHNo" +
  "aXRoZWFkIGJ1bGxzaGl0IGRpcHNoaXQgc2hpdGZhY2UgYmF0c2hpdCBob3JzZXNoaXQgc2hpdGJhZyBqYWNrYXNzIGR1bWJhc3MgZHVtYmFyc2UgZmF0YXNz" +
  "IGRvdWNoZWJhZyBwaXNzaGVhZCBib3Q=";
/** What a starred word is taken for swearing over: it fits that as well. */
const BOTH =
  "c2x1dCBzbHV0cyBwaWtleSBkYWdvIGRhZ29zIGNvb25zIGZhZ3Mgc3BpY3Mgc3BpY2tz";
/** Words with one of any of those inside them, or a letter off one, that are nobody's business. */
const FINE =
  "c2N1bnRob3JwZSByYWNjb29uIHJhY2Nvb25zIHR5Y29vbiB0eWNvb25zIGNvY29vbiBjb2Nvb25zIHN3YW5rIHN3YW5reSB3YW5rZWwgaGFuY29jayBwZWFj" +
  "b2NrIGNvY2t0YWlsIGNvY2t0YWlscyBkaWNrZW5zIGRpY2tzb24gZGlja2Vyc29uIGNoaW5rYXBpbiBkeWtzdHJhIGR5a2VzIGtsb25kaWtlIHZhbmR5a2Ug" +
  "cGFjaGlua28gc25pZ2dlciBzbmlnZ2VycyBzbmlnZ2VyaW5nIHNuaWdnZXJlZCBwb2xsYWNrIGphcHAgcmFwcGUgd29vcCByYXBwZWQgcmFwcGluZw==";
/** The worst of them, that a letter off is still one of ("a letter added, two swapped, a vowel changed": nearly()), and only where it's no other word. */
const CORE =
  "bmlnZ2VyIG5pZ2dlcnMgbmlnZ2EgbmlnZ2FzIG5pZ2dheiBmYWdnb3QgZmFnZ290cyB0cmFubnkgdHJhbm5pZXMgcmV0YXJkIHJldGFyZHMgcmV0YXJkZWQg" +
  "d2V0YmFjayB3ZXRiYWNrcyB0b3dlbGhlYWQgcmFnaGVhZCBzYW5kbmlnZ2Vy";
/** The shapes the commonest are respelled in, a pattern each. */
const SHAPES =
  "Xms/bitbaWV5XStbZ3FdezIsfShbYWVvdV0raCp8W2FlaW91XSpyKylbc3pdKiQKXm4rW2l5XStiezIsfShhK2gqfGUrcispW3N6XSokCl5uK1tncV17Mix9" +
  "KFthZXVdK2gqfFthZWlvdV0qcispW3N6XSokCl5zP3IrW2VhXStnezIsfVtpZV0rbiskCl5mK1thZV0rW2dxXStbYWVpb3V5XSp0KyhyP3l8W3N6XSt8aXNo" +
  "fGVkKT8kCl5mK1tncV0rdCtbc3pdKiQKXnM/dCtvK2d7Mix9YStmKyQKXnQrcitbYWVdKm57Mix9KHl8aWV8ZXkpW3N6XSokCl5yK1tlaV0rdCtbYWV1XSpy" +
  "K2QrKFtzel0rfGVkfHM/aD8pPyQKXmsreStrK2UrW3N6XSokCl5jaCtbaXldbitba3FdK1tzel0qJA==";
/** And with a space put in it. */
const GAPS =
  "Xm5baXldK1tncV17Mix9W2Flb3VdK1tyaF0/W3N6XSokCl5mW2FlXStbZ3FdezIsfVthZWlvdXldKnRbc3pdKiQ=";
/** Two words, though they're one of those with nothing between. */
const TWO =
  "d2V0IGJhY2sKd2V0IGJhY2tzCnJhZyBoZWFkCnRvd2VsIGhlYWQKdHJhbiBueQ==";
/** Words that are only near one of those: scripts/dev-test/filter-words.js finds them, in three languages, every team, every player and every town. */
const NEAR =
  "bmlnZXIgbmllZ2EgbmllZ2FzIHJld2FyZGVkIHJlZ2FyZGVkIHJlZ2FyZCByZWdhcmRzIHJld2FyZCByZXdhcmRzIHR5cmFubnkgcmV0YXJkZXIgcmV0YXJk" +
  "ZSByZXRhcmRlZSByZXRhcmRlZXMgcmV0YXJkZXMgcmV0YXJkZXogcmV0YXJkYXIgcmV0YXJkbyBzYWdnaW4gcmVuYXJkIHJlbmFyZHMgcmV0YXI=";
/** Other letters that look like ours, each line's after the one they're taken for: Unicode's own table of them (confusables.txt), but for what LIKE has. */
const MORE =
  "YeKNuvCdvZrqraTwnb2q6q264ZeF6pOu8Ja9gPCQiqAKYvCdiIfGhd+V6q6f4ZGy4Zav8Ja7kfCQjJzqnrXisoPhj7zhl7fqlZfqk5DwkIqC8JCKofCQjIEK" +
  "Y/CdhLTisqXhsoPhgIThgZrqrq/wkJC98J+djPCRo6nwkaOy6pOa8JCKovCQjILwkJSbCmTwkIaL6q634ZGv6pOS6q2w4Zee4Zeq6pOTCmXihK7qrLLSveKL" +
  "v/CdvoHitLnqrbzql4vqk7DwkaOG8JGjjvCQioYKZvCQhb7qrLXqnpnKhOG6ndaE8J2Ik9+T4Za06pOd8JGjgvCQiofwkIql8JCUpQpn4baDxo3WgequkOGP" +
  "u+qTlgpo4rSZ1bDqrpLiso/qrovhlbzqk6fwkIuPCmnijbPJqeKyk+qZh9aC6q218JGjgwpqyLfwnZql1bXKneqtu+GSjeqTmQpr4rKV6q624ZuV6pOX8JCU" +
  "mAps77ix4KWk6qOO4YGK6qmd8JGBh/CRg4DwkYWB8JGHhfCRj5TwkZGL8JGZgfCRsYHXgPCRl4Xihr/iiKPij73ilILvv6jilIPwnYSA2aHbsfCQjKDwkLO6" +
  "8JG3ofCdjbfwnoWB8J6jh/CetIHqoLDqn77JqeqegceA4rKT15XXn9in8J64gPCeuoDvuo7vuo3fiuK1iuK1j/CRt5rhm4Hhm5DwkLOl8JCwvuqVr/CWu4Xq" +
  "k7Lwlryo8JCKivCQpKbwkIyJ8JCUjvCWtaPwnYiq4rOR6q6u4ZKq6pOh8Ja8lvCRo4PwkaOS8JCRg/CQlKYKbc+74rKZ6q6H4Zew4ZuW8JCwoeqTn/CQirDw" +
  "kIyRCm7VuNW84rKb8JGqvuqToPCQlJMKb+CwguCyguC0guC2gvCRjILgpabgp6bgqabgq6bgrabgr6bgsabgtabguZDgu5DhgYDhn6DhqoDhqpDwkZOQ2aXb" +
  "teG0keqsveKyn8+t4bKC4YO/1oXXodmH8J64pPCeuoTvu6vvu6zvu6rvu6navu+urO+ure+uq++uqtuB766o766p766n766m25XgoYDfi+C0oOGvquGAnfCQ" +
  "tIfwkYSk4amF8JCTquGEi+OFh+++t+GGvPCRo4jwkaOX8JCkrPCQkKzfgOCzpuOAh/CRo6Dwkbeg8J6FgPCei7DitZThi5DgrKDwkLCX8JarqeqTs/CRo5Xw" +
  "kIqS8JCKq/CQjI/wkJSWCnDijbTDvsa/z7jisqPis4/qrrLhka3qk5HwkIqVCnHVo9Wm4rWVCnLqrYfqrYjhtKbisoXqroHwlqiZ8J2IlsmN6q2x6q6i8JCT" +
  "nOGWh+qTo/CWvLUKc8a94LSf6q6q8JGjgfCQkYjitJ3hg73Vv+qupeqVtvCWq5bqk6Lwlry68JCKlgp04oqk4p+Z8J+dqPCdjbPisqffoOqtsuqUi+OEkuqT" +
  "lPCWvIrwkaOc8JCKl/CQirHwkIyV5LiFCnXqnp/qrY7qrZLKi9W98JCTtvCRo5jiiKrii4PhiIDhkYzqk7Twlr2CCnbiiKjii4HXmPCRnIbqrqnwkaOA8Jy7" +
  "vPCdiI3wnoWF2afbt+K0uOGQr/CQsJ/qm5/qk6bwlryI8JCUnQp34qei8J29vcmv6p+64rK91J3VofCRnIrwkZyO8JGcj+qug+qupPCdiIzwkaOm8JGjr+qT" +
  "qgp44Zmu4qSr4qSs4qiv4Z2j4a+s4ZWB4ZW98JCzguGZreKVs/CQjKLwkLO88JGjrOqtk+KyreK1neGzteGat/CQsJPqk6vwkIqQ8JCKtPCQjJfwkJSnCnnJ" +
  "o+G2jOG7v+qtmuKyqeGDp/CRo4TwkaOc34zqrbnqro3wkLCg44Sa6pOs8Ja9g/CQirLkuKsKeuKxrOKyjeK0requk/CRo6XwkIu1zrbwnZqt8J2bp/CdnKHw" +
  "nZ2b8J2elfCRqrzqm4nqk5zwkaOJ8JCUhw==";
/** Letters no room's given. */
const CODES =
  "RkNLIENOVCBOR1IgTkdHIEZHVCBGR0cgRkdaIEJUQ0ggRENLIENDSyBDUUsgUFJOIFJQRCBSUFIgUlBUIEtLSyBUV1QgV05LIENMVCBIVExSIEtMTCBEVEgg" +
  "Qk1CIFBERiBLWUsgRExEIEdURlggV1RGIExNRiBGUUsgUU5UIERRSyBEWEsgREdHIEhXUiBXSFIgR0ZZIE5aUiBKWlo=";

const read = (x: string, by = " ") => new TextDecoder().decode(Uint8Array.from(atob(x), (c) => c.charCodeAt(0))).split(by);
/** A letter once, however often it's typed, on both sides of a pattern. */
const once = (x: string) => x.replace(/(.)\1+/g, "$1");
/** A listed word as it's looked for: each of its letters as often as it has it, or oftener. "Hittler" is one; a word with one of a letter that it has two of isn't. */
const run = (w: string, like = false) => w.replace(/(.)\1*/g, (m, c: string) => (like && c === "i" ? `(?:i{${m.length},}|l)` : `${c}{${m.length},}`));
const inside = (xs: string[]) => new RegExp(xs.map((w) => run(w, true)).join("|"));
const alone = (xs: string[]) => new RegExp(`^(${xs.map((w) => run(w)).join("|")})$`);
const [hateIn, hate, swearsIn, swears] = [HATE_IN, HATE, SWEARS_IN, SWEARS].map((x) => read(x));
const [HATED_IN, HATED, SWORN_IN, SWORN] = [inside(hateIn), alone(hate), inside(swearsIn), alone(swears)];
/** Any of the long ones, wherever it is in something that's been spelled out: nobody spells "raccoon". */
const SPELLED = inside(hate.filter((w) => w.length > 5));
const [OKAY, EITHER] = [new Set(read(FINE)), new Set(read(BOTH))];
const SAYING = new RegExp(`(^|[^a-z])(${read(SAID, "\n").join("|")})(?![a-z])`);
/** The same with nothing between its words, for one spelled out a letter at a time. */
const TIGHT = new RegExp(read(SAID, "\n").filter((x) => /[ s]/.test(x)).map((x) => once(x.replace(/ [?*+]?/g, "").replace(/\\s[?*+]?/g, ""))).join("|"));
const CLEARED = new RegExp(`(^|[^a-z])(${read(CLEAR, "\n").join("|")})(?![a-z])`, "g");
const BAD_CODES = read(CODES);
const [THE_WORST, NEARLY] = [read(CORE), new Set(read(NEAR))];
const [APART, BACKWARDS] = [new Set(read(TWO, "\n")), new Set([...THE_WORST, ...hateIn].filter((w) => w.length > 4).map((w) => [...w].reverse().join("")).filter((w) => !NEARLY.has(w)))];
const [SHAPED, GAPPED] = [SHAPES, GAPS].map((x) => new RegExp(read(x, "\n").join("|")));

/** Other alphabets' letters, and what stands in for one, by how they look. */
const LIKE: Record<string, string> = Object.fromEntries([
  ...read(MORE, "\n").flatMap((l) => ((k) => [...l.slice(k.length)].map((x) => [x, k]))(l[0])),
  ...Object.entries({
    a: "аαɑ@4∂ᴀ", b: "ьЬвβ8ʙ", c: "сϲς¢©ᴄ", d: "ԁđðᴅ", e: "еєε3€эᴇ", f: "ƒϝ", g: "ɡԍ9ɢ", h: "һнʜ", i: "іιї1!|¡ıɪи", j: "јϳᴊ", k: "кκᴋ", l: "ӏłʟ",
    m: "мᴍ", n: "пηɴ", o: "оοσ0øөᴏ", p: "рρᴘ", q: "ԛ", r: "гяʀ", s: "ѕ5$§ꜱ", t: "тτ7+†ᴛ", u: "υцμᴜ", v: "ѵνᴠ", w: "ѡωшщᴡ", x: "хχ×", y: "уγүʏ", z: "ᴢ", d2: "д", l2: "л",
  }).flatMap(([k, xs]) => [...xs].map((x) => [x, k[0]])),
]);
/** Letters drawn as pictures, which nothing takes for letters but a person: flags, and letters in black boxes and balloons. */
const pictured = (x: string) => x.replace(/[\u{1f1e6}-\u{1f1ff}\u{1f150}-\u{1f169}\u{1f170}-\u{1f189}]/gu, (c) => ((n) => String.fromCharCode(97 + n - (n >= 0x1f1e6 ? 0x1f1e6 : n >= 0x1f170 ? 0x1f170 : 0x1f150)))(c.codePointAt(0)!));
/** Upside down is read from the other end. These are only ever that. */
const FLIPPED: Record<string, string> = { ɐ: "a", ɔ: "c", ǝ: "e", ɟ: "f", ƃ: "g", ᵷ: "g", ɥ: "h", ᴉ: "i", ı: "i", ɾ: "j", ʞ: "k", ɯ: "m", ɹ: "r", ʇ: "t", ʌ: "v", ʍ: "w", ʎ: "y", u: "n", n: "u", d: "p", p: "d", b: "q", q: "b" };
const turned = (x: string) => ((x.match(/[ɐɔǝɟƃᵷɥᴉɾʞɯɹʇʌʍʎ]/g)?.length ?? 0) < 2 ? null : [...x.toLowerCase()].reverse().map((c) => FLIPPED[c] ?? c).join(""));
/** As it reads: plain small letters, with whatever isn't one a space. */
export const plain = (x: string) =>
  [...x.normalize("NFKD").replace(/[̀-ͯ​-‏⁠﻿­]/g, "").toLowerCase()]
    .map((c) => LIKE[c] ?? c)
    .join("")
    .replace(/[^a-z]+/g, " ")
    .trim();
/** What's only there to be loud isn't a letter: "!!" at the end of a word is no "ii". */
const calm = (x: string) => x.replace(/[!¡|]+(?=[\s"'”’)?.,…]|$)/g, " ");
/** The same, with figures left as figures: "35" in a sentence isn't "es". */
const spoken = (x: string) => plain(calm(x).replace(/(^|\s)[\d$.,:&+!-]+(?=\s|$)/g, " "));

/** The words in it, and any run of single letters as the word they spell. */
function wordsOf(x: string): string[] {
  const parts = spoken(x).split(" ").filter(Boolean);
  const out = [...parts];
  let run = "";
  for (const p of [...parts, "--"]) {
    if (p.length === 1) run += p;
    else {
      if (run.length > 2) out.push(run);
      run = "";
    }
  }
  return out;
}

function bad(word: string, name: boolean): boolean {
  if (OKAY.has(word) || OKAY.has(word.replace(/s$/, ""))) return false;
  return HATED_IN.test(word) || HATED.test(word) || (name && (SWORN_IN.test(word) || SWORN.test(word)));
}
/** A star stands for any one letter, and three or more for a few: "H****r". */
const starred = (x: string, name: boolean) =>
  x
    .toLowerCase()
    .split(/\s+/)
    .map((w) => w.replace(/^[^a-z*#_]+|[^a-z*#_]+$/g, ""))
    .some((w) => /^[a-z]+[*#_]+[a-z]+$/.test(w) && ((r) => [...hateIn, ...hate].some((b) => !EITHER.has(b) && r.test(b)) || (name && [...swearsIn, ...swears].some((b) => b.length > 3 && r.test(b))))(new RegExp(`^${w.replace(/[*#_]+/g, (m) => (m.length < 3 ? ".".repeat(m.length) : ".{2,6}"))}$`)));
/** Spelled out a letter at a time, with spaces or marks between: every run of them, as one word. Not a score or a set of numbers. */
function spelled(x: string): string[] {
  const out: string[] = [];
  let run = "";
  for (const p of [...calm(x).split(/[\s._*#~,/|-]+/), "----"]) {
    const l = [...p].length === 1 ? plain(p) : "";
    if (l.length === 1) run += /\d/.test(p) ? l.toUpperCase() : l;
    else {
      if (run.length > 2 && (run.match(/[a-z]/g)?.length ?? 0) * 2 > run.length) out.push(run.toLowerCase());
      run = "";
    }
  }
  return out;
}
/** One with stars in it, spelled out: "H * * * * r" is one word. */
const stars = (x: string) => x.replace(/(?<![^\s])[^\s._-](?:[ ._-]+[^\s._-](?![^\s._-]))+/g, (m) => (m.includes("*") || m.includes("#") ? m.replace(/[ ._-]+/g, "") : m));
/** Bits of a word with spaces put in it: "Hi tl er". */
function bits(parts: string[]): boolean {
  let run = "";
  let n = 0;
  for (const p of [...parts, "----"]) {
    if (p.length <= 3 && p !== "----") (run += p), n++;
    else {
      if (n > 1 && HATED_IN.test(run)) return true;
      [run, n] = ["", 0];
    }
  }
  return false;
}
/** What isn't words: names in three brackets, the crooked cross, and a number that's only ever a salute where it isn't yards. */
const SIGNS = /\([ .]*\([ .]*\([^()]+\)[ .]*\)[ .]*\)|[\u5350\u534d]|(^|[^\d.:-])1+[ ./]{0,3}4[ ./]{0,3}8[ ./]{0,3}8(?!\d|[:-]\d| ?(yards?|yds?|rushing|receiving|passing|points|pts|total))/i;
/** Whether it's one of the worst of them respelled: a shape they're written in, or one letter off (one more, one less, another, or two the wrong way round). */
function nearly(w: string): boolean {
  if (w.length < 3 || w.length > 14 || OKAY.has(w) || NEARLY.has(w) || NEARLY.has(w.replace(/s$/, ""))) return false;
  if (SHAPED.test(w) || BACKWARDS.has(w)) return true;
  // The first letter's the one that says which word it is: "bigger" isn't one.
  return w.length > 4 && THE_WORST.some((b) => Math.abs(b.length - w.length) < 2 && (w[0] === b[0] || (w[0] === b[1] && w[1] === b[0])) && oneOff(w, b));
}
function oneOff(a: string, b: string): boolean {
  if (a === b) return true;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const [x, y] = [a.slice(i), b.slice(i)];
  return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1) || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
}
/** A line as somebody would read it, whatever's been done to it: as it's written; with what's been put inside its words taken out ("ab/cd", "ab🔥cd", "a(b)cd"); upside down; and by its sound. */
function readings(raw: string): string[] {
  const shut = raw.replace(/(?<=[\p{L}\p{N}])(?!['’](?:s|t|d|m|re|ll|ve)(?![\p{L}\p{N}]))[^\p{L}\p{N}\s]+(?=[\p{L}\p{N}])/giu, "");
  const over = turned(raw);
  const drawn = DRAWN.reduce((x, [from, to]) => x.replaceAll(from, to), raw);
  return [...new Set([raw, shut, shut.replace(/ph/gi, "f").replace(/q(?!u)/gi, "g"), ...(over ? [over] : []), ...(drawn !== raw ? [drawn] : [])])];
}
/** Letters built out of marks, the longest first. */
const DRAWN: [string, string][] = [["|\\|", "n"], ["|/|", "n"], ["/\\/", "n"], ["|-|", "h"], ["|_|", "u"], ["(_)", "u"], ["/\\", "a"], ["\\/", "v"], ["()", "o"], ["[]", "o"], ["{}", "o"], ["|<", "k"], ["|)", "d"], ["|>", "p"], ["|=", "f"]];
const foul = (typed: string, name = false): boolean => {
  // Wide letters, crossed-out ones and marks nobody can see are the letters they look like.
  const raw = pictured(typed.normalize("NFKC")).replace(/[\u0334-\u0338\u200b-\u200f\u2060\ufe00-\ufe0f\ufeff\u00ad]/g, "");
  if (SIGNS.test(raw)) return true;
  return readings(raw).some((x) => said(x, name)) || paired(raw);
};
/** Two letters that look like one: "rn" is an m, "vv" a w, "cl" a d. Word by word, and only ever for a slur: "click" is a word, and so's the Spanish for an oven. */
const paired = (x: string) =>
  spoken(x)
    .split(" ")
    .filter((w) => /rn|vv|cl/.test(w) && !/^hornos?$/.test(w))
    .map((w) => w.replace(/rn/g, "m").replace(/vv/g, "w").replace(/cl/g, "d"))
    .some((w) => bad(w, false) || nearly(w));
const said = (raw: string, name: boolean): boolean => {
  // The country has a capital, and one g.
  const x = raw.replace(/\bNiger(ia|ian|ians|ien|iens)?\b/g, " ").replace(/\bnigeri(a|ans?)\b/g, " ").replace(/\bKik\u00e9\b/g, " ");
  const talk = once(spoken(x)).replace(CLEARED, " ");
  const clear = CLEARED.test(once(spoken(x)));
  CLEARED.lastIndex = 0;
  const words = clear ? wordsOf(talk) : wordsOf(x);
  const parts = spoken(x).split(" ").filter(Boolean);
  return (
    words.some((w) => bad(w, name) || nearly(w)) ||
    SAYING.test(talk) ||
    bits(parts) ||
    parts.some((w, i) => GAPPED.test(w + (parts[i + 1] ?? "")) || (!!parts[i + 1] && THE_WORST.includes(w + parts[i + 1]) && !APART.has(w + " " + parts[i + 1])) || (w.length < 4 && GAPPED.test(w + (parts[i + 1] ?? "") + (parts[i + 2] ?? "")))) ||
    [x, stars(x), x.replace(/(\p{L})\1{2,}/gu, "$1")].some((y) => starred([...y.toLowerCase()].map((c) => (/[!1|*#_]/.test(c) ? c : (LIKE[c] ?? c))).join(""), name)) ||
    spelled(x).some((w) => bad(w, name) || TIGHT.test(once(w)) || TIGHT.test(w) || SPELLED.test(w) || hate.some((h) => h.length > 3 && !EITHER.has(h) && (w.endsWith(h) || w.startsWith(h)))) ||
    // Bits joined by marks ("H.i.t.l.e.r", "Hit-ler") are one word; a name is one, all of it.
    x.split(/\s+/).some((w) => /[\p{L}\p{N}][._*#~-]+[\p{L}\p{N}]/u.test(w) && bad(plain(w).replace(/ /g, ""), name)) ||
    (name && bad(plain(x).replace(/ /g, ""), true))
  );
};

/** A number long enough to ring, however it's broken up, and one said as words. */
const DIGIT: Record<string, string> = { zero: "0", oh: "0", one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9" };
const longNumber = (x: string) =>
  /\d{7}/.test(
    x
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[a-z]+/g, (w) => DIGIT[w] ?? w)
      .replace(/[\s().+\-_/,*#]+/g, "")
  );
const ENDS = "com|net|org|io|gg|co|me|tv|app|ly|xyz|info|link|site|online|dev|us|uk";
const LINK = new RegExp(`://|www\\.|[a-z0-9-]+\\.(${ENDS})\\b|\\b[a-z0-9-]+ ?(\\(dot\\)|\\[dot\\]| dot ) ?(${ENDS})\\b|(^|\\s)@\\w|\\w@\\w|(?<!\\p{L})(discord|telegram|whatsapp|snapchat|kik|onlyfans)(?!\\p{L})`, "iu");
const link = (x: string) => LINK.test(x.normalize("NFKC"));

const tidy = (x: string, max: number) =>
  [...x.normalize("NFC").replace(/[\p{Cc}\p{Cf}\p{Co}]/gu, (c) => (c === "‍" ? c : /[\u200b-\u200f\u2060\ufeff\u00ad]/.test(c) ? "" : " ")).replace(/\p{M}{3,}/gu, "").replace(/\s+/g, " ").trim()].slice(0, max).join("").trim();

/** A name as it'll be shown, or null for one that can't be. */
export function nameOf(raw: unknown): string | null {
  const x = tidy(typeof raw === "string" ? raw : "", NAME_MAX);
  // All that was typed, not only what fits: cut short, the end of it is what would have given it away.
  if (foul(tidy(typeof raw === "string" ? raw : "", 200), true)) return null;
  if (!/[\p{L}\p{N}]/u.test(x) || foul(x, true) || link(x) || longNumber(x) || /[@<>/\\]/.test(x)) return null;
  return x;
}
/** What it comes to beside another name: "S a m", "Sаm" and "SAM" are Sam, and so's "Sarn" (rn is an m, vv a w, cl a d). */
export const alike = (x: string) => once(plain(x).replace(/ /g, "").replace(/rn/g, "m").replace(/vv/g, "w").replace(/cl/g, "d").replace(/i/g, "l")) || x.trim().toLowerCase();
/** What somebody typed, as it goes, or why it can't (and what it would have been: in a public lobby it's still on their own phone, room.ts `type`). */
export function textOf(raw: unknown): { text: string } | { why: "word" | "link"; was: string } {
  // A letter held down is three of it: "aaaaaaaa" took three lines of everybody's phone.
  const text = tidy(typeof raw === "string" ? raw : "", TEXT_MAX).replace(/(.)\1{3,}/gu, "$1$1$1");
  if (!text || foul(text)) return { why: "word", was: text };
  if (link(text) || longNumber(text)) return { why: "link", was: text };
  return { text };
}
/** Whether it's one of those, for whatever's typed in the app (src/lib/server/typed.ts): a slur, or hate said without one. `name`: something's name, read as one word too.
 *  Swearing's fine in either (the user, 2026-12-25). `but`: words that are somebody's own name here, which a slur can be: a castaway called Dyke. */
export function hateful(raw: string, { name = false, but = null }: { name?: boolean; but?: RegExp | null } = {}): boolean {
  const x = tidy(raw, 4_000);
  const read = but ? x.replace(but, " ") : x;
  return !!read && (foul(read) || (name && ((w) => bad(w, false) || nearly(w))(plain(read).replace(/ /g, ""))));
}
/** Sent a piece at a time: "ab", then "cd". `before`: what they've said just now, the oldest first. */
export function pieced(before: string[], raw: string): boolean {
  const x = tidy(raw, TEXT_MAX);
  const last = before.at(-1);
  if (!last || !x) return false;
  let from = before.length;
  while (from > 0 && [...before[from - 1]].length <= 3) from--;
  const run = before.slice(from);
  // Two halves, each all there was of its line; or a few letters at a time. "Chin", then "king", is nothing.
  const halves = /\s/.test(last + x) ? "" : plain(last + x).replace(/ /g, "");
  return (halves.length > 4 && (hateIn.includes(halves) || HATED.test(halves) || nearly(halves))) || (run.length > 1 && [...x].length <= 3 && foul(run.join("") + x));
}
/** Whether it's doing its job: asked as each room wakes. */
export function works(): boolean {
  try {
    return nameOf("Priya") === "Priya" && nameOf("Hitler") === null && "why" in textOf("H i t l e r") && "text" in textOf("What the hell was that") && "why" in textOf("call me 555 010 4477") && "text" in textOf("Watch the left side");
  } catch {
    return false;
  }
}

/** Whether four letters can be a room's: never three the same, nor anything somebody would read into them. */
/** Whether letters with no vowel among them are one of the listed words with its own taken out, a V read as a U, a Q as an O or a G and a Z as an S: for what's dealt from more letters than a room's (a private
 *  lobby's: src/lib/server/letters-gate.ts). */
export function bare(c: string): boolean {
  const lists = (BARE ??= new Set([...hateIn, ...hate, ...swearsIn, ...swears].flatMap((w) => ((x) => [x, once(x), x.replace(/ck/g, "k"), x.replace(/ph/g, "f")])(w.replace(/[aeiouy]/g, ""))).filter((x) => x.length > 2)));
  const as: Record<string, string[]> = { v: ["", "v"], q: ["", "g", "q"], z: ["s", "z"] };
  const forms = [...c.toLowerCase()].reduce((out, l) => out.flatMap((x) => (as[l] ?? [l]).map((y) => x + y)), [""]);
  return forms.some((x) => x.length > 2 && (lists.has(x) || (x.length > 3 && x.endsWith("s") && lists.has(x.slice(0, -1)))));
}
let BARE: Set<string> | null = null;
export const codeOk = (c: string) => c.length === 4 && [...c].every((x) => LETTERS.includes(x)) && ![...c].some((x) => c.split(x).length > 3) && !BAD_CODES.some((b) => c.includes(b));
export function codeFrom(random: () => number): string {
  for (;;) {
    const c = Array.from({ length: 4 }, () => LETTERS[Math.floor(random() * LETTERS.length)]).join("");
    if (codeOk(c)) return c;
  }
}
