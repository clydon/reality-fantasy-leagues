/** How wide the app's page is on a screen `w` px wide: all of a phone, whatever its width; from 600 up a 390 px column in the middle (new.css, --nd-col). */
export const columnOf = (w: number) => (w < 600 ? w : 390);
