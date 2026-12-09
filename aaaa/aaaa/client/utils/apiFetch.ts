/**
 * Fetch JSON from globalyoga.live API endpoints.
 */
export const fetchApiJson = async <T>(url: string, init?: RequestInit): Promise<T> => {
  const response = await fetch(url, {
    ...init,
    headers: {
      Accept: 'application/json',
      ...init?.headers,
    },
  });
  const text = await response.text();

  if (!response.ok) {
    throw new Error(`API request failed: ${response.status}`);
  }

  const trimmed = text.trim();
  // Only reject if the entire response is an HTML page (not JSON containing HTML strings)
  if (/^<!doctype\s/i.test(trimmed) || /^<html[\s>]/i.test(trimmed)) {
    throw new SyntaxError('API returned HTML page instead of JSON');
  }

  return JSON.parse(text) as T;
};
