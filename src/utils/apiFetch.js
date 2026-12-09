import { API_ORIGIN } from "../config/env";

const toAbsoluteUrl = (url) => {
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  if (url.startsWith("/")) return `${API_ORIGIN}${url}`;
  return `${API_ORIGIN}/${url}`;
};

export const fetchApiText = async (url) => {
  const target = toAbsoluteUrl(url);
  const response = await fetch(target, {
    method: "GET",
    headers: { Accept: "text/plain" },
  });

  if (!response.ok) {
    throw new Error(`API request failed: ${response.status}`);
  }

  return (await response.text()).trim();
};

export const fetchApiJson = async (url, init) => {
  const target = toAbsoluteUrl(url);
  const response = await fetch(target, {
    ...init,
    headers: {
      Accept: "application/json",
      ...init?.headers,
    },
  });

  if (!response.ok) {
    throw new Error(`API request failed: ${response.status}`);
  }

  return response.json();
};
