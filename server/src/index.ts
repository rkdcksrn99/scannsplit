import "dotenv/config";
import express from "express";
import cors from "cors";
import multer from "multer";
import path from "path";
import fs from "fs";
import { scanReceipt } from "./vision";
import { createShare, getShare } from "./shareStore";
import { renderSharePage } from "./sharePage";

const PORT = parseInt(process.env.PORT ?? "3001", 10);
const app = express();

app.use(cors());
app.use(express.json());

// Ensure uploads dir exists
const uploadsDir = path.join(__dirname, "..", "uploads");
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: uploadsDir,
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname) || ".jpg";
      cb(null, `receipt-${Date.now()}${ext}`);
    },
  }),
  limits: { fileSize: 20 * 1024 * 1024 },
});

/**
 * POST /api/scan
 * Upload a receipt image → parse with Google Vision → return items.
 */
app.post("/api/scan", upload.single("image"), async (req, res) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: "No image" });
      return;
    }
    console.log(`\n[API] Received: ${req.file.filename}`);
    const result = await scanReceipt(req.file.path);

    res.json({
      items: result.items.map((item, i) => ({
        id: i,
        name: item.name,
        priceCents: Math.round(item.price * 100),
        taxable: item.taxable,
        originalPriceCents: item.originalPrice != null ? Math.round(item.originalPrice * 100) : null,
        discountCents: item.discount != null ? Math.round(item.discount * 100) : null,
      })),
      taxRate: result.taxRate,
      totalCents: result.total ? Math.round(result.total * 100) : null,
      tipCents: result.tip != null ? Math.round(result.tip * 100) : null,
      rawText: result.rawText,
    });
  } catch (err) {
    console.error("[API] Error:", err);
    const msg = err instanceof Error ? err.message : "Failed";
    res.status(500).json({ error: msg });
  }
});

/** GET /api/health */
app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    hasVisionKey: !!process.env.GOOGLE_VISION_API_KEY,
  });
});

/**
 * POST /api/share
 * Save a summary and return a shareable link.
 */
app.post("/api/share", (req, res) => {
  try {
    const { grandTotalCents, taxRate, people } = req.body;
    if (!people || !Array.isArray(people)) {
      res.status(400).json({ error: "Missing people data" });
      return;
    }
    const share = createShare({ grandTotalCents, taxRate: taxRate ?? 0, people });
    const host = req.headers.host || `localhost:${PORT}`;
    const protocol = req.headers["x-forwarded-proto"] || "http";
    const url = `${protocol}://${host}/s/${share.id}`;
    console.log(`[Share] Created: ${url}`);
    res.json({ id: share.id, url });
  } catch (err) {
    console.error("[Share] Error:", err);
    res.status(500).json({ error: "Failed to create share" });
  }
});

/**
 * GET /s/:id
 * Render the interactive share page.
 */
app.get("/s/:id", (req, res) => {
  const share = getShare(req.params.id);
  if (!share) {
    res.status(404).send(`<!DOCTYPE html>
<html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{font-family:-apple-system,sans-serif;background:#050506;color:#fff;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0}
.box{text-align:center;padding:40px}.emoji{font-size:48px;margin-bottom:16px}h2{font-weight:700;margin-bottom:8px}p{color:#8E8E93;font-size:15px}</style></head>
<body><div class="box"><div class="emoji">🔗</div><h2>Link Expired</h2><p>This receipt split is no longer available.</p></div></body></html>`);
    return;
  }
  res.send(renderSharePage(share));
});

/** GET /open — Expo Go launcher page */
app.get("/open", (_req, res) => {
  res.send(`<!DOCTYPE html>
<html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Open ReceiptScanList</title>
<style>body{font-family:-apple-system,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;margin:0;background:#f5f5f5}
a{display:block;padding:20px 40px;background:#6366F1;color:#fff;text-decoration:none;border-radius:12px;font-size:20px;font-weight:600;margin:20px}
p{color:#666;font-size:14px;max-width:300px;text-align:center}</style></head>
<body><h1>ReceiptScanList</h1>
<a href="exp://100.71.194.12:8084">Open in Expo Go</a>
<p>Tap the button above to launch the app.</p></body></html>`);
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`\n  ReceiptScanList server on http://0.0.0.0:${PORT}`);
  console.log(`  Vision API key: ${process.env.GOOGLE_VISION_API_KEY ? "set" : "MISSING"}\n`);
});
