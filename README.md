# Forte WiFi Extender + Antivirus

React + Vite marketing site with UPI payment checkout (EaseBuzz via bypass365 payment APIs).

## Scripts

```bash
npm install
npm run dev      # Vite + /api proxy + journey event proxy
npm run build
npm run preview
npm run serve    # Serve dist/ with journey proxy (Node)
```

## Routes

- `/` — marketing site (Plan modal starts UPI payment)
- `/checkout?id=&clickid=` — dedicated checkout (portal pricing from API)
- `/payment/processing?txnId=` — polls payment status after UPI
- `/wifi-extender` — downloads (post-payment landing)

## Payment APIs

Browser calls use same-origin `/api/...` (Vite/nginx proxy → `https://binary.vault-x.world`).
Optional absolute override: `VITE_API_BASE_URL` / `VITE_PAYMENT_API_BASE_URL`.

- `POST /api/payment/initiate` — UPI intent + processing session
- `GET /api/payment/checkTransactionStatus?txid=`
- `GET /api/payment/status?txnId=`
- `GET /api/payment/subStatus?mobile=&portalId=`
- `GET /api/payment/portal/{portalId}?clickid=`
- `POST /api/payment/journey/event` — proxied locally (API key server-side)

Default portal: `1041` (`VITE_PORTAL_ID` to override)

## Environment

```bash
VITE_API_BASE_URL=
VITE_PAYMENT_API_BASE_URL=
VITE_PORTAL_ID=1041
```
