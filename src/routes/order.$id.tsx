import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Shell } from "@/components/shell";
import { baht, formatWhen, itemSummary, statusLabel, type OrderStatus } from "@/lib/format";
import { rememberOrder } from "@/lib/order-history";
import { getOrder, type OrderView } from "@/lib/orders.functions";

export const Route = createFileRoute("/order/$id")({
  component: OrderPage,
});

const STEPS: OrderStatus[] = ["new", "cooking", "delivering", "done"];

function OrderPage() {
  const { id } = Route.useParams();
  const [order, setOrder] = useState<OrderView | null>(null);
  const [message, setMessage] = useState("กำลังโหลดออเดอร์");

  useEffect(() => {
    let stop = false;
    async function load() {
      const result = await getOrder({ data: { id } });
      if (stop) return;
      if (!result.ok) {
        setOrder(null);
        setMessage(result.message);
        return;
      }
      setOrder(result.order);
      rememberOrder({
        id: result.order.id,
        at: result.order.createdAt,
        total: result.order.total,
        summary: itemSummary(result.order.items),
      });
      setMessage("");
    }
    void load();
    const timer = window.setInterval(() => void load(), 8000);
    return () => {
      stop = true;
      window.clearInterval(timer);
    };
  }, [id]);

  return (
    <Shell>
      {!order ? (
        <div className="rounded-card border border-line bg-card p-5">
          <p>{message}</p>
          <Link to="/" className="mt-3 inline-flex h-11 items-center font-semibold text-chili">
            กลับหน้าเมนู
          </Link>
        </div>
      ) : (
        <article className="grid gap-4">
          <div className="rise rounded-card border border-line bg-card p-5 lift">
            <p className="text-sm text-muted">รหัสออเดอร์</p>
            <h1 className="stamp font-display text-4xl tracking-wide">{order.id}</h1>
            <p className="mt-1 text-sm text-muted">{formatWhen(order.createdAt)}</p>
            <p className="mt-3 font-semibold">
              {order.status === "cancelled" ? "ออเดอร์ถูกยกเลิก" : statusLabel(order.status)}
            </p>
            {order.status !== "cancelled" ? <Timeline status={order.status} /> : null}
          </div>
          <section className="rise rounded-card border border-line bg-card p-5 text-sm lift" style={{ animationDelay: "90ms" }}>
            <h2 className="font-display text-lg">รายการ</h2>
            <p className="mt-2">{itemSummary(order.items)}</p>
            <p className="mt-3 font-display text-2xl">{baht(order.total)}</p>
          </section>
          <section className="rise rounded-card border border-line bg-card p-5 text-sm lift" style={{ animationDelay: "150ms" }}>
            <h2 className="font-display text-lg">ผู้สั่ง</h2>
            <p className="mt-2 font-semibold">{order.customerName}</p>
            <p>{order.phone}</p>
            {order.note ? <p className="mt-2 text-muted">โน้ต: {order.note}</p> : null}
          </section>
          <p className="text-sm text-muted">หน้านี้จะอัปเดตสถานะให้เอง เก็บรหัสไว้บอกคนส่งได้</p>
          <Link to="/" className="inline-flex h-12 items-center justify-center rounded-full border border-line bg-card font-semibold">
            สั่งเพิ่ม
          </Link>
        </article>
      )}
    </Shell>
  );
}

function Timeline({ status }: { status: OrderStatus }) {
  const index = Math.max(0, STEPS.indexOf(status));
  return (
    <ol className="mt-4 grid grid-cols-4 gap-2">
      {STEPS.map((step, stepIndex) => {
        const on = stepIndex <= index;
        return (
          <li key={step} className="grid gap-1">
            <span
              className={on ? "bar-on h-1.5 rounded-full bg-chili" : "h-1.5 rounded-full bg-line"}
              style={on ? { animationDelay: `${stepIndex * 90}ms` } : undefined}
            />
            <span className={stepIndex === index ? "text-xs font-semibold text-chili" : on ? "text-xs font-semibold" : "text-xs text-muted"}>{statusLabel(step)}</span>
          </li>
        );
      })}
    </ol>
  );
}
