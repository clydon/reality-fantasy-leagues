// A tap that came before the page's code did (scripts/play/build.js puts a line in the page that keeps it): answered once the code's here.
declare global {
  interface Window {
    __taps?: Record<string, string>;
  }
}
/** The one kept under this name, once. */
export function taken(name: string): string | null {
  const t = window.__taps?.[name] ?? null;
  if (t) delete window.__taps![name];
  return t;
}
/** The line itself: any answer or pick, by the name of what it's in. */
export const TAPS = `window.__taps={};addEventListener("click",function(e){if(window.__here)return;var b=e.target.closest&&e.target.closest("[data-mid-answer],[data-vote]");if(!b)return;var a=b.dataset.midAnswer;window.__taps[a?"answer":"vote"]=a||b.dataset.vote;b.setAttribute("data-kept","")},true)`;
