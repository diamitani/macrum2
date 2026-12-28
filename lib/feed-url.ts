/** Private calendar addresses Macrum will open. Only real calendar services, so the server cannot be sent elsewhere. */
export function feedUrl(value: string): URL | null {
  try {
    const url = new URL(value.trim().replace(/^webcals?:\/\//i, "https://"))
    const host = url.hostname.toLowerCase()
    const known =
      ["calendar.google.com", "outlook.office365.com", "outlook.office.com", "outlook.live.com"].includes(host) ||
      /^p\d+-(caldav|calendars?)\.icloud\.com$/.test(host)
    return known && url.protocol === "https:" && !url.port && !url.username ? url : null
  } catch {
    return null
  }
}
