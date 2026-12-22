export function baht(n: number) {
  return `${Math.round(n).toLocaleString("th-TH")} บาท`;
}

export function paymentLabel(payment: string) {
  return payment === "transfer" ? "โอนเงิน" : "เงินสดตอนรับ";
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

export function itemSummary(
  items: { name: string; qty: number; cheese: boolean }[],
) {
  return items
    .map((item) => `${item.name} x${item.qty}${item.cheese ? " (+ชีส)" : ""}`)
    .join(", ");
}
