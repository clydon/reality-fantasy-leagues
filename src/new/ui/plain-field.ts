import { colourField } from "../sports/team-field";

/** A show with no picture has a colour of its own, the same every time: its field, its poster, its light. */
const HUES = ["#a76bb0", "#5089c9", "#35a596", "#e0703f", "#d1567f", "#6f77d6"];
const hueOf = (id: string) => HUES[[...id].reduce((t, x) => t + x.charCodeAt(0), 0) % HUES.length];
export const plainField = (id: string) => `linear-gradient(155deg, ${colourField(hueOf(id), "lit")}, ${colourField(hueOf(id), "rest")} 78%)`;
