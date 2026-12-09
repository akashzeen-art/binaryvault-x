/** Production file URLs — always use these unless overridden in .env */
const PROD_APK =
  import.meta.env.VITE_APK_URL || 'https://download.bypass365.com/BYPASS365.apk';

const PROD_EXE =
  import.meta.env.VITE_EXE_URL || 'https://bypass365.com/BYPASS365-Setup.exe';

export const API_ORIGIN =
  import.meta.env.VITE_API_ORIGIN || 'https://bypass365.com';

export const APK_URL = PROD_APK;
export const WINDOWS_EXE_URL = PROD_EXE;

export const APP_DEEP_LINK_SCHEME = 'vpnapp://open';

const VISITOR_ID_KEY = 'bypass365_visitor_id';
const DOWNLOAD_TOKEN_KEY = 'bypass365_apk_download_token';

export function getVisitorId() {
  if (typeof window === 'undefined') return null;
  try {
    let id = localStorage.getItem(VISITOR_ID_KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(VISITOR_ID_KEY, id);
    }
    return id;
  } catch {
    return null;
  }
}

export function getStoredDownloadToken() {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem(DOWNLOAD_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function getAppOpenLink(downloadToken) {
  if (!downloadToken) return null;
  return `${APP_DEEP_LINK_SCHEME}?downloadToken=${encodeURIComponent(downloadToken)}`;
}

/** Open file URL in a new tab — works for cross-origin APK/EXE downloads */
function triggerFileDownload(url) {
  const link = document.createElement('a');
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  link.remove();
}

/** Log download in background; always start APK download immediately */
export function trackAndDownloadApk(source = 'bypass365-web') {
  triggerFileDownload(APK_URL);

  fetch(`${API_ORIGIN}/api/public/analytics/apk-download`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ source, visitorId: getVisitorId() }),
  })
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      if (data?.downloadToken) {
        localStorage.setItem(DOWNLOAD_TOKEN_KEY, data.downloadToken);
      }
    })
    .catch(() => {});

  return null;
}

export function downloadWindows(source = 'bypass365-web') {
  triggerFileDownload(WINDOWS_EXE_URL);

  fetch(`${API_ORIGIN}/api/public/analytics/apk-download`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ source: `${source}-windows`, visitorId: getVisitorId() }),
  }).catch(() => {});
}
