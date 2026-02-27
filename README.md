# Receipt Scanner

**Scan, split, and settle — in seconds.**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

A mobile app that scans receipt photos with OCR, detects line items, and lets you split the bill among friends — with automatic tax and tip calculations.

<!-- ![App Screenshot](docs/screenshot.png) -->

## Features

- **OCR receipt scanning** — snap a photo or pick from gallery; Google Cloud Vision extracts every line item
- **Smart item parsing** — handles same-line prices, split-line (Costco/H-Mart) formats, tax flags, and discount/coupon lines
- **Multi-person bill splitting** — add up to 12 people, assign items with a tap, split individual items across multiple people
- **Automatic tax & tip** — detects tax rate from the receipt and splits tax proportionally across taxable items; tip divided by each person's share
- **Shareable summary** — generates a web link with a polished breakdown page anyone can open in a browser
- **Dark-mode UI** — premium dark theme with haptic feedback and smooth animations

## Tech Stack

| Layer | Technology |
|-------|------------|
| Mobile | [React Native](https://reactnative.dev/) + [Expo](https://expo.dev/) (SDK 54) |
| Routing | [Expo Router](https://docs.expo.dev/router/introduction/) (file-based) |
| State | [Zustand](https://github.com/pmndrs/zustand) |
| Server | [Express](https://expressjs.com/) + TypeScript |
| OCR | [Google Cloud Vision API](https://cloud.google.com/vision) (TEXT_DETECTION) |
| Language | TypeScript throughout |

## Prerequisites

- **Node.js** >= 18
- **npm** (comes with Node)
- **Expo Go** app on your phone ([iOS](https://apps.apple.com/app/expo-go/id982107779) / [Android](https://play.google.com/store/apps/details?id=host.exp.exponent))
- A **Google Cloud Vision API key** ([how to get one](https://cloud.google.com/vision/docs/setup))

## Getting Started

### 1. Clone the repo

```bash
git clone https://github.com/<your-username>/receipt-scan-list.git
cd receipt-scan-list
```

### 2. Set up the server

```bash
cd server
npm install
cp .env.example .env
```

Edit `server/.env` and add your Google Cloud Vision API key:

```
GOOGLE_VISION_API_KEY=your_api_key_here
```

Start the server:

```bash
npm run dev
```

The server runs on `http://localhost:3001` by default.

### 3. Set up the client

```bash
# From the project root
npm install
cp .env.example .env
```

Edit `.env` and point it to your server:

```
EXPO_PUBLIC_API_URL=http://<your-local-ip>:3001
```

> Use your machine's local IP (not `localhost`) so your phone can reach the server.

Start the Expo dev server:

```bash
npm start
```

Scan the QR code with Expo Go to open the app on your phone.

## Environment Variables

### Client (`.env`)

| Variable | Description |
|----------|-------------|
| `EXPO_PUBLIC_API_URL` | URL of the Express server (e.g. `http://192.168.1.50:3001`) |

### Server (`server/.env`)

| Variable | Description |
|----------|-------------|
| `GOOGLE_VISION_API_KEY` | Google Cloud Vision API key |
| `PORT` | Server port (default: `3001`) |

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/api/scan` | Upload a receipt image (multipart `image` field) → returns parsed items, tax rate, total |
| `GET` | `/api/health` | Health check; reports whether the Vision API key is configured |
| `POST` | `/api/share` | Save a bill split summary → returns a shareable URL |
| `GET` | `/s/:id` | Renders the shareable bill split web page |

## Project Structure

```
receipt-scan-list/
├── app/                    # Expo Router screens
│   ├── _layout.tsx         #   Root stack navigator
│   ├── index.tsx           #   Home — scan or pick a receipt
│   ├── people.tsx          #   Add people to the split
│   ├── items.tsx           #   Assign items to people
│   └── summary.tsx         #   Final breakdown + share
├── src/
│   ├── constants/
│   │   ├── colors.ts       #   Participant color palette
│   │   └── theme.ts        #   Design tokens (dark theme)
│   ├── stores/
│   │   └── store.ts        #   Zustand global state
│   └── types/
│       └── index.ts        #   Shared TypeScript types
├── server/
│   └── src/
│       ├── index.ts        #   Express app & routes
│       ├── vision.ts       #   Google Vision OCR + receipt parser
│       ├── shareStore.ts   #   In-memory share link store
│       └── sharePage.ts    #   HTML renderer for share pages
├── app.json                # Expo config
├── package.json            # Client dependencies
├── tsconfig.json           # TypeScript config
└── LICENSE
```

## How It Works

1. **Scan** — User takes a photo or picks one from their gallery. The image is uploaded to the Express server.
2. **OCR** — The server sends the image to Google Cloud Vision's TEXT_DETECTION endpoint and receives raw text.
3. **Parse** — A receipt parser extracts line items, prices, tax flags, discounts/coupons, subtotal, tax amount, tip, and total. It handles multiple receipt formats (grocery, restaurant, warehouse clubs).
4. **Split** — Back in the app, the user adds people and taps to assign items. Items can be split across multiple people.
5. **Calculate** — Tax is applied only to taxable items, proportionally per person. Tip is split by each person's subtotal share.
6. **Share** — The summary can be shared as a web link. The server generates a styled HTML page showing each person's breakdown.

## Contributing

1. Fork the repo
2. Create a feature branch (`git checkout -b feature/my-feature`)
3. Commit your changes (`git commit -m 'Add my feature'`)
4. Push to the branch (`git push origin feature/my-feature`)
5. Open a Pull Request

## License

This project is licensed under the [MIT License](LICENSE).
