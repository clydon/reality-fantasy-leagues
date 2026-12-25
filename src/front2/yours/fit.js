// The least screen the page is drawn for is 360 by 640. A smaller phone (an old one, an iPhone SE with its bars), or one whose owner has everything bigger, is
// shown that same page a little smaller, whole, and never one with its foot cut off or its words on each other. It can still be pinched bigger, and turned on
// its side it's as wide as it is.
//
// Before anything's measured: main.js has it first.
const meta = document.querySelector('meta[name="viewport"]');
const [w, h] = [innerWidth, innerHeight];
const width = Math.ceil(Math.max(360, (w * 640) / h));
if (meta && w < h && w < 700 && width > w && matchMedia("(pointer: coarse)").matches) {
  const [was, small] = [meta.content, `width=${width}, viewport-fit=cover`];
  const side = matchMedia("(orientation: landscape)");
  const fit = () => (meta.content = side.matches ? was : small);
  side.addEventListener("change", fit);
  fit();
}
