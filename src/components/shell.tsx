import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { cartCount, useCart } from "@/lib/cart";
import { useHydrated } from "@/lib/use-hydrated";

export function Shell({
  children,
  width = "max-w-lg",
}: {
  children: ReactNode;
  width?: string;
}) {
  const hydrated = useHydrated();
  const count = useCart((state) => cartCount(state.lines));
  const bag = hydrated ? count : 0;

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-line bg-card/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center gap-2 px-3 py-1.5">
          <Link to="/" className="flex min-w-0 items-center">
            <img
              src="/logo.png"
              alt="NB Kebab"
              width={720}
              height={717}
              className="h-20 w-auto"
            />
          </Link>
          <div className="ml-auto flex items-center gap-2">
            {bag > 0 ? (
              <Link
                key={bag}
                to="/checkout"
                aria-label={`ตะกร้า ${bag} ชิ้น`}
                className="bag-pop grid size-10 place-items-center rounded-full bg-chili text-sm font-bold text-chili-ink"
              >
                {bag}
              </Link>
            ) : null}
            <Link
              to="/orders"
              className="inline-flex h-10 items-center rounded-full border border-line bg-card/80 px-3 text-sm font-semibold"
            >
              ประวัติ
            </Link>
            <Link
              to="/admin"
              className="inline-flex h-10 items-center rounded-full border border-line bg-card/80 px-3 text-sm font-semibold"
            >
              แอดมิน
            </Link>
          </div>
        </div>
      </header>
      <div className={`mx-auto px-4 py-4 ${width}`}>{children}</div>
    </div>
  );
}