export interface Person {
  id: string;
  name: string;
  colorIndex: number;
}

export interface ReceiptItem {
  id: number;
  name: string;
  priceCents: number;
  taxable: boolean;
  /** Original price before discount (null if no discount) */
  originalPriceCents: number | null;
  /** Discount amount in cents (null if no discount) */
  discountCents: number | null;
  /** IDs of people assigned to this item */
  assignedTo: string[];
}
