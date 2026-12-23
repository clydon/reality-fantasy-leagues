import { renderToString } from "react-dom/server";
import KEPT from "../play/kept-game.json";
import type { Kept } from "./drive";
import { Page } from "./page";

export { TAPS } from "./taps";
/** The page as it's written to disk (scripts/play/build.js): the question up, before any of its code has come. */
export const html = () => renderToString(<Page kept={KEPT as unknown as Kept} />);
