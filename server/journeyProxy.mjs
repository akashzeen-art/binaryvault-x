import https from "node:https";

const UPSTREAM_HOST = "binary.vault-x.world";
const UPSTREAM_PATH = "/api/payment/journey/event";
const JOURNEY_API_KEY = "4f0e0ec75d116d283b4974d79329f5f4830cba8a7689f0f74f082e4bdd8d4eac";

export const journeyEventPath = "/api/payment/journey/event";

const readBody = (req) =>
  new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });

export const isJourneyEventRequest = (req) => {
  if (req.method !== "POST") return false;
  const raw = req.originalUrl || req.url || "";
  const path = raw.split("?")[0];
  return path === journeyEventPath;
};

/**
 * Adds X-API-Key on the server. The browser never sees the key.
 */
export const forwardJourneyEvent = async (req, res) => {
  const apiKey = JOURNEY_API_KEY;

  let body;
  try {
    body = await readBody(req);
  } catch {
    res.statusCode = 400;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ error: "bad request" }));
    return;
  }

  const upstream = https.request(
    {
      hostname: UPSTREAM_HOST,
      path: UPSTREAM_PATH,
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-Key": apiKey,
        "Content-Length": body.length,
      },
    },
    (upstreamRes) => {
      res.statusCode = upstreamRes.statusCode || 502;
      const contentType = upstreamRes.headers["content-type"];
      if (contentType) res.setHeader("Content-Type", contentType);
      upstreamRes.pipe(res);
    }
  );

  upstream.on("error", () => {
    if (res.headersSent) return;
    res.statusCode = 502;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ error: "internal_error" }));
  });
  upstream.end(body);
};

export const journeyEventMiddleware = () => (req, res, next) => {
  if (!isJourneyEventRequest(req)) {
    next();
    return;
  }
  void forwardJourneyEvent(req, res);
};
