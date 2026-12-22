import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Shell } from "@/components/shell";
import { cartTotal, useCart } from "@/lib/cart";
import { baht, extrasText, itemSummary } from "@/lib/format";
import { CHEESE, findMenu, NO_VEG } from "@/lib/menu";
import { rememberOrder } from "@/lib/order-history";
import { createOrder, publicShop } from "@/lib/orders.functions";
import { useHydrated } from "@/lib/use-hydrated";

export const Route = createFileRoute("/checkout")({
  loader: () => publicShop(),
  component: Checkout,
});

function Checkout() {
  const shop = Route.useLoaderData();
  const navigate = useNavigate();
  const hydrated = useHydrated();
  const lines = useCart((state) => state.lines);
  const clear = useCart((state) => state.clear);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [website, setWebsite] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const total = hydrated ? cartTotal(lines) : 0;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    setError("");
    setPending(true);
    try {
      const result = await createOrder({
        data: {
          name,
          phone,
          note,
          website,
          items: lines.map((line) => ({
            menuId: line.menuId,
            cheese: line.cheese,
            noVeg: Boolean(line.noVeg),
            qty: line.qty,
          })),
        },
      });
      if (!result.ok) {
        setError(result.message);
        setPending(false);
        return;
      }
      clear();
      rememberOrder({
        id: result.id,
        at: new Date().toISOString(),
        total,
        summary: itemSummary(
          lines.map((line) => ({
            name: findMenu(line.menuId)?.name ?? line.menuId,
            qty: line.qty,
            cheese: line.cheese,
            noVeg: Boolean(line.noVeg),
          })),
        ),
      });
      await navigate({ to: "/order/$id", params: { id: result.id } });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "สั่งไม่สำเร็จ");
      setPending(false);
    }
  }

  return (
    <Shell>
      <form onSubmit={submit} className="grid gap-4 pb-28">
        <div>
          <h1 className="font-display text-2xl">ยืนยันออเดอร์</h1>
          <p className="text-sm text-muted">กรอกชื่อกับเบอร์ ร้านจะเห็นออเดอร์ทันที</p>
        </div>
        {!hydrated || lines.length === 0 ? (
          <div className="rounded-card border border-line bg-card p-4">
            <p>ตะกร้าว่างอยู่</p>
            <Link to="/" className="mt-3 inline-flex h-11 items-center font-semibold text-chili">
              กลับไปเลือกเมนู
            </Link>
          </div>
        ) : (
          <ul className="rise rounded-card border border-line bg-card p-4 lift">
            {lines.map((line) => {
              const item = findMenu(line.menuId);
              if (!item) return null;
              const extra = extrasText(line);
              const price =
                (item.price + (line.cheese ? CHEESE : 0) + (line.noVeg ? NO_VEG : 0)) * line.qty;
              return (
                <li
                  key={`${line.menuId}-${line.cheese ? "c" : "p"}-${line.noVeg ? "n" : "v"}`}
                  className="flex justify-between gap-3 py-1 text-sm"
                >
                  <span>
                    {item.name}
                    {extra ? ` ${extra}` : ""} x{line.qty}
                  </span>
                  <span className="shrink-0 font-semibold">{baht(price)}</span>
                </li>
              );
            })}
            <li className="mt-2 flex justify-between border-t border-line pt-3 font-display text-xl">
              <span>รวม</span>
              <span>{baht(total)}</span>
            </li>
          </ul>
        )}

        <label className="grid gap-1 text-sm font-semibold">
          ชื่อผู้รับ
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            autoComplete="name"
            placeholder="ชื่อที่ให้คนส่งเรียก"
            className="h-12 rounded-2xl border border-line bg-card px-4 text-base font-normal"
          />
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          เบอร์โทร
          <input
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            required
            inputMode="tel"
            autoComplete="tel"
            placeholder="08xxxxxxxx"
            className="h-12 rounded-2xl border border-line bg-card px-4 text-base font-normal"
          />
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          โน้ตถึงร้าน
          <textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            rows={2}
            placeholder="ซอสแยก เผ็ดน้อย"
            className="rounded-2xl border border-line bg-card px-4 py-3 text-base font-normal"
          />
        </label>
        <input
          value={website}
          onChange={(event) => setWebsite(event.target.value)}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="absolute h-0 w-0 opacity-0"
        />
        {error ? <p className="text-sm font-semibold text-chili">{error}</p> : null}
        {!shop.open ? <p className="text-sm font-semibold text-chili">ร้านปิดรับออเดอร์ชั่วคราว</p> : null}
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-card px-4 py-3">
          <div className="mx-auto flex max-w-lg items-center gap-3">
            <Link to="/" className="inline-flex h-12 items-center px-2 text-sm font-semibold">
              แก้เมนู
            </Link>
            <button
              type="submit"
              disabled={pending || !shop.open || lines.length === 0}
              className="cta ml-auto inline-flex h-12 items-center rounded-full bg-chili px-5 font-semibold text-chili-ink disabled:opacity-40"
            >
              {pending ? "กำลังส่ง..." : `สั่ง ${baht(total)}`}
            </button>
          </div>
        </div>
      </form>
    </Shell>
  );
}
