const KEY = "nb-kebab-orders";
const MAX = 30;

export type SavedOrder = {
  id: string;
  at: string;
  total: number;
  summary: string;
};

function valid(row: SavedOrder) {
  return typeof row?.id === "string" && /^NB-[A-Z0-9]{6}$/.test(row.id);
}

export function readOrders(): SavedOrder[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedOrder[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(valid);
  } catch {
    return [];
  }
}

export function rememberOrder(entry: SavedOrder) {
  if (typeof window === "undefined") return;
  try {
    const rest = readOrders().filter((row) => row.id !== entry.id);
    window.localStorage.setItem(KEY, JSON.stringify([entry, ...rest].slice(0, MAX)));
  } catch {
    // Private mode or a full disk should not block the order itself.
  }
}
