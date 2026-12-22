import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

export function Shell({
  children,
  width = "max-w-lg",
}: {
  children: ReactNode;
  width?: string;
}) {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-line bg-card/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center gap-3 px-4">
          <Link to="/" className="flex min-w-0 items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-chili font-display text-sm font-bold text-chili-ink">
              NB
            </span>
            <span className="min-w-0">
              <span className="block font-display text-lg leading-tight">NB Kebab</span>
              <span className="block truncate text-xs text-muted">สั่งจากที่ไกล · ส่งถึงที่</span>
            </span>
          </Link>
          <Link
            to="/orders"
            className="ml-auto inline-flex h-11 items-center rounded-full border border-line px-4 text-sm font-semibold"
          >
            ประวัติ
          </Link>
          <Link
            to="/admin"
            className="inline-flex h-11 items-center rounded-full border border-line px-4 text-sm font-semibold"
          >
            แอดมิน
          </Link>
        </div>
      </header>
      <div className={`mx-auto px-4 py-4 ${width}`}>{children}</div>
    </div>
  );
}
