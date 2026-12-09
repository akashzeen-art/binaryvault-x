# BYPASS365 - Product Showcase Website

A modern, animated React (Vite) website showcasing 5 products: VPN (featured), Antivirus, WiFi Extender, OTT, and Quiz Contest.

## Features

- **Smooth Product Carousel** with alternating slide directions (left-to-right, right-to-left)
- **Auto-play** with pause on hover/touch
- **Touch/Swipe Support** for mobile devices
- **Scroll-triggered animations** - Products section slides in from left
- **Responsive Design** - Mobile, tablet, and desktop optimized
- **Premium UI** with gradient backgrounds, animated blobs, and smooth transitions
- **Featured Product Badge** highlighting VPN

## Getting Started

### Install Dependencies
```bash
npm install
```

### Run Development Server
```bash
npm run dev
```

The app will open at `http://localhost:3000`

### Build for Production
```bash
npm run build
```

### Preview Production Build
```bash
npm run preview
```

## Routes

- `/` — marketing site + subscribe modal (payment-backed)
- `/checkout` — requires both `?id=` and `?clickid=` (any value) in the URL; no defaults. Params stay visible on checkout only.

## Payment APIs

Base: `https://bypass365.com` (EaseBuzz / UPI flow)

- `POST /api/payment/initiate` → UPI intent + processing session
- `GET /api/payment/checkTransactionStatus?txid=`
- `GET /api/payment/status?txnId=`
- `GET /api/payment/subStatus?mobile=&portalId=`
- `GET /api/payment/portal/{portalId}?clickid=`

Routes: `/checkout`, `/payment/processing`

## Environment Variables

Optional overrides (Vite requires the `VITE_` prefix):

```bash
VITE_API_BASE_URL=
VITE_APK_URL=
VITE_EXE_URL=
VITE_API_ORIGIN=
```
