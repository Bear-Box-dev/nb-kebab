import { createServerFn } from "@tanstack/react-start";
import { CHEESE, findMenu, NO_VEG } from "@/lib/menu";

export type OrderItem = {
  menuId: string;
  name: string;
  cheese: boolean;
  noVeg: boolean;
  qty: number;
  unit: number;
  line: number;
};

export type OrderView = {
  id: string;
  customerName: string;
  phone: string;
  address: string;
  note: string;
  payment: "cash" | "transfer" | "";
  items: OrderItem[];
  total: number;
  status: "new" | "cooking" | "delivering" | "done" | "cancelled";
  sheetSynced: boolean;
  sheetError: string;
  createdAt: string;
};

export type ShopPublic = {
  open: boolean;
  promptpay: string;
  shopNote: string;
};

export type ShopSettings = ShopPublic & {
  webhook: string;
};

const STATUSES = ["new", "cooking", "delivering", "done", "cancelled"] as const;

type OrderRow = {
  id: string;
  customer_name: string;
  phone: string;
  address: string;
  note: string;
  payment: string;
  items_json: string;
  total: number | string;
  status: string;
  sheet_synced: boolean | string | number;
  sheet_error: string;
  created_at: unknown;
};

function fail(error: unknown): { ok: false; message: string } {
  if (error instanceof Error && error.message) return { ok: false, message: error.message };
  return { ok: false, message: "ทำรายการไม่สำเร็จ" };
}

function asRecord(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== "object") throw new Error("ข้อมูลไม่ถูกต้อง");
  return input as Record<string, unknown>;
}

function requiredText(value: unknown, max: number, label: string) {
  if (typeof value !== "string") throw new Error(`กรุณากรอก${label}`);
  const text = value.trim();
  if (!text) throw new Error(`กรุณากรอก${label}`);
  if (text.length > max) throw new Error(`${label}ยาวเกินไป`);
  return text;
}

function optionalText(value: unknown, max: number, label: string) {
  if (value == null) return "";
  if (typeof value !== "string") throw new Error(`${label}ไม่ถูกต้อง`);
  const text = value.trim();
  if (text.length > max) throw new Error(`${label}ยาวเกินไป`);
  return text;
}

function normalizePhone(value: unknown) {
  const raw = requiredText(value, 20, "เบอร์โทร");
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 9 || digits.length > 12) throw new Error("เบอร์โทรไม่ถูกต้อง");
  return digits;
}

function pinOf(input: unknown) {
  const pin = requiredText(asRecord(input).pin, 8, "รหัสแอดมิน");
  if (!/^\d{4,8}$/.test(pin)) throw new Error("รหัสต้องเป็นตัวเลข 4–8 หลัก");
  return pin;
}

function toIso(value: unknown) {
  if (value instanceof Date) return value.toISOString();
  const text = String(value ?? "");
  const date = new Date(text);
  if (!Number.isNaN(date.getTime())) return date.toISOString();
  return text;
}

function asBool(value: unknown) {
  return value === true || value === "t" || value === "true" || value === 1 || value === "1";
}

function parseItems(raw: string): OrderItem[] {
  try {
    const parsed = JSON.parse(raw) as OrderItem[];
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return [];
  }
}

function toView(row: OrderRow): OrderView {
  const payment = row.payment === "transfer" || row.payment === "cash" ? row.payment : "";
  const status = STATUSES.includes(row.status as (typeof STATUSES)[number])
    ? (row.status as OrderView["status"])
    : "new";
  return {
    id: row.id,
    customerName: row.customer_name,
    phone: row.phone,
    address: row.address,
    note: row.note,
    payment,
    items: parseItems(row.items_json).map((item) => ({ ...item, noVeg: item.noVeg === true })),
    total: Number(row.total),
    status,
    sheetSynced: asBool(row.sheet_synced),
    sheetError: row.sheet_error ?? "",
    createdAt: toIso(row.created_at),
  };
}

async function db() {
  const { getSql } = await import("@/lib/db");
  return getSql();
}

async function getSetting(key: string) {
  const sql = await db();
  const rows = await sql<{ value: string }>`select value from shop_settings where key = ${key}`;
  return rows[0]?.value ?? null;
}

async function setSetting(key: string, value: string) {
  const sql = await db();
  await sql`insert into shop_settings (key, value) values (${key}, ${value})
    on conflict (key) do update set value = excluded.value`;
}

async function hashPin(pin: string) {
  const { randomBytes, scryptSync } = await import("node:crypto");
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(pin, salt, 32).toString("hex");
  return `${salt}:${hash}`;
}

async function verifyPin(pin: string, stored: string) {
  const { scryptSync, timingSafeEqual } = await import("node:crypto");
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const next = scryptSync(pin, salt, 32);
  const prev = Buffer.from(hash, "hex");
  if (next.length !== prev.length) return false;
  return timingSafeEqual(next, prev);
}

async function assertPin(pin: string) {
  const stored = await getSetting("pin_hash");
  if (!stored) throw new Error("ยังไม่ได้ตั้งรหัสแอดมิน");
  const ok = await verifyPin(pin, stored);
  if (!ok) throw new Error("รหัสไม่ถูกต้อง");
}

function bkkStamp(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const pick = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${pick("year")}-${pick("month")}-${pick("day")} ${pick("hour")}:${pick("minute")}`;
}

function sheetBody(order: OrderView, statusLabel: string) {
  const items = order.items
    .map((item) => {
      const bits = [item.name];
      if (item.cheese) bits.push("+ชีส");
      if (item.noVeg) bits.push("ไม่ใส่ผัก");
      return `${bits.join(" ")} x${item.qty}`;
    })
    .join(", ");
  return {
    createdAt: bkkStamp(new Date(order.createdAt)),
    id: order.id,
    name: order.customerName,
    phone: order.phone,
    items,
    total: order.total,
    note: order.note,
    status: statusLabel,
  };
}

function allowedSheetHost(hostname: string) {
  return (
    hostname === "script.google.com" ||
    hostname === "script.googleusercontent.com" ||
    hostname.endsWith(".googleusercontent.com")
  );
}

async function postSheet(url: string, payload: unknown) {
  let current = url;
  const first = new URL(url);
  if (first.protocol !== "https:" || first.hostname !== "script.google.com") {
    throw new Error("ใช้ได้เฉพาะลิงก์เว็บแอปของ Google Apps Script");
  }
  for (let hop = 0; hop < 5; hop += 1) {
    const response = await fetch(current, {
      method: "POST",
      headers: { "content-type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload),
      redirect: "manual",
      signal: AbortSignal.timeout(12000),
    });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) throw new Error("Google Sheet ไม่ได้ตอบกลับ");
      const next = new URL(location, current);
      if (next.protocol !== "https:" || !allowedSheetHost(next.hostname)) {
        throw new Error("ปลายทางของ Google Sheet ไม่ถูกต้อง");
      }
      current = next.toString();
      continue;
    }
    if (!response.ok) throw new Error(`Google Sheet ตอบกลับ ${response.status}`);
    return;
  }
  throw new Error("ส่งเข้า Google Sheet ไม่สำเร็จ");
}

async function syncOrder(order: OrderView) {
  const webhook = (await getSetting("sheet_webhook"))?.trim() ?? "";
  if (!webhook) return { synced: false, error: "" };
  try {
    await postSheet(webhook, sheetBody(order, "รอร้านรับ"));
    const sql = await db();
    await sql`update orders set sheet_synced = true, sheet_error = '' where id = ${order.id}`;
    return { synced: true, error: "" };
  } catch (error) {
    const message = error instanceof Error ? error.message : "ส่งชีตไม่สำเร็จ";
    const sql = await db();
    await sql`update orders set sheet_synced = false, sheet_error = ${message.slice(0, 180)} where id = ${order.id}`;
    return { synced: false, error: message };
  }
}

function priceItems(rawItems: unknown): OrderItem[] {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw new Error("ยังไม่ได้เลือกเมนู");
  }
  if (rawItems.length > 12) throw new Error("รายการเยอะเกินไป");
  const merged = new Map<string, { menuId: string; cheese: boolean; noVeg: boolean; qty: number }>();
  for (const raw of rawItems) {
    const row = asRecord(raw);
    const menuId = requiredText(row.menuId, 40, "เมนู");
    const item = findMenu(menuId);
    if (!item) throw new Error("มีเมนูที่ไม่มีในร้าน");
    if (typeof row.cheese !== "boolean") throw new Error("ตัวเลือกชีสไม่ถูกต้อง");
    if (row.noVeg != null && typeof row.noVeg !== "boolean") throw new Error("ตัวเลือกผักไม่ถูกต้อง");
    const noVeg = row.noVeg === true;
    if (typeof row.qty !== "number" || !Number.isInteger(row.qty) || row.qty < 1 || row.qty > 20) {
      throw new Error("จำนวนไม่ถูกต้อง");
    }
    const key = `${menuId}:${row.cheese ? "1" : "0"}:${noVeg ? "1" : "0"}`;
    const prev = merged.get(key);
    const qty = (prev?.qty ?? 0) + row.qty;
    if (qty > 20) throw new Error("สั่งได้ไม่เกิน 20 ชิ้นต่อรายการ");
    merged.set(key, { menuId, cheese: row.cheese, noVeg, qty });
  }
  const items = [...merged.values()].map((line) => {
    const item = findMenu(line.menuId)!;
    const unit = item.price + (line.cheese ? CHEESE : 0) + (line.noVeg ? NO_VEG : 0);
    return {
      menuId: line.menuId,
      name: item.name,
      cheese: line.cheese,
      noVeg: line.noVeg,
      qty: line.qty,
      unit,
      line: unit * line.qty,
    };
  });
  const total = items.reduce((sum, item) => sum + item.line, 0);
  if (total <= 0 || total > 20000) throw new Error("ยอดสั่งไม่ถูกต้อง");
  return items;
}

async function makeId() {
  const { randomBytes } = await import("node:crypto");
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(6);
  let code = "NB-";
  for (const byte of bytes) code += alphabet[byte % alphabet.length];
  return code;
}

export const publicShop = createServerFn({ method: "GET" }).handler(async (): Promise<ShopPublic> => {
  try {
    const [open, promptpay, shopNote] = await Promise.all([
      getSetting("open"),
      getSetting("promptpay"),
      getSetting("shop_note"),
    ]);
    return {
      open: open !== "0",
      promptpay: promptpay ?? "",
      shopNote: shopNote ?? "",
    };
  } catch {
    return { open: true, promptpay: "", shopNote: "" };
  }
});

export const createOrder = createServerFn({ method: "POST" })
  .validator((input: unknown) => asRecord(input))
  .handler(async ({ data }) => {
    try {
      const website = optionalText(data.website, 80, "ช่องลับ");
      if (website) return { ok: true as const, id: "NB-000000", sheetSynced: false };
      const open = await getSetting("open");
      if (open === "0") throw new Error("ร้านปิดรับออเดอร์ชั่วคราว");
      const customerName = requiredText(data.name, 80, "ชื่อ");
      const phone = normalizePhone(data.phone);
      const note = optionalText(data.note, 300, "หมายเหตุ");
      const items = priceItems(data.items);
      const total = items.reduce((sum, item) => sum + item.line, 0);
      const sql = await db();
      let id = "";
      for (let attempt = 0; attempt < 5; attempt += 1) {
        id = await makeId();
        try {
          await sql`insert into orders
            (id, customer_name, phone, address, note, payment, items_json, total, status, sheet_synced, sheet_error)
            values (${id}, ${customerName}, ${phone}, ${""}, ${note}, ${""}, ${JSON.stringify(items)}, ${total}, 'new', false, '')`;
          break;
        } catch (error) {
          const message = error instanceof Error ? error.message : "";
          if (!message.includes("duplicate") && !message.includes("unique")) throw error;
          if (attempt === 4) throw new Error("สร้างรหัสออเดอร์ไม่สำเร็จ ลองอีกครั้ง");
        }
      }
      const order: OrderView = {
        id,
        customerName,
        phone,
        address: "",
        note,
        payment: "",
        items,
        total,
        status: "new",
        sheetSynced: false,
        sheetError: "",
        createdAt: new Date().toISOString(),
      };
      const sheet = await syncOrder(order);
      return { ok: true as const, id, sheetSynced: sheet.synced };
    } catch (error) {
      return fail(error);
    }
  });

export const getOrder = createServerFn({ method: "GET" })
  .validator((input: unknown) => {
    const id = requiredText(asRecord(input).id, 20, "รหัสออเดอร์");
    if (!/^NB-[A-Z0-9]{6}$/.test(id) && id !== "NB-000000") {
      throw new Error("รหัสออเดอร์ไม่ถูกต้อง");
    }
    return { id };
  })
  .handler(async ({ data }) => {
    try {
      const sql = await db();
      const rows = await sql<OrderRow>`select id, customer_name, phone, address, note, payment, items_json, total, status, sheet_synced, sheet_error, created_at from orders where id = ${data.id}`;
      if (!rows[0]) return { ok: false as const, message: "ไม่พบออเดอร์นี้" };
      return { ok: true as const, order: toView(rows[0]) };
    } catch (error) {
      return fail(error);
    }
  });

export const adminStatus = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const hash = await getSetting("pin_hash");
    return { ok: true as const, hasPin: Boolean(hash) };
  } catch (error) {
    return fail(error);
  }
});

export const setupPin = createServerFn({ method: "POST" })
  .validator((input: unknown) => ({ pin: pinOf(input) }))
  .handler(async ({ data }) => {
    try {
      const existing = await getSetting("pin_hash");
      if (existing) throw new Error("ตั้งรหัสไปแล้ว");
      await setSetting("pin_hash", await hashPin(data.pin));
      return { ok: true as const };
    } catch (error) {
      return fail(error);
    }
  });

async function loadAdmin(pin: string) {
  await assertPin(pin);
  const sql = await db();
  const rows = await sql<OrderRow>`select id, customer_name, phone, address, note, payment, items_json, total, status, sheet_synced, sheet_error, created_at
    from orders order by created_at desc limit 400`;
  const [webhook, promptpay, shopNote, open] = await Promise.all([
    getSetting("sheet_webhook"),
    getSetting("promptpay"),
    getSetting("shop_note"),
    getSetting("open"),
  ]);
  const settings: ShopSettings = {
    webhook: webhook ?? "",
    promptpay: promptpay ?? "",
    shopNote: shopNote ?? "",
    open: open !== "0",
  };
  return { orders: rows.map(toView), settings };
}

export const changePin = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const row = asRecord(input);
    return {
      pin: pinOf({ pin: row.pin }),
      next: pinOf({ pin: row.next }),
    };
  })
  .handler(async ({ data }) => {
    try {
      await assertPin(data.pin);
      await setSetting("pin_hash", await hashPin(data.next));
      return { ok: true as const };
    } catch (error) {
      return fail(error);
    }
  });

export const adminLoad = createServerFn({ method: "POST" })
  .validator((input: unknown) => ({ pin: pinOf(input) }))
  .handler(async ({ data }) => {
    try {
      const payload = await loadAdmin(data.pin);
      return { ok: true as const, ...payload };
    } catch (error) {
      return fail(error);
    }
  });

export const updateStatus = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const row = asRecord(input);
    const pin = pinOf(row);
    const id = requiredText(row.id, 20, "รหัสออเดอร์");
    const status = requiredText(row.status, 20, "สถานะ");
    if (!STATUSES.includes(status as (typeof STATUSES)[number])) throw new Error("สถานะไม่ถูกต้อง");
    return { pin, id, status: status as OrderView["status"] };
  })
  .handler(async ({ data }) => {
    try {
      await assertPin(data.pin);
      const sql = await db();
      await sql`update orders set status = ${data.status} where id = ${data.id}`;
      return { ok: true as const };
    } catch (error) {
      return fail(error);
    }
  });

export const saveSettings = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const row = asRecord(input);
    const pin = pinOf(row);
    const webhook = optionalText(row.webhook, 300, "ลิงก์ Google Sheet");
    const promptpay = optionalText(row.promptpay, 200, "ข้อมูลโอนเงิน");
    const shopNote = optionalText(row.shopNote, 200, "ข้อความร้าน");
    if (typeof row.open !== "boolean") throw new Error("สถานะร้านไม่ถูกต้อง");
    if (webhook) {
      let url: URL;
      try {
        url = new URL(webhook);
      } catch {
        throw new Error("ลิงก์ Google Sheet ไม่ถูกต้อง");
      }
      if (url.protocol !== "https:" || url.hostname !== "script.google.com") {
        throw new Error("วางลิงก์เว็บแอปที่ลงท้าย script.google.com");
      }
    }
    return { pin, webhook, promptpay, shopNote, open: row.open };
  })
  .handler(async ({ data }) => {
    try {
      await assertPin(data.pin);
      await setSetting("sheet_webhook", data.webhook);
      await setSetting("promptpay", data.promptpay);
      await setSetting("shop_note", data.shopNote);
      await setSetting("open", data.open ? "1" : "0");
      return { ok: true as const };
    } catch (error) {
      return fail(error);
    }
  });

export const testSheet = createServerFn({ method: "POST" })
  .validator((input: unknown) => ({ pin: pinOf(input) }))
  .handler(async ({ data }) => {
    try {
      await assertPin(data.pin);
      const webhook = (await getSetting("sheet_webhook"))?.trim() ?? "";
      if (!webhook) throw new Error("ยังไม่ได้ใส่ลิงก์ Google Sheet");
      await postSheet(webhook, {
        createdAt: bkkStamp(),
        id: "TEST",
        name: "ทดสอบระบบ",
        phone: "-",
        items: "แถวทดสอบจาก NB Kebab ลบแถวนี้ได้",
        total: 0,
        note: "",
        status: "ทดสอบ",
      });
      return { ok: true as const };
    } catch (error) {
      return fail(error);
    }
  });

export const syncPending = createServerFn({ method: "POST" })
  .validator((input: unknown) => ({ pin: pinOf(input) }))
  .handler(async ({ data }) => {
    try {
      await assertPin(data.pin);
      const sql = await db();
      const rows = await sql<OrderRow>`select id, customer_name, phone, address, note, payment, items_json, total, status, sheet_synced, sheet_error, created_at
        from orders where sheet_synced = false order by created_at asc limit 40`;
      let sent = 0;
      for (const row of rows) {
        const result = await syncOrder(toView(row));
        if (result.synced) sent += 1;
        else if (result.error) break;
        else break;
      }
      return { ok: true as const, sent };
    } catch (error) {
      return fail(error);
    }
  });
