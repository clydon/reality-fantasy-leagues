/** A device's plain name from its user agent: the kind of device, then its browser. */
export function deviceName(ua: string | null | undefined): string {
  const s = ua ?? "";
  const device = /iPhone/.test(s)
    ? "iPhone"
    : /iPad/.test(s)
      ? "iPad"
      : /Android/.test(s)
        ? /Mobile/.test(s)
          ? "Android phone"
          : "Android tablet"
        : /Macintosh|Mac OS X/.test(s)
          ? "Mac"
          : /Windows/.test(s)
            ? "Windows computer"
            : /CrOS/.test(s)
              ? "Chromebook"
              : /Linux/.test(s)
                ? "Linux computer"
                : "A device";
  const browser = /EdgA?\//.test(s)
    ? "Edge"
    : /SamsungBrowser/.test(s)
      ? "Samsung Internet"
      : /Firefox|FxiOS/.test(s)
        ? "Firefox"
        : /CriOS|Chrome\//.test(s)
          ? "Chrome"
          : /Safari\//.test(s)
            ? "Safari"
            : null;
  return browser ? `${device} · ${browser}` : device;
}
