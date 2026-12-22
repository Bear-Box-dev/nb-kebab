export function baht(n: number) {
  return `${Math.round(n).toLocaleString("th-TH")} บาท`;
}

export function extrasText(item: { cheese?: boolean; noVeg?: boolean }) {
  const bits: string[] = [];
  if (item.cheese) bits.push("+ชีส");
  if (item.noVeg) bits.push("ไม่ใส่ผัก");
  return bits.join(" ");
}

export function itemSummary(
  items: { name: string; qty: number; cheese?: boolean; noVeg?: boolean }[],
) {
  return items
    .map((item) => {
      const extra = extrasText(item);
      return `${item.name}${extra ? ` ${extra}` : ""} x${item.qty}`;
    })
    .join(", ");
}

export const STATUS_LABEL = {
  new: "รอร้านรับ",
  cooking: "กำลังทำ",
  delivering: "กำลังส่ง",
  done: "สำเร็จ",
  cancelled: "ยกเลิก",
} as const;

export type OrderStatus = keyof typeof STATUS_LABEL;

export function statusLabel(status: string) {
  if (status in STATUS_LABEL) return STATUS_LABEL[status as OrderStatus];
  return status;
}

export function formatWhen(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("th-TH", {
    timeZone: "Asia/Bangkok",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
}

export function isTodayBangkok(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return false;
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return fmt.format(date) === fmt.format(new Date());
}
