import { create } from "zustand";
import type { Person, ReceiptItem } from "../types";

interface AppState {
  imageUri: string | null;
  people: Person[];
  items: ReceiptItem[];
  taxRate: number | null;
  totalCents: number | null;
  tipCents: number | null;
  rawText: string;

  setImageUri: (uri: string) => void;
  addPerson: (name: string, colorIndex: number) => void;
  removePerson: (id: string) => void;
  setItems: (
    items: Array<{
      id: number;
      name: string;
      priceCents: number;
      taxable: boolean;
      originalPriceCents?: number | null;
      discountCents?: number | null;
    }>,
    taxRate: number | null,
    totalCents: number | null,
    tipCents: number | null,
    rawText: string
  ) => void;
  toggleAssignment: (itemId: number, personId: string) => void;
  reset: () => void;
}

let nextPersonId = 1;

export const useStore = create<AppState>((set) => ({
  imageUri: null,
  people: [],
  items: [],
  taxRate: null,
  totalCents: null,
  tipCents: null,
  rawText: "",

  setImageUri: (uri) => set({ imageUri: uri }),

  addPerson: (name, colorIndex) =>
    set((s) => ({
      people: [...s.people, { id: `p${nextPersonId++}`, name, colorIndex }],
    })),

  removePerson: (id) =>
    set((s) => ({
      people: s.people.filter((p) => p.id !== id),
      items: s.items.map((item) => ({
        ...item,
        assignedTo: item.assignedTo.filter((pid) => pid !== id),
      })),
    })),

  setItems: (serverItems, taxRate, totalCents, tipCents, rawText) =>
    set({
      items: serverItems.map((si) => ({
        ...si,
        originalPriceCents: si.originalPriceCents ?? null,
        discountCents: si.discountCents ?? null,
        assignedTo: [],
      })),
      taxRate,
      totalCents,
      tipCents,
      rawText,
    }),

  toggleAssignment: (itemId, personId) =>
    set((s) => ({
      items: s.items.map((item) => {
        if (item.id !== itemId) return item;
        const has = item.assignedTo.includes(personId);
        return {
          ...item,
          assignedTo: has
            ? item.assignedTo.filter((id) => id !== personId)
            : [...item.assignedTo, personId],
        };
      }),
    })),

  reset: () => {
    nextPersonId = 1;
    set({
      imageUri: null,
      people: [],
      items: [],
      taxRate: null,
      totalCents: null,
      tipCents: null,
      rawText: "",
    });
  },
}));
