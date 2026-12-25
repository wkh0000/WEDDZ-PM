/**
 * Opens a file whose address has to be asked for first. The tab is opened at once, while the press still counts:
 * phones and Safari block tabs that open later without having been asked for.
 */
export async function openFile(getUrl) {
  const tab = window.open('', '_blank')
  try {
    const url = await getUrl()
    if (tab) { tab.opener = null; tab.location.replace(url) } else location.assign(url)
  } catch (err) { tab?.close(); throw err }
}

/** "drive.google.com/x" => "https://drive.google.com/x". Null when it is not a web address (never javascript: and the like). */
export function webAddress(text) {
  const t = String(text ?? '').trim()
  if (!t) return null
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(t) ? t : `https://${t}`)
    return /^https?:$/.test(u.protocol) && u.hostname.includes('.') ? u.href : null
  } catch { return null }
}
