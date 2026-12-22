import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Shell } from "@/components/shell";
import {
  baht,
  formatWhen,
  isTodayBangkok,
  itemSummary,
  STATUS_LABEL,
  statusLabel,
  type OrderStatus,
} from "@/lib/format";
import {
  adminLoad,
  adminStatus,
  changePin,
  saveSettings,
  setupPin,
  syncPending,
  testSheet,
  updateStatus,
  type OrderView,
  type ShopSettings,
} from "@/lib/orders.functions";
import { SHEET_SCRIPT } from "@/lib/sheet-script";

export const Route = createFileRoute("/admin")({
  component: AdminPage,
});

const PIN_KEY = "nb-kebab-admin-pin";
const FILTERS = ["all", "new", "cooking", "delivering", "done", "cancelled"] as const;

function AdminPage() {
  const [phase, setPhase] = useState<"loading" | "setup" | "lock" | "ready">("loading");
  const [pin, setPin] = useState("");
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [orders, setOrders] = useState<OrderView[]>([]);
  const [settings, setSettings] = useState<ShopSettings | null>(null);
  const [tab, setTab] = useState<"orders" | "shop">("orders");

  useEffect(() => {
    const saved = sessionStorage.getItem(PIN_KEY) ?? "";
    void (async () => {
      const status = await adminStatus();
      if (!status.ok) {
        setError(status.message);
        setPhase("lock");
        return;
      }
      if (!status.hasPin) {
        setPhase("setup");
        return;
      }
      if (saved) {
        const loaded = await adminLoad({ data: { pin: saved } });
        if (loaded.ok) {
          setPin(saved);
          setOrders(loaded.orders);
          setSettings(loaded.settings);
          setPhase("ready");
          return;
        }
      }
      setPhase("lock");
    })();
  }, []);

  async function unlock(nextPin: string, firstTime: boolean) {
    setError("");
    if (firstTime) {
      const created = await setupPin({ data: { pin: nextPin } });
      if (!created.ok) {
        setError(created.message);
        return;
      }
    }
    const loaded = await adminLoad({ data: { pin: nextPin } });
    if (!loaded.ok) {
      setError(loaded.message);
      return;
    }
    sessionStorage.setItem(PIN_KEY, nextPin);
    setPin(nextPin);
    setOrders(loaded.orders);
    setSettings(loaded.settings);
    setDraft("");
    setPhase("ready");
  }

  async function refresh(current = pin) {
    const loaded = await adminLoad({ data: { pin: current } });
    if (!loaded.ok) {
      setError(loaded.message);
      if (loaded.message === "รหัสไม่ถูกต้อง") {
        sessionStorage.removeItem(PIN_KEY);
        setPhase("lock");
      }
      return;
    }
    setOrders(loaded.orders);
    setSettings(loaded.settings);
  }

  return (
    <Shell width="max-w-3xl">
      <h1 className="font-display text-2xl">ห้องครัว</h1>
      <p className="text-sm text-muted">ดูออเดอร์ ส่งออก Excel และส่งเข้า Google Sheet</p>
      {phase === "loading" ? <p className="mt-6 text-sm">กำลังเปิดห้องครัว...</p> : null}
      {phase === "setup" ? (
        <PinForm
          title="ตั้งรหัสแอดมินครั้งแรก"
          hint="ตัวเลข 4–8 หลัก ใช้เปิดหน้ารายการออเดอร์ อย่าใช้รหัสที่เดาง่าย"
          action="ตั้งรหัส"
          error={error}
          onSubmit={(value) => void unlock(value, true)}
        />
      ) : null}
      {phase === "lock" ? (
        <PinForm
          title="ใส่รหัสแอดมิน"
          hint="รหัสนี้คนสั่งอาหารไม่ต้องรู้"
          action="เข้าดูออเดอร์"
          error={error}
          onSubmit={(value) => void unlock(value, false)}
        />
      ) : null}
      {phase === "ready" && settings ? (
        <Dashboard
          pin={pin}
          orders={orders}
          settings={settings}
          tab={tab}
          setTab={setTab}
          error={error}
          setError={setError}
          onRefresh={() => void refresh()}
          onOrders={setOrders}
          onSettings={setSettings}
          onLock={() => {
            sessionStorage.removeItem(PIN_KEY);
            setPin("");
            setPhase("lock");
          }}
          onPin={(next) => {
            sessionStorage.setItem(PIN_KEY, next);
            setPin(next);
          }}
        />
      ) : null}
    </Shell>
  );
}

function PinForm({
  title,
  hint,
  action,
  error,
  onSubmit,
}: {
  title: string;
  hint: string;
  action: string;
  error: string;
  onSubmit: (pin: string) => void;
}) {
  const [value, setValue] = useState("");
  return (
    <form
      className="mt-6 grid max-w-sm gap-3 rounded-card border border-line bg-card p-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(value);
      }}
    >
      <h2 className="font-display text-xl">{title}</h2>
      <p className="text-sm text-muted">{hint}</p>
      <input
        value={value}
        onChange={(event) => setValue(event.target.value.replace(/\D/g, "").slice(0, 8))}
        inputMode="numeric"
        autoComplete="off"
        placeholder="รหัสตัวเลข"
        className="h-12 rounded-2xl border border-line bg-paper px-4 text-base tracking-widest"
      />
      {error ? <p className="text-sm font-semibold text-chili">{error}</p> : null}
      <button type="submit" className="h-12 rounded-full bg-chili font-semibold text-chili-ink">
        {action}
      </button>
    </form>
  );
}

function Dashboard({
  pin,
  orders,
  settings,
  tab,
  setTab,
  error,
  setError,
  onRefresh,
  onOrders,
  onSettings,
  onLock,
  onPin,
}: {
  pin: string;
  orders: OrderView[];
  settings: ShopSettings;
  tab: "orders" | "shop";
  setTab: (tab: "orders" | "shop") => void;
  error: string;
  setError: (value: string) => void;
  onRefresh: () => void;
  onOrders: (orders: OrderView[]) => void;
  onSettings: (settings: ShopSettings) => void;
  onLock: () => void;
  onPin: (pin: string) => void;
}) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((order) => {
      if (filter !== "all" && order.status !== filter) return false;
      if (!q) return true;
      const blob = `${order.id} ${order.customerName} ${order.phone} ${order.address}`.toLowerCase();
      return blob.includes(q);
    });
  }, [orders, filter, query]);

  const today = orders.filter((order) => order.status !== "cancelled" && isTodayBangkok(order.createdAt));
  const revenue = today.reduce((sum, order) => sum + order.total, 0);

  async function setStatus(order: OrderView, status: OrderStatus) {
    setError("");
    const result = await updateStatus({ data: { pin, id: order.id, status } });
    if (!result.ok) {
      setError(result.message);
      return;
    }
    onOrders(orders.map((item) => (item.id === order.id ? { ...item, status } : item)));
  }

  return (
    <div className="mt-4 grid gap-4">
      <div className="grid grid-cols-2 gap-3">
        <Stat label="ออเดอร์วันนี้" value={String(today.length)} />
        <Stat label="ยอดวันนี้" value={baht(revenue)} />
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab("orders")}
          className={tab === "orders" ? tabOn : tabOff}
        >
          ออเดอร์
        </button>
        <button type="button" onClick={() => setTab("shop")} className={tab === "shop" ? tabOn : tabOff}>
          ร้านและชีต
        </button>
        <button type="button" onClick={onRefresh} className={tabOff}>
          รีเฟรช
        </button>
        <button type="button" onClick={() => exportExcel(visible)} className={tabOff}>
          ส่งออก Excel
        </button>
        <button type="button" onClick={onLock} className={tabOff}>
          ล็อก
        </button>
      </div>
      {error ? <p className="text-sm font-semibold text-chili">{error}</p> : null}
      {notice ? <p className="text-sm font-semibold text-herb">{notice}</p> : null}
      {tab === "orders" ? (
        <div className="grid gap-3">
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="ค้นหารหัส ชื่อ เบอร์ หรือที่อยู่"
            className="h-12 rounded-2xl border border-line bg-card px-4 text-base"
          />
          <div className="flex gap-2 overflow-x-auto pb-1">
            {FILTERS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setFilter(item)}
                className={filter === item ? tabOn : tabOff}
              >
                {item === "all" ? "ทั้งหมด" : statusLabel(item)}
              </button>
            ))}
          </div>
          {visible.length === 0 ? (
            <p className="rounded-card border border-dashed border-line bg-card p-4 text-sm text-muted">
              ยังไม่มีออเดอร์ในมุมนี้
            </p>
          ) : (
            visible.map((order) => (
              <article key={order.id} className="rounded-card border border-line bg-card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-xl">{order.id}</h2>
                    <p className="text-xs text-muted">{formatWhen(order.createdAt)}</p>
                  </div>
                  <span className="rounded-full bg-paper px-3 py-1 text-xs font-semibold">
                    {statusLabel(order.status)}
                  </span>
                </div>
                <p className="mt-2 font-semibold">{order.customerName}</p>
                <a href={`tel:${order.phone}`} className="text-sm text-chili">
                  {order.phone}
                </a>
                <p className="mt-1 whitespace-pre-wrap text-sm">{order.address}</p>
                <p className="mt-2 text-sm">{itemSummary(order.items)}</p>
                {order.note ? <p className="mt-1 text-sm text-muted">โน้ต: {order.note}</p> : null}
                <p className="mt-2 font-semibold">
                  {baht(order.total)} · {order.payment === "transfer" ? "โอน" : "เงินสด"}
                </p>
                <p className="mt-1 text-xs text-muted">
                  {order.sheetSynced
                    ? "เข้า Google Sheet แล้ว"
                    : order.sheetError
                      ? `ชีต: ${order.sheetError}`
                      : "ยังไม่ได้ส่งเข้าชีต"}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {(Object.keys(STATUS_LABEL) as OrderStatus[]).map((status) => (
                    <button
                      key={status}
                      type="button"
                      disabled={order.status === status}
                      onClick={() => void setStatus(order, status)}
                      className="h-10 rounded-full border border-line px-3 text-xs font-semibold disabled:bg-ink disabled:text-card"
                    >
                      {statusLabel(status)}
                    </button>
                  ))}
                </div>
              </article>
            ))
          )}
        </div>
      ) : (
        <ShopForm
          pin={pin}
          settings={settings}
          onSettings={onSettings}
          onNotice={setNotice}
          onError={setError}
          onPin={onPin}
        />
      )}
    </div>
  );
}

function ShopForm({
  pin,
  settings,
  onSettings,
  onNotice,
  onError,
  onPin,
}: {
  pin: string;
  settings: ShopSettings;
  onSettings: (settings: ShopSettings) => void;
  onNotice: (value: string) => void;
  onError: (value: string) => void;
  onPin: (pin: string) => void;
}) {
  const [webhook, setWebhook] = useState(settings.webhook);
  const [promptpay, setPromptpay] = useState(settings.promptpay);
  const [shopNote, setShopNote] = useState(settings.shopNote);
  const [open, setOpen] = useState(settings.open);
  const [nextPin, setNextPin] = useState("");
  const [copied, setCopied] = useState(false);

  async function save(event: FormEvent) {
    event.preventDefault();
    onError("");
    onNotice("");
    const result = await saveSettings({
      data: { pin, webhook, promptpay, shopNote, open },
    });
    if (!result.ok) {
      onError(result.message);
      return;
    }
    onSettings({ webhook, promptpay, shopNote, open });
    onNotice("บันทึกการตั้งร้านแล้ว");
  }

  return (
    <form onSubmit={(event) => void save(event)} className="grid gap-4">
      <label className="flex items-center justify-between gap-3 rounded-card border border-line bg-card p-4">
        <span>
          <span className="block font-semibold">เปิดรับออเดอร์</span>
          <span className="text-sm text-muted">ปิดเมื่อของหมดหรือร้านปิด</span>
        </span>
        <button
          type="button"
          aria-pressed={open}
          onClick={() => setOpen((value) => !value)}
          className={
            open
              ? "h-11 rounded-full bg-herb px-4 text-sm font-semibold text-card"
              : "h-11 rounded-full bg-ink px-4 text-sm font-semibold text-card"
          }
        >
          {open ? "เปิดอยู่" : "ปิดอยู่"}
        </button>
      </label>
      <label className="grid gap-1 text-sm font-semibold">
        ข้อความบนหน้าร้าน
        <textarea
          value={shopNote}
          onChange={(event) => setShopNote(event.target.value)}
          rows={2}
          placeholder="ส่งในละแวกใกล้ร้าน ปิดรับตอนสามทุ่ม"
          className="rounded-2xl border border-line bg-card px-4 py-3 text-base font-normal"
        />
      </label>
      <label className="grid gap-1 text-sm font-semibold">
        ข้อมูลโอนเงิน ที่ลูกค้าเห็นถ้าเลือกโอน
        <textarea
          value={promptpay}
          onChange={(event) => setPromptpay(event.target.value)}
          rows={2}
          placeholder="พร้อมเพย์ 08xxxxxxxx ชื่อบัญชี"
          className="rounded-2xl border border-line bg-card px-4 py-3 text-base font-normal"
        />
      </label>
      <section className="grid gap-3 rounded-card border border-line bg-card p-4">
        <h2 className="font-display text-lg">Google Sheet</h2>
        <ol className="list-decimal space-y-1 pl-5 text-sm text-muted">
          <li>สร้าง Google Sheet ว่างไว้เก็บออเดอร์</li>
          <li>เมนู Extensions แล้ว Apps Script วางสคริปต์ด้านล่างทับของเดิม</li>
          <li>Deploy เป็น Web app, Execute as Me, Who has access เลือก Anyone</li>
          <li>วางลิงก์ที่ขึ้นต้นด้วย https://script.google.com แล้วกดทดสอบ</li>
        </ol>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard.writeText(SHEET_SCRIPT);
            setCopied(true);
          }}
          className="h-11 rounded-full border border-line text-sm font-semibold"
        >
          {copied ? "คัดลอกสคริปต์แล้ว" : "คัดลอกสคริปต์"}
        </button>
        <label className="grid gap-1 text-sm font-semibold">
          ลิงก์เว็บแอป
          <input
            value={webhook}
            onChange={(event) => setWebhook(event.target.value)}
            placeholder="https://script.google.com/macros/s/.../exec"
            className="h-12 rounded-2xl border border-line bg-paper px-4 text-base font-normal"
          />
        </label>
        <div className="flex flex-wrap gap-2">
          <button type="submit" className="h-11 rounded-full bg-chili px-4 text-sm font-semibold text-chili-ink">
            บันทึก
          </button>
          <button
            type="button"
            onClick={() => {
              void (async () => {
                onError("");
                const saved = await saveSettings({ data: { pin, webhook, promptpay, shopNote, open } });
                if (!saved.ok) {
                  onError(saved.message);
                  return;
                }
                onSettings({ webhook, promptpay, shopNote, open });
                const result = await testSheet({ data: { pin } });
                if (!result.ok) onError(result.message);
                else onNotice("ส่งแถวทดสอบเข้าชีตแล้ว ลบแถว TEST ได้");
              })();
            }}
            className="h-11 rounded-full border border-line px-4 text-sm font-semibold"
          >
            ทดสอบส่งชีต
          </button>
          <button
            type="button"
            onClick={() => {
              void (async () => {
                onError("");
                const result = await syncPending({ data: { pin } });
                if (!result.ok) onError(result.message);
                else onNotice(`ส่งออเดอร์ที่ค้างเข้าชีต ${result.sent} รายการ`);
              })();
            }}
            className="h-11 rounded-full border border-line px-4 text-sm font-semibold"
          >
            ส่งออเดอร์ที่ค้าง
          </button>
        </div>
      </section>
      <section className="grid gap-2 rounded-card border border-line bg-card p-4">
        <h2 className="font-display text-lg">เปลี่ยนรหัส</h2>
        <input
          value={nextPin}
          onChange={(event) => setNextPin(event.target.value.replace(/\D/g, "").slice(0, 8))}
          inputMode="numeric"
          placeholder="รหัสใหม่ 4–8 หลัก"
          className="h-12 rounded-2xl border border-line bg-paper px-4 text-base"
        />
        <button
          type="button"
          onClick={() => {
            void (async () => {
              const result = await changePin({ data: { pin, next: nextPin } });
              if (!result.ok) {
                onError(result.message);
                return;
              }
              onPin(nextPin);
              setNextPin("");
              onNotice("เปลี่ยนรหัสแล้ว");
            })();
          }}
          className="h-11 w-fit rounded-full border border-line px-4 text-sm font-semibold"
        >
          เปลี่ยนรหัส
        </button>
      </section>
    </form>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-card border border-line bg-card p-4">
      <p className="text-xs text-muted">{label}</p>
      <p className="font-display text-2xl leading-tight">{value}</p>
    </div>
  );
}

const tabOn = "h-11 shrink-0 rounded-full bg-ink px-4 text-sm font-semibold text-card";
const tabOff = "h-11 shrink-0 rounded-full border border-line bg-card px-4 text-sm font-semibold";

function exportExcel(orders: OrderView[]) {
  const header = ["เวลา", "รหัส", "ชื่อ", "โทร", "ที่อยู่", "รายการ", "ยอดบาท", "ชำระ", "สถานะ", "หมายเหตุ", "ชีต"];
  const rows = orders.map((order) => [
    formatWhen(order.createdAt),
    order.id,
    order.customerName,
    order.phone,
    order.address,
    itemSummary(order.items),
    String(order.total),
    order.payment === "transfer" ? "โอนเงิน" : "เงินสด",
    statusLabel(order.status),
    order.note,
    order.sheetSynced ? "เข้าชีตแล้ว" : order.sheetError || "ยังไม่ส่งชีต",
  ]);
  const body = [header, ...rows]
    .map(
      (row) =>
        `<Row>${row
          .map((cell) => {
            const numeric = /^\d+$/.test(cell);
            const type = numeric ? "Number" : "String";
            return `<Cell><Data ss:Type="${type}">${escapeXml(cell)}</Data></Cell>`;
          })
          .join("")}</Row>`,
    )
    .join("");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
<Worksheet ss:Name="Orders"><Table>${body}</Table></Worksheet>
</Workbook>`;
  const blob = new Blob([xml], { type: "application/vnd.ms-excel" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "NB-Kebab-orders.xls";
  link.click();
  URL.revokeObjectURL(url);
}

function escapeXml(value: string) {
  return value
    .replace(/&/g, "&" + "amp;")
    .replace(/</g, "&" + "lt;")
    .replace(/>/g, "&" + "gt;")
    .replace(/"/g, "&" + "quot;");
}
