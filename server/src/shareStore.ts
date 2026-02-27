import crypto from "crypto";

export interface SharePerson {
  name: string;
  color: string;
  subtotalCents: number;
  taxCents: number;
  tipCents: number;
  items: Array<{
    name: string;
    shareCents: number;
    splitWith: string[];
  }>;
}

export interface ShareData {
  id: string;
  createdAt: number;
  grandTotalCents: number;
  taxRate: number;
  people: SharePerson[];
}

// In-memory store (swap for DB later if needed)
const shares = new Map<string, ShareData>();

export function createShare(data: Omit<ShareData, "id" | "createdAt">): ShareData {
  const id = crypto.randomBytes(4).toString("hex"); // 8-char hex
  const share: ShareData = { ...data, id, createdAt: Date.now() };
  shares.set(id, share);

  // Auto-clean shares older than 7 days
  const week = 7 * 24 * 60 * 60 * 1000;
  for (const [key, val] of shares) {
    if (Date.now() - val.createdAt > week) shares.delete(key);
  }

  return share;
}

export function getShare(id: string): ShareData | undefined {
  return shares.get(id);
}
