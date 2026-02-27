import fs from "fs";
import path from "path";

const GOOGLE_VISION_API_KEY = process.env.GOOGLE_VISION_API_KEY;

export interface ParsedItem {
  name: string;
  price: number;
  taxable: boolean;
  originalPrice: number | null;
  discount: number | null;
}

export interface ScanResult {
  items: ParsedItem[];
  taxRate: number | null;
  total: number | null;
  tip: number | null;
  rawText: string;
}

/**
 * Tax flag interpretation (varies by retailer):
 *
 * TAXABLE:      T (general), A (Costco non-food), X (Walmart), P (prepared food)
 * NOT TAXABLE:  F (food), E (EBT/food), N (non-taxable), O (sale non-taxable), B (food-rate)
 * NO FLAG:      Default to NOT taxable (safer for grocery receipts)
 */
const TAXABLE_FLAGS = new Set(["T", "A", "X", "P"]);

function isTaxable(flag: string): boolean {
  if (!flag || flag.length === 0) return false; // no flag → not taxable
  return TAXABLE_FLAGS.has(flag.toUpperCase());
}

/**
 * Send an image to Google Cloud Vision API and parse receipt items.
 */
export async function scanReceipt(imagePath: string): Promise<ScanResult> {
  if (!GOOGLE_VISION_API_KEY) {
    throw new Error("GOOGLE_VISION_API_KEY is not set");
  }

  const imageBuffer = fs.readFileSync(imagePath);
  const base64 = imageBuffer.toString("base64");

  console.log(`[Vision] Processing: ${path.basename(imagePath)}`);

  const resp = await fetch(
    `https://vision.googleapis.com/v1/images:annotate?key=${GOOGLE_VISION_API_KEY}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        requests: [
          {
            image: { content: base64 },
            features: [{ type: "TEXT_DETECTION", maxResults: 1 }],
          },
        ],
      }),
    }
  );

  if (!resp.ok) {
    const err = await resp.text();
    throw new Error(`Vision API error (${resp.status}): ${err}`);
  }

  const data = (await resp.json()) as {
    responses?: Array<{ textAnnotations?: Array<{ description: string }> }>;
  };
  const annotations = data.responses?.[0]?.textAnnotations;

  if (!annotations || annotations.length === 0) {
    console.log("[Vision] No text detected");
    return { items: [], taxRate: null, total: null, tip: null, rawText: "" };
  }

  const rawText: string = annotations[0].description;
  console.log(`[Vision] Got ${rawText.length} chars`);
  console.log(`[Vision] --- RAW TEXT ---`);
  console.log(rawText);
  console.log(`[Vision] --- END RAW TEXT ---`);

  const parsed = parseReceipt(rawText);
  console.log(`[Vision] Parsed ${parsed.items.length} items:`);
  for (const item of parsed.items) {
    console.log(
      `[Vision]   ${item.name} = $${item.price}${item.taxable ? " (TAXED)" : ""}`
    );
  }
  if (parsed.taxRate !== null)
    console.log(`[Vision] Tax rate: ${parsed.taxRate}%`);
  if (parsed.tip !== null) console.log(`[Vision] Tip: $${parsed.tip}`);
  if (parsed.total !== null) console.log(`[Vision] Total: $${parsed.total}`);

  return { ...parsed, rawText };
}

/**
 * Detect discount lines:
 *   Costco trailing minus:  "5.00-" or "ITEM NAME 5.00-"
 *   Leading minus:          "-5.00" or "-$5.00"
 *   Labeled discounts:      "MFR CPN -1.00" or "DISC 2.00-"
 */
const DISCOUNT_LABEL =
  /(?:MFR\s*C(?:OU)?P(?:O?N)?|COUPON|CPN|DISC(?:OUNT)?|e?[Cc]pn|DIGITAL\s*C(?:OU)?P(?:O?N)?|TGT\s*Circle|INSTANT\s*SAVINGS|SC\s|MC\s|BONUS\s*COUPON|MANAGER\s*MARKDOWN|YOU\s*SAVED?|SAVINGS)/i;

function parseDiscount(line: string): number | null {
  // Trailing minus: "5.00-" or "ITEM NAME 5.00-" or "4.00-A" (with tax flag)
  const trailingM = line.match(/([\d]+[.,]\d{2})-\s*[A-Z]?\s*$/);
  if (trailingM) return parseFloat(trailingM[1].replace(",", "."));

  // Leading minus: "-5.00" or "-$5.00" or "LABEL -5.00"
  const leadingM = line.match(/-\s*\$?\s*([\d]+[.,]\d{2})\b/);
  if (leadingM) return parseFloat(leadingM[1].replace(",", "."));

  return null;
}

/**
 * Parse receipt text into structured items.
 * Handles:
 *   - Same-line:   "ITEM NAME 5.99 T"
 *   - Split-line:  Costco/H-Mart format (name line, then price line)
 *   - Prefix flag: Costco "E" on its own line before item
 *   - Discounts:   "5.00-" trailing, "-5.00" leading, labeled coupons
 */
function parseReceipt(text: string): {
  items: ParsedItem[];
  taxRate: number | null;
  total: number | null;
  tip: number | null;
} {
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const items: ParsedItem[] = [];
  let total: number | null = null;
  let taxRate: number | null = null;
  let taxAmount: number | null = null;
  let subtotal: number | null = null;
  let tip: number | null = null;
  let reachedEnd = false;

  // When OCR stacks footer labels (Subtotal/Tax/Tips/Total) separately from
  // their amounts, we queue up labels and match them to subsequent amounts.
  const pendingFooter: string[] = [];

  const noise =
    /^(total|tax|sales tax|hst|gst|pst|qst|cash|credit|debit|visa|mastercard|amex|change|balance|member|cashier|store|thank|date|time|receipt|transaction|ref|auth|chip|tap|register|terminal|payment|tend|amount|savings|discount|coupon|rewards|points|approved|seq|aid|app#|resp|tran|xxxx|\*\*\*\*|costco|wholesale|op#|number|sold|please|come|again|name|account|approval|sequence|response|total amount|http|tel\s|www\.|your cashier|tips?|gratuity|paid|dine.?in|take.?out|carry.?out|server|table|guest|check|order|qty|item\b|amt\b)/i;

  const skipLine = (l: string): boolean => {
    if (/^\d{1,2}\/\d{1,2}\/\d{2,4}/.test(l)) return true;
    if (/^\(\d{3}\)/.test(l)) return true;
    if (/^\*{3,}/.test(l)) return true;
    if (/^(amex|visa|mastercard|credit|debit)\b/i.test(l)) return true;
    if (/\b(lb\s*@|\/lb)\b/i.test(l)) return true;
    if (/^WT\b/i.test(l) && l.length < 4) return true;
    return false;
  };

  let pendingName: string | null = null;
  let pendingFlag: string | null = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Helper: peek at next line for a standalone amount
    const peekAmount = (): number | null => {
      if (i + 1 < lines.length) {
        const nextM = lines[i + 1].match(/^\$?\s*([\d]+[.,]\d{2})\s*$/);
        if (nextM) {
          i++; // consume the next line
          return parseFloat(nextM[1].replace(",", "."));
        }
      }
      return null;
    };

    // Subtotal → stop collecting items (but still check discounts after)
    if (/\b(subtotal|sub.?total)\b/i.test(line)) {
      const m = line.match(/([\d]+[.,]\d{2})/);
      const val = m ? parseFloat(m[1].replace(",", ".")) : (pendingFooter.length === 0 ? peekAmount() : null);
      if (val !== null) {
        subtotal = val;
      } else {
        pendingFooter.push("subtotal");
      }
      reachedEnd = true;
      pendingName = null;
      pendingFlag = null;
      continue;
    }

    // Total
    const totalM = line.match(
      /\b(?:\*+\s*)?(?:total|amount.?due|balance.?due)\s*:?\s*\$?\s*([\d]+[.,]\d{2})\b/i
    );
    if (totalM && !/sub/i.test(line) && !/number/i.test(line)) {
      total = parseFloat(totalM[1].replace(",", "."));
      continue;
    }
    // Label-only total line (amount on next line)
    if (/^(?:\*+\s*)?(?:total|amount.?due|balance.?due)\s*:?\s*$/i.test(line) && !/sub/i.test(line) && !/number/i.test(line)) {
      const val = pendingFooter.length === 0 ? peekAmount() : null;
      if (val !== null) {
        total = val;
      } else {
        pendingFooter.push("total");
      }
      continue;
    }

    // Tax amount
    const taxM = line.match(
      /\b(?:tax|hst|gst|sales.?tax)\s*:?\s*\$?\s*([\d]+[.,]\d{2})\b/i
    );
    if (taxM && !/before|pre|excl/i.test(line)) {
      taxAmount = parseFloat(taxM[1].replace(",", "."));
      continue;
    }
    // Label-only tax line (amount on next line)
    if (/^(?:tax|hst|gst|sales.?tax)\s*:?\s*$/i.test(line) && !/before|pre|excl/i.test(line)) {
      const val = pendingFooter.length === 0 ? peekAmount() : null;
      if (val !== null) {
        taxAmount = val;
      } else {
        pendingFooter.push("tax");
      }
      continue;
    }

    // Tip / Gratuity
    const tipM = line.match(
      /\b(?:tips?|gratuity)\s*:?\s*\$?\s*([\d]+[.,]\d{2})\b/i
    );
    if (tipM) {
      tip = parseFloat(tipM[1].replace(",", "."));
      continue;
    }
    // Label-only tip line (amount on next line)
    if (/^(?:tips?|gratuity)\s*:?\s*$/i.test(line)) {
      const val = pendingFooter.length === 0 ? peekAmount() : null;
      if (val !== null) {
        tip = val;
      } else {
        pendingFooter.push("tip");
      }
      continue;
    }

    // Tax rate
    const rateM = line.match(
      /\b(?:tax|hst|gst)\s*(?:rate)?\s*:?\s*@?\s*([\d]+[.,]\d+)\s*%/i
    );
    if (rateM) {
      taxRate = parseFloat(rateM[1].replace(",", "."));
      continue;
    }

    // --- Resolve stacked footer amounts (labels queued, amounts come later) ---
    if (pendingFooter.length > 0) {
      const footerAmountM = line.match(/^\$?\s*([\d]+[.,]\d{2})\s*$/);
      if (footerAmountM) {
        const val = parseFloat(footerAmountM[1].replace(",", "."));
        const label = pendingFooter.shift()!;
        if (label === "subtotal") subtotal = val;
        else if (label === "tax") taxAmount = val;
        else if (label === "tip") tip = val;
        else if (label === "total") total = val;
        continue;
      }
    }

    // --- Discount detection (check BEFORE reachedEnd skip) ---
    // Skip "INSTANT SAVINGS" and "YOU SAVED" summary lines (informational totals)
    if (/\b(instant\s*savings|you\s*saved)\b/i.test(line)) continue;

    // Check for discount — applies to the most recently parsed item
    const discountAmount = parseDiscount(line);
    if (discountAmount !== null && items.length > 0) {
      const lastItem = items[items.length - 1];
      const priceBeforeDiscount = lastItem.originalPrice ?? lastItem.price;
      const existingDiscount = lastItem.discount ?? 0;
      const totalDiscount = existingDiscount + discountAmount;
      const newPrice = Math.round((priceBeforeDiscount - totalDiscount) * 100) / 100;
      if (newPrice >= 0) {
        console.log(
          `[Vision]   DISCOUNT: -$${discountAmount.toFixed(2)} on "${lastItem.name}" ($${priceBeforeDiscount.toFixed(2)} → $${newPrice.toFixed(2)})`
        );
        lastItem.originalPrice = priceBeforeDiscount;
        lastItem.discount = totalDiscount;
        lastItem.price = newPrice;
      }
      pendingName = null;
      pendingFlag = null;
      continue;
    }

    // Labeled discount line without a parseable amount → skip
    if (DISCOUNT_LABEL.test(line)) {
      continue;
    }

    if (reachedEnd) continue;
    if (noise.test(line)) {
      pendingName = null;
      pendingFlag = null;
      continue;
    }
    if (skipLine(line)) {
      pendingName = null;
      pendingFlag = null;
      continue;
    }

    // Costco coupon/discount code lines: "0000362436/1338984" or "E 0000359517/1744700"
    // Skip without clearing pendingName — the price/discount lines that follow apply to the previous item
    if (/^[A-Z]?\s*\d{7,}\/\d{4,}\s*$/.test(line)) {
      continue;
    }

    // Standalone single letter = Costco tax flag prefix (E, A, T, etc.)
    if (/^[A-Z]$/i.test(line)) {
      pendingFlag = line.toUpperCase();
      continue;
    }

    // Lines like "EEE" or "EE" (OCR artifact of multiple E's) → treat as E
    if (/^[EATFNX]{2,}$/i.test(line)) {
      pendingFlag = line.charAt(0).toUpperCase();
      continue;
    }

    // Same-line: "ITEM NAME 5.99" or "ITEM NAME $5.99 T"
    const sameLineM = line.match(
      /^(.+?)\s+\$?\s*([\d]+[.,]\d{2})\s*([A-Z]?)$/
    );
    if (sameLineM) {
      const name = cleanName(sameLineM[1]);
      const price = parseFloat(sameLineM[2].replace(",", "."));
      const flag = sameLineM[3] || "";

      if (!noise.test(name) && price > 0 && price < 9999 && name.length >= 2) {
        const effectiveFlag = flag || pendingFlag || "";
        items.push({ name, price, taxable: isTaxable(effectiveFlag), originalPrice: null, discount: null });
        pendingName = null;
        pendingFlag = null;
        continue;
      }
    }

    // Standalone price line → attach to pending item name
    const priceOnlyM = line.match(/^\$?\s*([\d]+[.,]\d{2})\s*([A-Z]?)$/);
    if (priceOnlyM && pendingName) {
      const price = parseFloat(priceOnlyM[1].replace(",", "."));
      const flag = priceOnlyM[2] || "";
      if (price > 0 && price < 9999) {
        const effectiveFlag = flag || pendingFlag || "";
        items.push({
          name: pendingName,
          price,
          taxable: isTaxable(effectiveFlag),
          originalPrice: null,
          discount: null,
        });
      }
      pendingName = null;
      pendingFlag = null;
      continue;
    }

    if (priceOnlyM) {
      pendingName = null;
      pendingFlag = null;
      continue;
    }

    // This looks like an item name → wait for price on next line
    const name = cleanName(line);
    if (name.length >= 2 && !noise.test(name)) {
      pendingName = name;
    } else {
      pendingName = null;
      pendingFlag = null;
    }
  }

  // If no items have tax flags at all (restaurant receipt) and there is a
  // tax amount, mark every item as taxable — restaurants tax all items.
  const anyFlagged = items.some((it) => it.taxable);
  if (!anyFlagged && taxAmount !== null && taxAmount > 0) {
    console.log("[Vision] No tax flags found — marking all items taxable (restaurant mode)");
    for (const it of items) it.taxable = true;
  }

  if (taxRate === null && taxAmount !== null && taxAmount > 0) {
    // Calculate tax rate from taxable items only (not full subtotal)
    const taxableSubtotal = items
      .filter((it) => it.taxable)
      .reduce((sum, it) => sum + it.price, 0);

    if (taxableSubtotal > 0) {
      taxRate = Math.round((taxAmount / taxableSubtotal) * 10000) / 100;
      console.log(
        `[Vision] Tax calc: $${taxAmount.toFixed(2)} / $${taxableSubtotal.toFixed(2)} (taxable items) = ${taxRate}%`
      );
    } else if (subtotal !== null && subtotal > 0) {
      // Fallback: use full subtotal
      taxRate = Math.round((taxAmount / subtotal) * 10000) / 100;
    }
  }

  // Verify tax: compare receipt tax vs calculated tax from items
  if (taxRate !== null && taxAmount !== null) {
    const taxableSum = items
      .filter((it) => it.taxable)
      .reduce((sum, it) => sum + it.price, 0);
    const expectedTax = Math.round(taxableSum * taxRate) / 100;
    const diff = Math.abs(expectedTax - taxAmount);
    if (diff > 0.02) {
      console.log(
        `[Vision] TAX CHECK: receipt tax $${taxAmount.toFixed(2)} vs calculated $${expectedTax.toFixed(2)} (diff $${diff.toFixed(2)})`
      );
    } else {
      console.log(`[Vision] Tax verified OK: $${taxAmount.toFixed(2)}`);
    }
  }

  return { items, taxRate, total, tip };
}

function cleanName(raw: string): string {
  let name = raw.replace(/\s+/g, " ").trim();
  // Strip leading "E " or "I " prefix (Costco tax flag that OCR merged with item)
  name = name.replace(/^[EI]\s+/, "");
  // Strip leading item code (4-7 digits)
  const m = name.match(/^\d{4,7}\s+(.+)$/);
  if (m) name = m[1];
  // Strip leading asterisks
  name = name.replace(/^\*+\s*/, "");
  // Strip leading "WT " (weight indicator from Costco/H-Mart)
  name = name.replace(/^WT\s+/i, "");
  return name;
}
