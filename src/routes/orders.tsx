import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { Shell } from "@/components/shell";
import { baht, formatWhen, itemSummary, statusLabel } from "@/lib/format";
import { readOrders, type SavedOrder } from "@/lib/order-history";
import { getOrder, type OrderView } from "@/lib/orders.functions";
import { useHydrated } from "@/lib/use-hydrated";

export const Route = createFileRoute("/orders")({
  component: OrdersPage,
});

function OrdersPage() {
  const hydrated = useHydrated();
  const navigate = useNavigate();
  const [saved, setSaved] = useState<SavedOrder[]>([]);
  const [live, setLive] = useState<Record<string, OrderView | null>>({});
  const [code, setCode] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!hydrated) return;
    let stop = false;
    const rows = readOrders();
    setSaved(rows);
    void Promise.all(rows.map((row) => getOrder({ data: { id: row.id } }))).then((results) => {
      if (stop) return;
      const next: Record<string, OrderView | null> = {};
      results.forEach((result, index) => {
        next[rows[index].id] = result.ok ? result.order : null;
      });
      setLive(next);
    });
    return () => {
      stop = true;
    };
  }, [hydrated]);

  function openCode(event: FormEvent) {
    event.preventDefault();
    const id = code.trim().toUpperCase();
    if (!/^NB-[A-Z0-9]{6}$/.test(id)) {
      setError("รหัสต้องขึ้นต้น NB- แล้วตามด้วย 6 ตัว");
      return;
    }
    void navigate({ to: "/order/$id", params: { id } });
  }

  return (
    <Shell>
      <div className="grid gap-4">
        <div>
          <h1 className="font-display text-2xl">ออเดอร์ของฉัน</h1>
          <p className="text-sm text-muted">
            จำไว้บนเครื่องนี้ ไม่ต้องล็อกอิน ปิดเว็บแล้วเปิดใหม่ยังเห็น ถ้าล้างข้อมูลเบราว์เซอร์หรือเปลี่ยนเครื่องจะไม่เห็น
          </p>
        </div>
        {!hydrated ? (
          <p className="text-sm text-muted">กำลังโหลด</p>
        ) : saved.length === 0 ? (
          <p className="rounded-card border border-dashed border-line bg-card p-4 text-sm text-muted">
            ยังไม่มีออเดอร์บนเครื่องนี้ สั่งจากหน้าเมนูแล้วรายการจะโผล่ที่นี่
          </p>
        ) : (
          <ul className="grid gap-3">
            {saved.map((row, index) => {
              const order = live[row.id];
              return (
                <li key={row.id}>
                  <Link
                    to="/order/$id"
                    params={{ id: row.id }}
                    className="rise block rounded-card border border-line bg-card p-4 lift"
                    style={{ animationDelay: `${index * 60}ms` }}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="font-display text-xl">{row.id}</p>
                      <span className="rounded-full bg-paper px-3 py-1 text-xs font-semibold">
                        {order ? statusLabel(order.status) : "เปิดดู"}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted">{formatWhen(order?.createdAt ?? row.at)}</p>
                    <p className="mt-2 text-sm">{order ? itemSummary(order.items) : row.summary}</p>
                    <p className="mt-2 font-semibold">{baht(order?.total ?? row.total)}</p>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        <form onSubmit={openCode} className="grid gap-2 rounded-card border border-line bg-card p-4">
          <label className="grid gap-1 text-sm font-semibold">
            มีรหัสออเดอร์อยู่แล้ว
            <input
              value={code}
              onChange={(event) => setCode(event.target.value)}
              placeholder="NB-XXXXXX"
              autoCapitalize="characters"
              className="h-12 rounded-2xl border border-line bg-paper px-4 text-base font-normal uppercase"
            />
          </label>
          {error ? <p className="text-sm font-semibold text-chili">{error}</p> : null}
          <button type="submit" className="h-12 rounded-full bg-chili font-semibold text-chili-ink">
            เปิดออเดอร์
          </button>
        </form>
      </div>
    </Shell>
  );
}
