import { renderToString } from "react-dom/server";
import { App } from "./app";

/** The page as it's written to disk (scripts/play/build.js): the door before anything's arrived. */
export const html = (rooms: string | null = null) => renderToString(<App rooms={rooms} />);
