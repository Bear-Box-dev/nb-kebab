import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { Shell } from "@/components/shell";
import { cartCount, cartTotal, lineQty, useCart } from "@/lib/cart";
import { baht, extrasText } from "@/lib/format";
import { CHEESE, findMenu, MENU, NO_VEG } from "@/lib/menu";
import { publicShop, type ShopPublic } from "@/lib/orders.functions";
import { useHydrated } from "@/lib/use-hydrated";

export const Route = createFileRoute("/")({
  loader: () => publicShop(),
  component: Home,
});

function Home() {
  const shop = Route.useLoaderData();
  const hydrated = useHydrated();
  const lines = useCart((state) => state.lines);
  const count = hydrated ? cartCount(lines) : 0;
  const total = hydrated ? cartTotal(lines) : 0;

  return (
    <Shell width="max-w-5xl">
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start lg:gap-6">
        <div className={count > 0 ? "pb-28 lg:pb-0" : ""}>
          <Hero shop={shop} />
          <h2 className="mt-6 font-display text-xl">เมนูเคบับ</h2>
          <p className="text-sm text-muted">เลือกจำนวน แล้วเพิ่มชีสหรือไม่ใส่ผักอย่างละ +{CHEESE} บาท</p>
          <div className="mt-3 grid gap-3">
            {MENU.map((item, index) => (
              <MenuCard key={item.id} id={item.id} index={index} eager={index === 0} open={shop.open} />
            ))}
          </div>
        </div>
        <CartAside count={count} total={total} open={shop.open} />
      </div>
      {count > 0 ? <CartBar count={count} total={total} open={shop.open} /> : null}
    </Shell>
  );
}

function Hero({ shop }: { shop: ShopPublic }) {
  return (
    <section className="rise relative overflow-hidden rounded-card border border-line bg-card lift">
      <div className="relative h-48 overflow-hidden sm:h-56">
        <img
          src="/menu/hero.jpg"
          alt="เคบับห่อสดของร้าน NB Kebab"
          className="hero-photo h-full w-full object-cover"
        />
      </div>
      <div className="flex items-start justify-between gap-3 px-4 py-3">
        <div>
          <p className="font-display text-2xl leading-tight">ห่อสด ส่งถึงที่</p>
          <p className="mt-1 text-sm text-muted">ไก่ เนื้อ ทูน่า เลือกผสมได้ เพิ่มชีสหรือไม่ใส่ผักได้ทุกเมนู</p>
        </div>
        <span
          className={
            shop.open
              ? "live-pill shrink-0 rounded-full bg-herb px-3 py-1 text-xs font-semibold text-card"
              : "shrink-0 rounded-full bg-ink px-3 py-1 text-xs font-semibold text-card"
          }
        >
          {shop.open ? "เปิดรับออเดอร์" : "ปิดชั่วคราว"}
        </span>
      </div>
      {shop.shopNote ? (
        <p className="border-t border-line px-4 py-3 text-sm">{shop.shopNote}</p>
      ) : null}
    </section>
  );
}

function MenuCard({ id, index, eager, open }: { id: string; index: number; eager: boolean; open: boolean }) {
  const item = findMenu(id);
  const [cheese, setCheese] = useState(false);
  const [noVeg, setNoVeg] = useState(false);
  const [pip, setPip] = useState(0);
  const lines = useCart((state) => state.lines);
  const add = useCart((state) => state.add);
  const setQty = useCart((state) => state.setQty);
  const hydrated = useHydrated();
  if (!item) return null;
  const qty = hydrated ? lineQty(lines, id, cheese, noVeg) : 0;
  const inCart = hydrated
    ? lines.filter((line) => line.menuId === id).reduce((sum, line) => sum + line.qty, 0)
    : 0;
  const price = item.price + (cheese ? CHEESE : 0) + (noVeg ? NO_VEG : 0);
  const addOne = () => {
    add(id, cheese, noVeg);
    setPip((value) => value + 1);
  };

  return (
    <article
      className="rise rounded-card border border-line bg-card p-3 lift"
      style={{ animationDelay: `${80 + index * 70}ms` }}
    >
      <div className="flex gap-3">
        <div className="relative size-28 shrink-0">
          <img
            src={item.image}
            alt={item.name}
            width={112}
            height={112}
            loading={eager ? "eager" : "lazy"}
            className="size-28 rounded-2xl object-cover"
          />
          {pip > 0 ? <span key={pip} className="added-ring" aria-hidden="true" /> : null}
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-start gap-2">
            <h3 className="font-display text-xl leading-tight">{item.name}</h3>
            {item.tag ? (
              <span className="rounded-full bg-paper px-2 py-0.5 text-xs font-semibold text-chili">
                {item.tag}
              </span>
            ) : null}
          </div>
          <p className="mt-1 line-clamp-2 text-sm text-muted">{item.blurb}</p>
          <div className="mt-auto flex items-end justify-between gap-2 pt-2">
            <p key={price} className="qty-pop font-semibold text-chili">
              {baht(price)}
            </p>
            <div className="relative">
              {pip > 0 ? (
                <span key={pip} className="pip">
                  +1
                </span>
              ) : null}
              <Qty
                qty={qty}
                disabled={!open}
                onAdd={addOne}
                onDec={() => setQty(id, cheese, noVeg, qty - 1)}
                onInc={addOne}
              />
            </div>
          </div>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-pressed={cheese}
          onClick={() => setCheese((value) => !value)}
          className={
            cheese
              ? "chip-on inline-flex h-11 items-center rounded-full bg-chili px-4 text-sm font-semibold text-chili-ink"
              : "inline-flex h-11 items-center rounded-full border border-line bg-paper px-4 text-sm font-semibold"
          }
        >
          เพิ่มชีส +{CHEESE}
        </button>
        <button
          type="button"
          aria-pressed={noVeg}
          onClick={() => setNoVeg((value) => !value)}
          className={
            noVeg
              ? "chip-on inline-flex h-11 items-center rounded-full bg-herb px-4 text-sm font-semibold text-card"
              : "inline-flex h-11 items-center rounded-full border border-line bg-paper px-4 text-sm font-semibold"
          }
        >
          ไม่ใส่ผัก +{NO_VEG}
        </button>
        {inCart > 0 ? <p className="text-xs text-muted">ในตะกร้า {inCart} ชิ้น</p> : null}
      </div>
      {!open ? <p className="mt-2 text-sm text-chili">ร้านปิดรับออเดอร์ชั่วคราว</p> : null}
    </article>
  );
}

function Qty({
  qty,
  disabled,
  onAdd,
  onDec,
  onInc,
}: {
  qty: number;
  disabled: boolean;
  onAdd: () => void;
  onDec: () => void;
  onInc: () => void;
}) {
  if (qty <= 0) {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={onAdd}
        className="inline-flex h-11 items-center rounded-full bg-chili px-4 text-sm font-semibold text-chili-ink disabled:opacity-40"
      >
        เพิ่ม
      </button>
    );
  }
  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        aria-label="ลดจำนวน"
        onClick={onDec}
        className="grid size-11 place-items-center rounded-full border border-line"
      >
        <Minus className="size-4" aria-hidden="true" />
      </button>
      <span key={qty} className="qty-pop w-6 text-center font-semibold">
        {qty}
      </span>
      <button
        type="button"
        aria-label="เพิ่มจำนวน"
        disabled={disabled || qty >= 20}
        onClick={onInc}
        className="grid size-11 place-items-center rounded-full bg-chili text-chili-ink disabled:opacity-40"
      >
        <Plus className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}

function CartAside({ count, total, open }: { count: number; total: number; open: boolean }) {
  const lines = useCart((state) => state.lines);
  if (count <= 0) {
    return (
      <aside className="rise sticky top-20 mt-6 hidden rounded-card border border-dashed border-line bg-card p-4 lg:block">
        <p className="font-display text-lg">ตะกร้ายังว่าง</p>
        <p className="mt-1 text-sm text-muted">เลือกเมนูทางซ้าย แล้วกดสั่งเลย</p>
      </aside>
    );
  }
  return (
    <aside className="rise sticky top-20 mt-6 hidden rounded-card border border-line bg-card p-4 lift lg:block">
      <CartLines lines={lines} />
      <p className="mt-3 font-display text-2xl">{baht(total)}</p>
      <CheckoutLink open={open} />
    </aside>
  );
}

function CartBar({ count, total, open }: { count: number; total: number; open: boolean }) {
  return (
    <div className="cart-dock fixed inset-x-0 bottom-0 z-20 border-t border-line bg-card/95 px-4 py-3 shadow-[0_-12px_30px_-18px_rgb(28_20_16_/_0.45)] backdrop-blur lg:hidden">
      <div className="mx-auto flex max-w-lg items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs text-muted">{count} ชิ้นในตะกร้า</p>
          <p key={count} className="qty-pop font-display text-xl leading-tight">
            {baht(total)}
          </p>
        </div>
        <CheckoutLink open={open} compact />
      </div>
    </div>
  );
}

function CheckoutLink({ open, compact = false }: { open: boolean; compact?: boolean }) {
  if (!open) {
    return (
      <p className={compact ? "text-sm font-semibold text-chili" : "mt-3 text-sm font-semibold text-chili"}>
        ร้านปิดรับออเดอร์
      </p>
    );
  }
  return (
    <Link
      to="/checkout"
      className={
        compact
          ? "cta inline-flex h-12 items-center rounded-full bg-chili px-5 font-semibold text-chili-ink"
          : "cta mt-3 inline-flex h-12 w-full items-center justify-center rounded-full bg-chili font-semibold text-chili-ink"
      }
    >
      สั่งเลย
    </Link>
  );
}

function CartLines({ lines }: { lines: { menuId: string; cheese: boolean; noVeg?: boolean; qty: number }[] }) {
  const setQty = useCart((state) => state.setQty);
  return (
    <ul className="grid gap-2">
      {lines.map((line) => {
        const item = findMenu(line.menuId);
        if (!item) return null;
        const extra = extrasText(line);
        const price = (item.price + (line.cheese ? CHEESE : 0) + (line.noVeg ? NO_VEG : 0)) * line.qty;
        return (
          <li
            key={`${line.menuId}-${line.cheese ? "c" : "p"}-${line.noVeg ? "n" : "v"}`}
            className="flex items-center gap-2 text-sm"
          >
            <span className="min-w-0 flex-1">
              {item.name}
              {extra ? ` ${extra}` : ""} · {line.qty}
            </span>
            <span className="shrink-0">{baht(price)}</span>
            <button
              type="button"
              onClick={() => setQty(line.menuId, line.cheese, Boolean(line.noVeg), 0)}
              className="h-8 px-1 text-xs text-muted"
            >
              เอาออก
            </button>
          </li>
        );
      })}
    </ul>
  );
}
