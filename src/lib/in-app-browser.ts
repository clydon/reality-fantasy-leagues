/**
 * Whether a page is open inside another app (Messenger, Facebook, Instagram, TikTok and the like open a link in a window of their own). Google won't sign anybody in there: it shows a page that says it's refused, and
 * that's the end of it. So its button isn't on ours there, and the username is. Gmail's and Chrome's own are the real browser, and aren't these.
 */
export const inAppBrowser = (ua: string | null | undefined): boolean => /; wv\)|FBAN|FBAV|FB_IAB|FBIOS|Instagram|\bLine\/|Snapchat|musical_ly|BytedanceWebview|TikTok|Twitter for|LinkedInApp|Pinterest\//i.test(ua ?? "");
