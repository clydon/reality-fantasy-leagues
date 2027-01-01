/** What the reveal's pictures need past the app's own classes: how a face and its words fit a piece of any shape. The one thing that moves on a card: everybody's stack comes up off the line, yours last. Still for a phone set to less motion. */
export const CSS = `
.rv-piece { container-type: size; }
.rv-photo { width: 100%; height: min(100%, 270cqw); }
.rv-big .rv-photo { height: min(100%, 340cqw); }
@container (min-aspect-ratio: 8/5) { .rv-photo { width: min(100%, 150cqh); mask-image: linear-gradient(90deg, #000 60%, transparent); } }
@container (max-aspect-ratio: 10/27) { .rv-piece:not(.rv-big) > .rv-photo { mask-image: linear-gradient(0deg, #000 70%, transparent); } }
@container (max-aspect-ratio: 10/34) { .rv-big > .rv-photo { mask-image: linear-gradient(0deg, #000 70%, transparent); } }
@container (max-height: 58px) { .rv-worth { top: 5px; font-size: 15px; line-height: 1; } .rv-big .rv-worth { font-size: 18px; } .rv-big .rv-tag { font-size: 13px; line-height: 17px; padding-inline: 3px; } }
@container (max-height: 48px) and (max-width: 90px) { .rv-bets .rv-big .rv-worth { font-size: 15px; } }
@container (max-height: 58px) { .rv-piece:has(> .rv-worth):not(.rv-tagged) > .rv-photo { left: -7px; mask-image: linear-gradient(90deg, #000 62%, transparent 98%); } .rv-bets .rv-piece:has(> .rv-worth):not(.rv-tagged) > .rv-photo { mask-image: linear-gradient(90deg, #000 46%, transparent 96%); } }
@container (max-height: 58px) and (min-aspect-ratio: 8/5) { .rv-piece:has(> .rv-worth):not(.rv-tagged) > .rv-photo { left: 0; width: min(100%, 135cqh); mask-image: linear-gradient(90deg, #000 60%, transparent); } }
.rv-tagged .rv-worth { top: auto; right: auto; left: 4px; bottom: 19px; line-height: 1; }
.rv-big.rv-tagged .rv-worth { bottom: 22px; }
@container (max-height: 112px) { .rv-big.rv-tagged .rv-tag { font-size: 16px; line-height: 20px; padding-inline: 4px; } .rv-big.rv-tagged .rv-worth { font-size: 20px; } }
@container (max-height: 80px) { .rv-piece.rv-tagged .rv-tag { font-size: 13px; line-height: 15px; padding-inline: 3px; } .rv-piece.rv-tagged .rv-worth { top: 6px; bottom: auto; left: auto; right: 4px; font-size: 15px; } }
@container (max-height: 80px) and (max-width: 78px) { .rv-piece.rv-tagged .rv-worth { display: none; } }
.rv-weeks .rv-name { left: 7px; }
.rv-one .rv-piece > .rv-photo { height: 100%; }
.rv-weeks .rv-photo { width: 100%; mask-image: none; }
@container (min-aspect-ratio: 8/5) { .rv-weeks .rv-photo { left: auto; right: 0; width: min(100%, 160cqh); mask-image: linear-gradient(270deg, #000 70%, transparent); } }
@container (max-height: 56px) { .rv-weeks .rv-shade { background: linear-gradient(0deg, rgba(5,7,12,.8) 0, rgba(5,7,12,.5) 14px, rgba(5,7,12,0) 26px) !important; } }
.rv-weeks .rv-piece:has(> .rv-worth) > .rv-shade { box-shadow: inset -26px 22px 18px -14px rgba(5,7,12,.8); }
.rv-weeks .rv-beside .rv-shade { opacity: 0; }
.rv-weeks .rv-beside .rv-photo { left: 0; right: auto; width: 84px; mask-image: linear-gradient(90deg, #000 60%, transparent); }
.rv-weeks .rv-beside .rv-name { left: 92px; bottom: 50%; transform: translateY(50%); }
.rv-weeks .rv-beside:has(> .rv-worth) .rv-name { right: 28px; }
@container (max-width: 135px) { .rv-weeks .rv-beside .rv-photo { width: 56px; } .rv-weeks .rv-beside .rv-name { left: 58px; } }
@media (max-height: 800px) { .rv-tight .rv-stand { width: 36px !important; height: 36px !important; } .rv-tight .rv-stand-big { width: 46px !important; height: 46px !important; } .rv-tight .rv-unit { display: none; } }
@media (max-height: 800px) { .rv-full .rv-head { font-size: 28px; } }
@media (max-height: 800px) and (max-width: 375px) { .rv-full .rv-head { font-size: 25px; } }
@media (max-height: 690px) { .rv-stand { width: 36px !important; height: 36px !important; } .rv-stand-big { width: 46px !important; height: 46px !important; } .rv-unit { display: none; } .rv-head { font-size: 28px; } }
@keyframes rv-grow { from { clip-path: inset(100% 0 0 0); } to { clip-path: inset(0 0 0 0); } }
@keyframes rv-drop { from { transform: translateY(-40px); opacity: 0; } to { transform: none; opacity: 1; } }
@keyframes rv-up { from { transform: translateY(100%); } to { transform: none; } }
@keyframes rv-down { from { transform: none; } to { transform: translateY(100%); } }
.rv-fresh .rv-grow { animation: rv-grow 620ms cubic-bezier(.16,1,.3,1) both; animation-delay: calc(120ms + var(--i, 0) * 45ms); }
.rv-fresh .rv-drop { animation: rv-drop 420ms cubic-bezier(.16,1,.3,1) both; animation-delay: calc(120ms + var(--i, 0) * 45ms); }
.rv-up { animation: rv-up 260ms cubic-bezier(.16,1,.3,1) both; }
.rv-down { animation: rv-down 300ms cubic-bezier(.4,0,.9,.6) both; }
@media (prefers-reduced-motion: reduce) { .rv-fresh .rv-grow, .rv-fresh .rv-drop, .rv-up, .rv-down { animation: none; } }`;
