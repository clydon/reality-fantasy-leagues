import type { Metadata } from "next";
import { APP_CACHE } from "@/lib/kept-app";
import { releaseName } from "@/lib/server/kept-app";
import { KeptApp } from "@/new/kept-app/app";

export const metadata: Metadata = { title: "Game Your Show", robots: { index: false, follow: false } };

// The app a phone keeps for when there's no signal (docs/RELEASE-OFFLINE.md): public/sw.js takes this page with everything it names, all of one release, and hands it over in place of a page that couldn't
// be had. So there's nothing in it of whoever's asking, nor of any address.
//
// The script is its own watch: one that hasn't drawn anything (a file of it gone or spoilt, code that throws as it starts) is taken off the phone there and then, that release isn't kept again, and
// what comes in its place is the page they'd have had without it (offline.html). It hangs on none of the app's own files, which is the point of it.

/** Long for the slowest phone to start it; a file that doesn't come, or can't be read, is known at once. */
const START_MS = 15_000;
const watch = (release: string) => `(function(){var r=${JSON.stringify(release)},p=${JSON.stringify(APP_CACHE)},done=0;
function fail(){if(done)return;done=1;var go=function(){location.reload()};setTimeout(go,3000);if(!window.caches)return go();
caches.keys().then(function(k){return Promise.all(k.filter(function(x){return x.indexOf(p)===0}).map(function(x){return caches.delete(x)}))}).then(function(){return caches.open(p+"note")}).then(function(c){return c.put("/note",new Response(JSON.stringify({bad:r})))}).then(go,go)}
addEventListener("error",function(e){var t=e.target;if(!window.__gysApp&&t&&(t.tagName==="SCRIPT"||(t.tagName==="LINK"&&t.rel==="stylesheet")||e.error instanceof SyntaxError))fail()},true);
addEventListener("gys-app-failed",fail);
setTimeout(function(){if(!window.__gysApp)fail()},${START_MS})})()`;

export default async function KeptAppPage() {
  const release = (await releaseName()) ?? "";
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: watch(release) }} />
      <meta name="gys-release" content={release} />
      <KeptApp />
    </>
  );
}
