import { create } from "zustand";
import { persist } from "zustand/middleware";
import { cartTotalOf, type CartLine } from "@/lib/cart-math";

type CartState = {
  lines: CartLine[];
  add: (menuId: string, cheese: boolean, noVeg: boolean) => void;
  setQty: (menuId: string, cheese: boolean, noVeg: boolean, qty: number) => void;
  clear: () => void;
};

function sameLine(line: CartLine, menuId: string, cheese: boolean, noVeg: boolean) {
  return line.menuId === menuId && line.cheese === cheese && Boolean(line.noVeg) === noVeg;
}

export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      lines: [],
      add: (menuId, cheese, noVeg) => {
        const lines = get().lines;
        const index = lines.findIndex((line) => sameLine(line, menuId, cheese, noVeg));
        if (index >= 0) {
          if (lines[index].qty >= 20) return;
          const next = lines.slice();
          next[index] = { ...next[index], noVeg, qty: next[index].qty + 1 };
          set({ lines: next });
          return;
        }
        set({ lines: [...lines, { menuId, cheese, noVeg, qty: 1 }] });
      },
      setQty: (menuId, cheese, noVeg, qty) => {
        const nextQty = Math.max(0, Math.min(20, Math.round(qty)));
        set({
          lines: get()
            .lines.map((line) =>
              sameLine(line, menuId, cheese, noVeg) ? { ...line, noVeg, qty: nextQty } : line,
            )
            .filter((line) => line.qty > 0),
        });
      },
      clear: () => set({ lines: [] }),
    }),
    { name: "nb-kebab-cart" },
  ),
);

export function lineQty(lines: CartLine[], menuId: string, cheese: boolean, noVeg: boolean) {
  return lines.find((line) => sameLine(line, menuId, cheese, noVeg))?.qty ?? 0;
}

export function cartCount(lines: CartLine[]) {
  return lines.reduce((sum, line) => sum + line.qty, 0);
}

export function cartTotal(lines: CartLine[]) {
  return cartTotalOf(lines);
}

export type { CartLine };
