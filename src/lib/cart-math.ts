import { unitPrice } from "@/lib/menu";

export type CartLine = {
  menuId: string;
  cheese: boolean;
  qty: number;
};

export function cartTotalOf(lines: CartLine[]) {
  return lines.reduce(
    (sum, line) => sum + unitPrice(line.menuId, line.cheese) * line.qty,
    0,
  );
}
