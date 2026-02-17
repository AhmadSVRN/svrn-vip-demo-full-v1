"use client";

import React, { useEffect, useMemo, useState } from "react";

// ---------- Types ----------

type Role = "customer" | "staff";

type Session = { authed: boolean; email: string; name: string; role: Role };

// Customer personalization (demo)
type SheetLine = {
  vendor: string;
  season: string;
  seasonSort: string;
  collectionGroup: string;
  productType: string;
  productTitle: string;
  size: string;
  msrp: number | null;
  vipPrice: number | null;
  // Optional (demo): Past Seasons pricing experiment
  pastSeasonVipPrice?: number | null;
  pastSeasonDiscountPct?: number | null;
  dateReceived: Date | null;
  quantity: number;
  receivedStatus: string;
  ecommStatus: string;
  imageryPolicy: string;
  tryOnLocations: string;
};

type Status = "Available" | "Upcoming" | "Sold";

type Product = {
  id: string;
  vendor: string;
  season: string;
  seasonSort?: string;
  collectionGroup?: string;
  productType: string;
  productTitle: string;
  msrp: number | null;
  vipPrice: number | null;
  pastSeasonVipPrice?: number | null;
  pastSeasonDiscountPct?: number | null;
  dateReceived: Date | null;
  receivedStatus: string;
  ecommStatus: string;
  imageryPolicy: string;
  tryOnLocations: string;
  status: Status;
  sizes: Array<{ size: string; quantity: number; vipPrice: number | null }>;
  totals: { quantity: number };
};

function seasonKey(season: string) {
  return (season || "").trim().toUpperCase();
}

function isPastSeason(p: { season: string }) {
  // Demo rule: FWxx = Past Seasons (e.g. FW25)
  return seasonKey(p.season).startsWith("FW");
}

function computePastSeasonVipPrice(p: Pick<Product, "pastSeasonVipPrice" | "pastSeasonDiscountPct" | "vipPrice" | "msrp">) {
  if (p.pastSeasonVipPrice != null) return p.pastSeasonVipPrice;
  const base = p.vipPrice ?? p.msrp;
  if (base == null) return null;
  if (p.pastSeasonDiscountPct == null) return null;
  const pct = Math.max(0, Math.min(100, p.pastSeasonDiscountPct));
  const out = Math.round(base * (1 - pct / 100));
  return Number.isFinite(out) ? out : null;
}

type PhotoRequest = {
  id: string;
  createdAt: string;
  customerEmail: string;
  customerName: string;
  vendor: string;
  productTitle: string;
  season: string;
  productType: string;
  status: "New" | "In Progress" | "Done";
  staffNotes: string;
};

type TryOnRequest = {
  id: string;
  createdAt: string;
  customerEmail: string;
  customerName: string;
  itemVendor: string;
  itemTitle: string;
  preferredSlot: string;
  location: string;
  notes: string;
  status: "New" | "Confirmed" | "Completed";
  staffNotes: string;
};

type CustomerProfile = {
  email: string;
  name: string;
  memberSince: string;
  lifetimeSpend: number;
  orders: Array<{ orderNo: string; date: string; total: number; highlights: string }>;
};

// ---------- Demo seeds ----------

const DEMO_STAFF = { email: "associate@svrn.com", password: "demo123", name: "SVRN Associate" };

const DEMO_CUSTOMERS: CustomerProfile[] = [
  {
    email: "ahmad+vip1@svrn.com",
    name: "Ahmad (Demo VIP)",
    memberSince: "2019-10",
    lifetimeSpend: 48250,
    orders: [
      { orderNo: "SVRN-10981", date: "2025-10-06", total: 2480, highlights: "Outerwear, footwear" },
      { orderNo: "SVRN-09812", date: "2025-04-19", total: 1310, highlights: "Knit, denim" },
      { orderNo: "SVRN-07118", date: "2024-11-22", total: 3620, highlights: "Leather goods" },
    ],
  },
  {
    email: "vip2@svrn.com",
    name: "Jordan (Demo VIP)",
    memberSince: "2021-03",
    lifetimeSpend: 12780,
    orders: [
      { orderNo: "SVRN-11402", date: "2026-01-12", total: 980, highlights: "Tops" },
      { orderNo: "SVRN-10441", date: "2025-08-02", total: 1720, highlights: "Footwear" },
    ],
  },
  {
    email: "vip3@svrn.com",
    name: "Taylor (Demo VIP)",
    memberSince: "2023-09",
    lifetimeSpend: 6440,
    orders: [{ orderNo: "SVRN-11655", date: "2026-02-02", total: 540, highlights: "Accessories" }],
  },
];

const ARCHIVE_ITEMS = [
  { vendor: "Our Legacy", title: "Camion Boot (Archive)", sizeRange: "41–45", msrp: 690 },
  { vendor: "Acne Studios", title: "Wool Coat (Archive)", sizeRange: "44–52", msrp: 1250 },
  { vendor: "Jil Sander", title: "Derby Shoe (Archive)", sizeRange: "40–44", msrp: 890 },
  { vendor: "Maison Margiela", title: "Tabi Loafer (Archive)", sizeRange: "40–44", msrp: 1120 },
  { vendor: "Lemaire", title: "Belted Trouser (Archive)", sizeRange: "44–52", msrp: 540 },
  { vendor: "Khaite", title: "Cashmere Knit (Archive)", sizeRange: "XS–L", msrp: 980 },
];

// All designers carried by SVRN (from svrn.com)
const ALL_SVRN_DESIGNERS = [
  "Acne Studios",
  "adidas",
  "Ann Demeulemeester",
  "Asics",
  "AUBERO",
  "Auralee",
  "Better With Age",
  "BLACK Comme Des Garçons",
  "Comme des Garcon HOMME PLUS",
  "Comme des Garçons Parfums",
  "Dries Van Noten",
  "Enfants Riches Déprimés",
  "Fear of God",
  "FFFPOSTALSERVICE",
  "Fueguia 1833",
  "Guidi",
  "Homme Plissé Issey Miyake",
  "Hoka",
  "JiyongKim",
  "Jordan",
  "Junya Watanabe",
  "Kvadrat/Raf Simons",
  "LEMAIRE",
  "Magniberg",
  "Maison d'Etto",
  "NAMACHEKO",
  "Nike",
  "On",
  "Our Legacy",
  "Pas Normal Studios",
  "Port Tanger",
  "Rick Owens",
  "Rick Owens DRKSHDW",
  "Rier",
  "Sacai",
  "Salomon",
  "Satoshi Nakamoto",
  "Simone Rocha",
  "Studio Nicholson",
  "SVRN",
  "The Row",
  "UGG",
  "VETEMENTS",
  "Wales Bonner",
  "WHO DECIDES WAR",
  "WILLY CHAVARRIA",
  "Yohji Yamamoto Pour Homme",
];

// ---------- Storage keys ----------

const LS_ACCOUNTS = "svrn_demo_accounts_v1";
const LS_SESSION = "svrn_demo_session_v1";
const LS_PHOTO = "svrn_demo_photo_requests_v1";
const LS_TRYON = "svrn_demo_tryon_requests_v1";
const LS_NOTES = "svrn_demo_customer_notes_v1";
const LS_PREFS = "svrn_demo_customer_prefs_v1";


// ---------- Helpers ----------

function uid() {
  return Math.random().toString(16).slice(2) + Date.now().toString(16);
}



function money(n: number | null) {
  if (n === null || Number.isNaN(n)) return "—";
  return n.toLocaleString(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 0 });
}

function parseMoney(raw: string) {
  const cleaned = (raw || "").replace(/[^0-9.]/g, "").trim();
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function parseDate(raw: string) {
  const s = (raw || "").trim();
  if (!s) return null;
  const d = new Date(s);
  if (!Number.isNaN(d.getTime())) return d;
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  const mm = Number(m[1]);
  const dd = Number(m[2]);
  const yy = Number(m[3]);
  const d2 = new Date(yy, mm - 1, dd);
  return Number.isNaN(d2.getTime()) ? null : d2;
}


function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function isFutureDate(d: Date) {
  return startOfDay(d).getTime() > startOfDay(new Date()).getTime();
}
function formatShortDate(d: Date | null) {
  if (!d) return "";
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

// Demo logic: checks if a product has "any" of the user's size in its sizes[] list.
// Later we'll make this smarter, but for demo this is perfect.
function isAvailableInUserSize(p: Product, prefs: CustomerPrefs | null) {
  if (!prefs?.sizes) return true; // if no prefs, don't block the message
  const userSizes = [
    ...(prefs.sizes.tops || []),
    ...(prefs.sizes.bottoms || []),
    ...(prefs.sizes.shoes || [])
  ];
  if (!userSizes.length) return true;

  return p.sizes.some((s) => userSizes.includes(String(s.size)));
}

function vipAvailabilityLine(p: Product, prefs: CustomerPrefs | null) {
  const inSize = isAvailableInUserSize(p, prefs);

  if (p.status === "Available") {
    return inSize ? "Available in your size" : "Available — sizes limited";
  }

  if (p.status === "Upcoming" && p.dateReceived) {
    return inSize ? `Expected ${formatShortDate(p.dateReceived)} (in your size)` : `Expected ${formatShortDate(p.dateReceived)}`;
  }

  if (p.status === "Sold") return "Sold out";

  return inSize ? "Expected soon (in your size)" : "Expected soon";
}

function safeGet<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeSet(key: string, val: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // ignore
  }
}
type CustomerPrefs = {
  favoriteVendors: string[];
  sizes: {
    tops?: string[];
    bottoms?: string[];
    shoes?: string[];
  };
  style?: string;
  fit?: Array<"Relaxed" | "Tailored" | "Oversized">;
  interests?: Array<"Minimal" | "Streetwear" | "Smart Casual">;
  occasions?: Array<"Night Out" | "Travel" | "Work">;
  completedAt?: string;
};

function getPrefs(email: string): CustomerPrefs | null {
  const all = safeGet<Record<string, CustomerPrefs>>(LS_PREFS, {});
  return all[email] || null;
}

function savePrefs(email: string, prefs: CustomerPrefs) {
  const all = safeGet<Record<string, CustomerPrefs>>(LS_PREFS, {});
  all[email] = prefs;
  safeSet(LS_PREFS, all);
}

// minimal CSV parser (handles quoted fields)
function parseCsv(csv: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  const pushField = () => {
    row.push(field);
    field = "";
  };
  const pushRow = () => {
    if (row.length === 1 && row[0] === "") {
      row = [];
      return;
    }
    rows.push(row);
    row = [];
  };

  for (let i = 0; i < csv.length; i++) {
    const ch = csv[i];
    const next = csv[i + 1];

    if (ch === '"') {
      if (inQuotes && next === '"') {
        field += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (ch === "," && !inQuotes) {
      pushField();
      continue;
    }

    if ((ch === "\n" || ch === "\r") && !inQuotes) {
      if (ch === "\r" && next === "\n") i++;
      pushField();
      pushRow();
      continue;
    }

    field += ch;
  }

  pushField();
  pushRow();
  return rows;
}

// Infer product type from style name
function inferProductType(styleName: string): string {
  const lower = styleName.toLowerCase();

  if (lower.includes("boot")) return "Boots";
  if (lower.includes("sneaker") || lower.includes("sneak")) return "Sneakers";
  if (lower.includes("shoe") || lower.includes("loafer") || lower.includes("derby")) return "Shoes";
  if (lower.includes("jacket") || lower.includes("coat") || lower.includes("blazer")) return "Outerwear";
  if (lower.includes("shirt") || lower.includes("tee") || lower.includes("top")) return "Tops";
  if (lower.includes("pant") || lower.includes("trouser") || lower.includes("jean") || lower.includes("denim")) return "Pants";
  if (lower.includes("short")) return "Shorts";
  if (lower.includes("sweater") || lower.includes("knit") || lower.includes("cardigan")) return "Knitwear";
  if (lower.includes("belt") || lower.includes("glove") || lower.includes("hat") || lower.includes("cap") || lower.includes("scarf")) return "Accessories";
  if (lower.includes("bag") || lower.includes("backpack") || lower.includes("tote")) return "Bags";

  return ""; // Default to empty if can't infer
}

function linesFromRows(rows: string[][]): SheetLine[] {
  if (!rows.length) return [];

  // New sheet structure (assuming first row is header):
  // A: Date Received, B: Brand, C: Style and Color, D: SKU, E: Size, F-G: ignore, H: Chicago Qty, I: SF Qty
  const SEASON_CUTOFF = new Date("2026-01-26");

  const out: SheetLine[] = [];
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];

    // Column indices (0-based)
    const dateStr = (row[0] || "").trim();
    const vendor = (row[1] || "").trim();
    const productTitle = (row[2] || "").trim();
    const size = (row[4] || "").trim() || "One Size";
    const chicagoQty = Number((row[7] || "").toString().trim() || 0) || 0;
    const sfQty = Number((row[8] || "").toString().trim() || 0) || 0;

    if (!vendor && !productTitle) continue;

    // Parse date and determine season
    const dateReceived = parseDate(dateStr);
    const isNewSeason = dateReceived && dateReceived > SEASON_CUTOFF;
    const season = isNewSeason ? "SS26" : "FW25";

    // Infer product type from style name
    const productType = inferProductType(productTitle);

    // Generate placeholder pricing (range $200-$800)
    const basePrice = Math.round(200 + Math.random() * 600);
    const msrp = basePrice;
    const vipPrice = Math.round(basePrice * 0.85); // 15% off

    // Determine try-on locations based on inventory
    const locations: string[] = [];
    if (chicagoQty > 0) locations.push("Chicago");
    if (sfQty > 0) locations.push("San Francisco");
    const tryOnLocations = locations.join(";");

    // Total quantity
    const totalQty = chicagoQty + sfQty;

    out.push({
      vendor,
      season,
      seasonSort: season,
      collectionGroup: isNewSeason ? "New" : "Past",
      productType,
      productTitle,
      size,
      msrp,
      vipPrice,
      pastSeasonVipPrice: null,
      pastSeasonDiscountPct: null,
      dateReceived,
      quantity: totalQty,
      receivedStatus: totalQty > 0 ? "Received" : "Not Received",
      ecommStatus: isNewSeason ? "Not Shot" : "Shot",
      imageryPolicy: isNewSeason ? "Pre-Receipt" : "Post-Receipt",
      tryOnLocations,
    });
  }
  return out;
}

function statusFor(line: SheetLine): Status {
  const received = (line.receivedStatus || "").toLowerCase().includes("received");
  if (received && line.quantity > 0) return "Available";
  if (received && line.quantity <= 0) return "Sold";
  if (!received && line.dateReceived && isFutureDate(line.dateReceived)) return "Upcoming";
  return "Upcoming";
}

function groupProducts(lines: SheetLine[]): Product[] {
  const map = new Map<string, Product>();

  const rank = (s: Status) => (s === "Available" ? 3 : s === "Upcoming" ? 2 : 1);

  for (const ln of lines) {
    const key = [ln.vendor, ln.season, ln.productType, ln.productTitle].map((s) => (s || "").trim().toLowerCase()).join("||");
    const st = statusFor(ln);

    if (!map.has(key)) {
      map.set(key, {
        id: uid(),
        vendor: ln.vendor,
        season: ln.season,
        seasonSort: ln.seasonSort,
        collectionGroup: ln.collectionGroup,
        productType: ln.productType,
        productTitle: ln.productTitle,
        msrp: ln.msrp,
        vipPrice: ln.vipPrice,
        pastSeasonVipPrice: ln.pastSeasonVipPrice ?? null,
        pastSeasonDiscountPct: ln.pastSeasonDiscountPct ?? null,
        dateReceived: ln.dateReceived,
        receivedStatus: ln.receivedStatus,
        ecommStatus: ln.ecommStatus,
        imageryPolicy: ln.imageryPolicy,
        tryOnLocations: ln.tryOnLocations,
        status: st,
        sizes: [],
        totals: { quantity: 0 },
      });
    }

    const p = map.get(key)!;
    if (rank(st) > rank(p.status)) p.status = st;
    if (p.msrp === null && ln.msrp !== null) p.msrp = ln.msrp;
    if (p.vipPrice == null && ln.vipPrice != null) p.vipPrice = ln.vipPrice;
    if (p.pastSeasonVipPrice == null && ln.pastSeasonVipPrice != null) p.pastSeasonVipPrice = ln.pastSeasonVipPrice;
    if (p.pastSeasonDiscountPct == null && ln.pastSeasonDiscountPct != null) p.pastSeasonDiscountPct = ln.pastSeasonDiscountPct;
    if (!p.seasonSort && ln.seasonSort) p.seasonSort = ln.seasonSort;
    if (!p.collectionGroup && ln.collectionGroup) p.collectionGroup = ln.collectionGroup;
    if (!p.receivedStatus && ln.receivedStatus) p.receivedStatus = ln.receivedStatus;
    if (!p.ecommStatus && ln.ecommStatus) p.ecommStatus = ln.ecommStatus;
    if (!p.imageryPolicy && ln.imageryPolicy) p.imageryPolicy = ln.imageryPolicy;
    if (!p.tryOnLocations && ln.tryOnLocations) p.tryOnLocations = ln.tryOnLocations;
    if (!p.dateReceived && ln.dateReceived) p.dateReceived = ln.dateReceived;

    const sizeKey = ln.size || "One Size";
    const existing = p.sizes.find((s) => s.size === sizeKey);
    if (!existing) p.sizes.push({ size: sizeKey, quantity: Math.max(0, ln.quantity), vipPrice: ln.vipPrice });
    else {
      existing.quantity += Math.max(0, ln.quantity);
      if (existing.vipPrice == null && ln.vipPrice != null) existing.vipPrice = ln.vipPrice;
    }
  }

  for (const p of map.values()) {
    p.sizes.sort((a, b) => a.size.localeCompare(b.size, undefined, { numeric: true }));
    p.totals.quantity = p.sizes.reduce((s, x) => s + x.quantity, 0);
  }

  return Array.from(map.values()).sort((a, b) => a.vendor.localeCompare(b.vendor) || a.productTitle.localeCompare(b.productTitle));
}

function statusText(p: Product) {
  if (p.status === "Available") return "Available";
  if (p.status === "Upcoming") return p.dateReceived ? `Expected ${p.dateReceived.toLocaleDateString()}` : "Expected";
  return "Sold";
}

function statusStyle(p: Product): React.CSSProperties {
  if (p.status === "Available") return { background: "#16a34a", color: "white" };
  if (p.status === "Upcoming") return { background: "#2563eb", color: "white" };
  return { background: "#e5e7eb", color: "#111827" };
}

// ---------- UI primitives ----------

function Chip({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        padding: "6px 10px",
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 700,
        background: "var(--chip)",
        border: "1px solid var(--border)",
        ...style,
      }}
    >
      {children}
    </span>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ border: "1px solid var(--border)", borderRadius: 18, padding: 14, background: "white", boxShadow: "0 10px 36px rgba(0,0,0,0.06)" }}>
      {children}
    </div>
  );
}

function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.35)", display: "grid", placeItems: "center", padding: 18, zIndex: 50 }}
      onMouseDown={onClose}
    >
      <div
        style={{ width: "min(760px, 100%)", maxHeight: "85vh", overflow: "auto", background: "white", borderRadius: 18, border: "1px solid var(--border)", boxShadow: "0 18px 60px rgba(0,0,0,0.12)" }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 16px" }}>
          <div style={{ fontWeight: 900, fontSize: 14 }}>{title}</div>
          <button onClick={onClose} style={{ border: "1px solid var(--border)", background: "white", borderRadius: 999, padding: "6px 10px", fontWeight: 900, cursor: "pointer" }}>
            ✕
          </button>
        </div>
        <div style={{ padding: 16, paddingTop: 0 }}>{children}</div>
      </div>
    </div>
  );
}

function SlideDrawer({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.35)",
        zIndex: 50,
        animation: "fadeIn 0.2s ease-out",
      }}
      onMouseDown={onClose}
    >
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          bottom: 0,
          width: "min(340px, 85vw)",
          background: "white",
          boxShadow: "4px 0 20px rgba(0,0,0,0.15)",
          display: "flex",
          flexDirection: "column",
          animation: "slideInLeft 0.25s ease-out",
        }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 18px", borderBottom: "1px solid var(--border)" }}>
          <div style={{ fontWeight: 900, fontSize: 16, letterSpacing: 1 }}>{title}</div>
          <button onClick={onClose} style={{ border: "1px solid var(--border)", background: "white", borderRadius: 999, padding: "6px 10px", fontWeight: 900, cursor: "pointer", fontSize: 14 }}>
            ✕
          </button>
        </div>
        <div style={{ padding: 18, overflow: "auto", flex: 1 }}>{children}</div>
      </div>
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  marginTop: 6,
  width: "100%",
  padding: "10px 12px",
  borderRadius: 14,
  border: "1px solid var(--border)",
  outline: "none",
  background: "white",
  fontSize: 13,
};

const primaryBtn: React.CSSProperties = {
  width: "100%",
  border: "none",
  background: "#0a0a0a",
  color: "white",
  borderRadius: 14,
  padding: "12px 14px",
  fontWeight: 900,
  cursor: "pointer",
};
const secondaryBtn = {
  padding: "12px 16px",
  borderRadius: 14,
  border: "1px solid #d1d5db",
  background: "transparent",
  color: "#111827",
  fontWeight: 900,
  cursor: "pointer",
};

function Segmented({ value, onChange }: { value: "available" | "upcoming" | "all"; onChange: (v: "available" | "upcoming" | "all") => void }) {
  const items: Array<{ v: typeof value; label: string }> = [
    { v: "available", label: "Available" },
    { v: "upcoming", label: "Upcoming" },
    { v: "all", label: "All" },
  ];
  return (
    <div style={{ display: "inline-flex", border: "1px solid var(--border)", borderRadius: 16, overflow: "hidden" }}>
      {items.map((it, idx) => {
        const active = it.v === value;
        return (
          <button
            key={it.v}
            onClick={() => onChange(it.v)}
            style={{
              padding: "10px 12px",
              fontSize: 12,
              fontWeight: 900,
              cursor: "pointer",
              border: "none",
              borderLeft: idx === 0 ? "none" : "1px solid var(--border)",
              background: active ? "#0a0a0a" : "white",
              color: active ? "white" : "#0a0a0a",
              minWidth: 104,
            }}
          >
            {it.label}
          </button>
        );
      })}
    </div>
  );
}

// ---------- Main ----------

type View = 
  | "home" 
  | "new" 
  | "archive" 
  | "requests" 
  | "profile" 
  | "staff"
  | "onboarding"
  | "thanks";

type Account = { email: string; password: string; name: string; role: Role };

type SheetState = { loading: boolean; error: string; updated: string };

export default function Page() {
  const [booted, setBooted] = useState(false);

  // auth
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [rolePick, setRolePick] = useState<Role>("customer");
  const [authError, setAuthError] = useState("");
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [session, setSession] = useState<Session>({ authed: false, email: "", name: "", role: "customer" });
  const [prefsByEmail, setPrefsByEmail] = useState<Record<string, CustomerPrefs>>({});

  // shell
  const [menuOpen, setMenuOpen] = useState(false);
  const [view, setView] = useState<View>("home");

  // sheet products
  const [sheetState, setSheetState] = useState<SheetState>({ loading: false, error: "", updated: "" });
  const [products, setProducts] = useState<Product[]>([]);

  // filters
  const [vendorFilter, setVendorFilter] = useState("All Vendors");
  const [statusFilter, setStatusFilter] = useState<"available" | "upcoming" | "all">("all");

  // product modal
  const [selected, setSelected] = useState<Product | null>(null);
  const [photoToast, setPhotoToast] = useState(false);
  const [photoSources, setPhotoSources] = useState<string[]>([]);

  // requests
  const [photoRequests, setPhotoRequests] = useState<PhotoRequest[]>([]);
  const [tryOnRequests, setTryOnRequests] = useState<TryOnRequest[]>([]);

  // try-on modal
  const [tryOpen, setTryOpen] = useState(false);
  const [tryChoice, setTryChoice] = useState<Product | null>(null);
  const [slot, setSlot] = useState("Tomorrow — 2:00 PM");
  const [location, setLocation] = useState("SVRN Chicago");
  const [notes, setNotes] = useState("");
  const [tryToast, setTryToast] = useState(false);

  const allowedTryOnLocations = useMemo(() => {
    const raw = (tryChoice?.tryOnLocations || "").toLowerCase();
    const hasChicago = raw.includes("chicago");
    const hasSF = raw.includes("san francisco") || raw.includes("sf");
    const out: string[] = [];
    if (hasChicago) out.push("SVRN Chicago");
    if (hasSF) out.push("SVRN San Francisco");
    return out;
  }, [tryChoice]);

  useEffect(() => {
    if (!tryOpen) return;
    if (allowedTryOnLocations.length && !allowedTryOnLocations.includes(location)) {
      setLocation(allowedTryOnLocations[0]);
    }
  }, [tryOpen, allowedTryOnLocations, location]);

  // staff
  const [staffTab, setStaffTab] = useState<"photo" | "tryon" | "clients">("photo");
  const [customerNotes, setCustomerNotes] = useState<Record<string, string>>({});
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerProfile | null>(null);

  // your updated sheet (live) - reading first 8 tabs
  const sheetId = "1Bx8o84x0yMbW_1CSXSEztcvoHjSlveXvsVJhoi8LAgo";
  const gids = [
    "1830502710",
    "2121703190",
    "512816267",
    "544403690",
    "1047313862",
    "372857630",
    "1468777849",
    "1191332453",
  ];

  // boot
  useEffect(() => {
    const storedAccounts = safeGet<Account[]>(LS_ACCOUNTS, []);
    const seeded = [...storedAccounts];

    if (!seeded.some((a) => a.email.toLowerCase() === DEMO_STAFF.email.toLowerCase())) {
      seeded.push({ email: DEMO_STAFF.email, password: DEMO_STAFF.password, name: DEMO_STAFF.name, role: "staff" });
    }
    for (const c of DEMO_CUSTOMERS) {
      if (!seeded.some((a) => a.email.toLowerCase() === c.email.toLowerCase())) {
        seeded.push({ email: c.email, password: "demo123", name: c.name, role: "customer" });
      }
    }

    setAccounts(seeded);
    safeSet(LS_ACCOUNTS, seeded);

    setSession(safeGet<Session>(LS_SESSION, { authed: false, email: "", name: "", role: "customer" }));

    setPhotoRequests(safeGet<PhotoRequest[]>(LS_PHOTO, []));
    setTryOnRequests(safeGet<TryOnRequest[]>(LS_TRYON, []));
    setCustomerNotes(safeGet<Record<string, string>>(LS_NOTES, {}));
    setPrefsByEmail(safeGet<Record<string, CustomerPrefs>>(LS_PREFS, {}));

    setBooted(true);
  }, []);

  useEffect(() => {
    if (!booted) return;
    safeSet(LS_PHOTO, photoRequests);
  }, [photoRequests, booted]);

  useEffect(() => {
    if (!booted) return;
    safeSet(LS_TRYON, tryOnRequests);
  }, [tryOnRequests, booted]);

  useEffect(() => {
    if (!booted) return;
    safeSet(LS_NOTES, customerNotes);
  }, [customerNotes, booted]);

  async function loadSheet() {
    setSheetState({ loading: true, error: "", updated: "" });
    try {
      // Fetch data from all 8 tabs
      const allLines: SheetLine[] = [];

      for (const gid of gids) {
        const sheetUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv&gid=${gid}`;
        const res = await fetch(sheetUrl, { cache: "no-store" });
        if (!res.ok) throw new Error(`Sheet fetch failed for tab ${gid} (${res.status})`);
        const csv = await res.text();
        const rows = parseCsv(csv);
        const lines = linesFromRows(rows);
        allLines.push(...lines);
      }

      const grouped = groupProducts(allLines);
      setProducts(grouped);
      setSheetState({ loading: false, error: "", updated: new Date().toLocaleString() });

      if (vendorFilter === "All Vendors") {
        const uniq = Array.from(new Set(grouped.map((p) => p.vendor).filter(Boolean)));
        if (uniq.length === 1) setVendorFilter(uniq[0]);
      }
    } catch (e) {
      // fallback demo CSV (new structure: Date, Brand, Style/Color, SKU, Size, -, -, Chicago Qty, SF Qty)
      const demoCsv =
        "Date Received,Brand,Style and Color,SKU,Size,Col F,Col G,Chicago,SF\n" +
        "2026-02-15,Our Legacy,Camion Boot Black,SKU001,42,,,2,3\n" +
        "2026-02-15,Our Legacy,Camion Boot Black,SKU001,43,,,1,2\n" +
        "2026-02-15,Our Legacy,Camion Boot Black,SKU001,44,,,0,1\n" +
        "2025-11-10,Our Legacy,2 CM Belt Black Leather,SKU002,80cm,,,2,0\n" +
        "2025-11-10,Our Legacy,2 CM Belt Black Leather,SKU002,90cm,,,1,0\n" +
        "2026-02-20,Our Legacy,His Gloves Black Leather,SKU003,M,,,0,6\n";

      const rows = parseCsv(demoCsv);
      const lines = linesFromRows(rows);
      const grouped = groupProducts(lines);
      setProducts(grouped);
      setSheetState({ loading: false, error: e instanceof Error ? e.message : "Could not load sheet", updated: "Using demo fallback" });
    }
  }

  useEffect(() => {
    if (!booted) return;
    if (!session.authed) return;
    if (!products.length) void loadSheet();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [booted, session.authed]);

  function signOut() {
    const prevEmail = session.email;
    const s: Session = { authed: false, email: "", name: "", role: "customer" };
    setSession(s);
    safeSet(LS_SESSION, s);
    const allPrefs = safeGet<Record<string, CustomerPrefs>>(LS_PREFS, {});
    setPrefsByEmail(allPrefs);
    setView(allPrefs[prevEmail] ? "home" : "onboarding");
    setMenuOpen(false);
  }

  function doLogin() {
    setAuthError("");
    const e = email.trim().toLowerCase();
    const found = accounts.find((a) => a.email.toLowerCase() === e && a.password === password);
    if (!found) return setAuthError("Incorrect email or password.");
    const s: Session = { authed: true, email: found.email, name: found.name, role: found.role };
    setSession(s);
    safeSet(LS_SESSION, s);

    if (found.role === "staff") {
      setView("staff");
      return;
    }

    const allPrefs = safeGet<Record<string, CustomerPrefs>>(LS_PREFS, {});
    setPrefsByEmail(allPrefs);
    setView(allPrefs[found.email] ? "home" : "onboarding");
  }

  function doSignup() {
    setAuthError("");
    const e = email.trim().toLowerCase();
    if (!e.includes("@")) return setAuthError("Enter a valid email.");
    if (password.length < 4) return setAuthError("Password must be 4+ characters (demo).");
    if (accounts.some((a) => a.email.toLowerCase() === e)) return setAuthError("Email exists. Switch to Log In.");

    const acct: Account = { email: e, password, name: name.trim() || e.split("@")[0], role: rolePick };
    const next = [...accounts, acct];
    setAccounts(next);
    safeSet(LS_ACCOUNTS, next);

    const s: Session = { authed: true, email: acct.email, name: acct.name, role: acct.role };
    setSession(s);
    safeSet(LS_SESSION, s);
    if (acct.role === "staff") {
      setView("staff");
    } else {
      setView("onboarding");
    }
  }
  function loginAsDemoVip() {
  setAuthError("");

  const demo = DEMO_CUSTOMERS[0];
  const demoEmail = demo.email.trim().toLowerCase();
  const demoPass = "demo123";

  // 1) Ensure the demo account exists in local accounts
  const exists = accounts.some((a) => a.email.toLowerCase() === demoEmail);
  if (!exists) {
    const acct: Account = {
      email: demoEmail,
      password: demoPass,
      name: demo.name,
      role: "customer",
    };
    const next = [...accounts, acct];
    setAccounts(next);
    safeSet(LS_ACCOUNTS, next);
  }

  // 2) Set session
  const s: Session = { authed: true, email: demoEmail, name: demo.name, role: "customer" };
  setSession(s);
  safeSet(LS_SESSION, s);

  // 3) Route into customer experience
  setView("home");
}

function loginAsDemoStaff() {
  setAuthError("");

  const demoEmail = DEMO_STAFF.email.trim().toLowerCase();
  const demoPass = DEMO_STAFF.password;

  // 1) Ensure the staff account exists
  const exists = accounts.some((a) => a.email.toLowerCase() === demoEmail);
  if (!exists) {
    const acct: Account = {
      email: demoEmail,
      password: demoPass,
      name: DEMO_STAFF.name,
      role: "staff",
    };
    const next = [...accounts, acct];
    setAccounts(next);
    safeSet(LS_ACCOUNTS, next);
  }

  // Set session and route into staff dashboard
  const s: Session = { authed: true, email: demoEmail, name: DEMO_STAFF.name, role: "staff" };
  setSession(s);
  safeSet(LS_SESSION, s);
  setView("staff");
}
  function requestPhotos(p: Product) {
    const req: PhotoRequest = {
      id: uid(),
      createdAt: new Date().toISOString(),
      customerEmail: session.email,
      customerName: session.name,
      vendor: p.vendor,
      productTitle: p.productTitle,
      season: p.season,
      productType: p.productType,
      status: "New",
      staffNotes: "",
    };
    setPhotoRequests([req, ...photoRequests]);
    setPhotoToast(true);
    setTimeout(() => setPhotoToast(false), 2200);
  }

  function requestTryOn() {
    if (!tryChoice) return;
    const req: TryOnRequest = {
      id: uid(),
      createdAt: new Date().toISOString(),
      customerEmail: session.email,
      customerName: session.name,
      itemVendor: tryChoice.vendor,
      itemTitle: tryChoice.productTitle,
      preferredSlot: slot,
      location,
      notes,
      status: "New",
      staffNotes: "",
    };
    setTryOnRequests([req, ...tryOnRequests]);
    setTryToast(true);
    setTimeout(() => {
      setTryToast(false);
      setTryOpen(false);
      setTryChoice(null);
      setNotes("");
    }, 2200);
  }

  const vendors = useMemo(() => {
    const vs = products.map((p) => p.vendor).filter(Boolean);
    return ["All Vendors", ...Array.from(new Set(vs)).sort((a, b) => a.localeCompare(b))];
  }, [products]);

  // Vendors with New Arrivals (SS26) products only
  const newArrivalsVendors = useMemo(() => {
    const vs = products.filter((p) => p.season === "SS26").map((p) => p.vendor).filter(Boolean);
    return ["All Vendors", ...Array.from(new Set(vs)).sort((a, b) => a.localeCompare(b))];
  }, [products]);

  // Vendors with Past Seasons (FW25) products only
  const pastSeasonsVendors = useMemo(() => {
    const vs = products.filter((p) => p.season === "FW25").map((p) => p.vendor).filter(Boolean);
    return ["All Vendors", ...Array.from(new Set(vs)).sort((a, b) => a.localeCompare(b))];
  }, [products]);

  const filtered = useMemo(() => {
    let list = [...products];
    if (vendorFilter !== "All Vendors") list = list.filter((p) => p.vendor === vendorFilter);
    if (statusFilter === "available") list = list.filter((p) => p.status === "Available");
    if (statusFilter === "upcoming") list = list.filter((p) => p.status !== "Available");
    return list;
  }, [products, vendorFilter, statusFilter]);

  const prioritizedClients = useMemo(() => {
    const base = [...DEMO_CUSTOMERS];
    base.sort((a, b) => (b.lifetimeSpend - a.lifetimeSpend) || a.memberSince.localeCompare(b.memberSince));
    return base;
  }, []);

  if (!booted) {
    return (
      <div style={{ minHeight: "100vh", display: "grid", placeItems: "center" }}>
        <div style={{ fontWeight: 900 }}>SVRN+ loading…</div>
      </div>
    );
  }
    const prefs = session?.email ? getPrefs(session.email) : null;
  if (!session.authed) {
    return (
      <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 18 }}>
        <div style={{ width: "min(520px, 100%)" }}>
          <div style={{ textAlign: "center", marginBottom: 18 }}>
            <div style={{ fontSize: 13, fontWeight: 900, letterSpacing: 2 }}>SVRN+</div>
            <div style={{ marginTop: 10, fontSize: 22, fontWeight: 900 }}>Private Client Access</div>
            <div style={{ marginTop: 6, fontSize: 12, color: "var(--muted)" }}>Demo build — email/password + staff login</div>
          </div>

          <Card>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <div style={{ fontWeight: 900 }}>{authMode === "login" ? "Log In" : "Create Account"}</div>
              <div style={{ display: "flex", gap: 8 }}>
                <button onClick={() => setAuthMode("login")} style={pill(authMode === "login")}>
                  Log In
                </button>
                <button onClick={() => setAuthMode("signup")} style={pill(authMode === "signup")}>
                  Sign Up
                </button>
              </div>
            </div>

            {authError ? (
              <div style={{ marginTop: 12, border: "1px solid #fecaca", background: "#fef2f2", color: "#991b1b", padding: 10, borderRadius: 12, fontSize: 12 }}>
                {authError}
              </div>
            ) : null}

            <div style={{ marginTop: 12, display: "grid", gap: 10 }}>
              {authMode === "signup" ? (
                <>
                  <label style={labelStyle}>
                    Name
                    <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" style={inputStyle} />
                  </label>
                  <label style={labelStyle}>
                    Role (demo)
                    <select value={rolePick} onChange={(e) => setRolePick(e.target.value as Role)} style={inputStyle}>
                      <option value="customer">Customer</option>
                      <option value="staff">Staff</option>
                    </select>
                  </label>
                </>
              ) : null}

              <label style={labelStyle}>
                Email
                <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@domain.com" style={inputStyle} />
              </label>
              <label style={labelStyle}>
                Password
                <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••" style={inputStyle} />
              </label>

              <button onClick={authMode === "login" ? doLogin : doSignup} style={primaryBtn}>
                {authMode === "login" ? "Enter SVRN+" : "Create & Enter"}
              </button>
{authMode === "login" && (
  <div style={{ display: "grid", gap: 10, marginTop: 10 }}>
    <button
      type="button"
      onClick={loginAsDemoVip}
      style={{
        ...primaryBtn,
        background: "#111827",
        color: "white",
      }}
    >
      Enter as VIP Client (Demo)
    </button>

    <button
      type="button"
      onClick={loginAsDemoStaff}
      style={{
        ...primaryBtn,
        background: "white",
        color: "#111827",
        border: "1px solid #e5e7eb",
      }}
    >
      Enter as Sales Associate (Demo)
    </button>
  </div>
)}

              <div style={{ marginTop: 10, fontSize: 12, color: "var(--muted)", lineHeight: 1.45 }}>
                <div style={{ fontWeight: 900, color: "#111827" }}>Demo accounts</div>
                <div style={{ marginTop: 6 }}>
                  Customer: <span style={{ fontWeight: 900 }}>{DEMO_CUSTOMERS[0].email}</span> / <span style={{ fontWeight: 900 }}>demo123</span>
                </div>
                <div>
                  Staff: <span style={{ fontWeight: 900 }}>{DEMO_STAFF.email}</span> / <span style={{ fontWeight: 900 }}>{DEMO_STAFF.password}</span>
                </div>
              </div>
            </div>
          </Card>

          <div style={{ marginTop: 14, textAlign: "center", fontSize: 12, color: "var(--muted)" }}>Accounts persist locally for this demo.</div>
        </div>

        <GlobalStyles />
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100vh" }}>
      {/* top bar */}
      <div style={{ position: "sticky", top: 0, zIndex: 10, background: "white", borderBottom: "1px solid var(--border)" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 14px" }}>
          <button onClick={() => setMenuOpen(true)} style={{ border: "1px solid var(--border)", background: "white", borderRadius: 12, padding: "8px 10px", cursor: "pointer", fontWeight: 900 }}>
            ☰
          </button>
          <div style={{ fontWeight: 900, letterSpacing: 2 }}>SVRN+</div>
          <Chip style={{ background: "#f4f4f5" }}>{session.role === "staff" ? "Staff" : "VIP"}</Chip>
        </div>
      </div>

      {/* menu */}
      <SlideDrawer open={menuOpen} onClose={() => setMenuOpen(false)} title="Menu">
        <div style={{ display: "grid", gap: 10 }}>
          {session.role === "customer" ? (
            <>
              <MenuButton label="Showroom" onClick={() => (setView("home"), setMenuOpen(false))} />
              <MenuButton label="New Arrivals" onClick={() => (setView("new"), setMenuOpen(false))} />
              <MenuButton label="Past Seasons" onClick={() => (setView("archive"), setMenuOpen(false))} />
              <MenuButton label="My Requests" onClick={() => (setView("requests"), setMenuOpen(false))} />
              <MenuButton label="Concierge" onClick={() => (setView("home"), setMenuOpen(false))} hint="Demo placeholder" />
              <MenuButton label="Profile" onClick={() => (setView("profile"), setMenuOpen(false))} />
            </>
          ) : (
            <>
              <MenuButton label="Staff Dashboard" onClick={() => (setView("staff"), setMenuOpen(false))} />
              <MenuButton label="Client Profiles" onClick={() => (setView("staff"), setStaffTab("clients"), setMenuOpen(false))} />
            </>
          )}
          <div style={{ height: 10 }} />
          <MenuButton label="Log Out" onClick={signOut} danger />
        </div>
      </SlideDrawer>

      {/* views */}
      <div style={{ padding: 14 }}>
        {session.role === "staff" ? (
          <StaffDashboard
            tab={staffTab}
            setTab={setStaffTab}
            photoRequests={photoRequests}
            setPhotoRequests={setPhotoRequests}
            tryOnRequests={tryOnRequests}
            setTryOnRequests={setTryOnRequests}
            clients={prioritizedClients}
            selectedCustomer={selectedCustomer}
            setSelectedCustomer={setSelectedCustomer}
            notes={customerNotes}
            setNotes={setCustomerNotes}
          />
        ) : view === "onboarding" ? (
            <OnboardingWizard
              email={session.email}
              name={session.name}
              initial={session?.email ? getPrefs(session.email) : null}
              onDone={(prefs) => {
                savePrefs(session.email, prefs);
                setView("thanks");
              }}
            />
          ) : view === "thanks" ? (
            <ThankYouScreen onContinue={() => setView("home")} />
          ) : view === "home" ? (
          <CustomerHome name={session.name} onGoNew={() => setView("new")} onGoArchive={() => setView("archive")} onGoRequests={() => setView("requests")} />
        ) : view === "new" ? (
          <NewArrivals
            title="New Arrivals"
            products={filtered.filter((p) => p.season === "SS26")}
            prefs={prefs}
            sheetState={sheetState}
            onReload={loadSheet}
            vendors={newArrivalsVendors}
            vendorFilter={vendorFilter}
            setVendorFilter={setVendorFilter}
            statusFilter={statusFilter}
            setStatusFilter={setStatusFilter}
            onSelect={(p) => {
              setSelected(p);
              setPhotoSources([]);
             }}

          />
        ) : view === "archive" ? (
          <NewArrivals
            title="Past Seasons"
            products={filtered.filter((p) => p.season === "FW25")}
            prefs={prefs}
            sheetState={sheetState}
            onReload={loadSheet}
            vendors={pastSeasonsVendors}
            vendorFilter={vendorFilter}
            setVendorFilter={setVendorFilter}
            statusFilter={statusFilter}
            setStatusFilter={setStatusFilter}
            onSelect={(p) => {
              setSelected(p);
              setPhotoSources([]);
            }}
          />
        ) : view === "requests" ? (
          <MyRequests photo={photoRequests.filter((r) => r.customerEmail === session.email)} tryOn={tryOnRequests.filter((r) => r.customerEmail === session.email)} />
        ) : (
          <ProfileView session={session} customers={DEMO_CUSTOMERS} />
        )}
      </div>

      {/* product modal */}
      <Modal open={!!selected} onClose={() => setSelected(null)} title={selected ? `${selected.vendor} — ${selected.productTitle}` : "Item"}>
        {selected ? (
          <div style={{ display: "grid", gap: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "flex-start" }}>
              <div style={{ display: "grid", gap: 6 }}>
                <div style={{ fontSize: 12, color: "var(--muted)", fontWeight: 900 }}>{selected.season}{selected.productType ? ` • ${selected.productType}` : ""}</div>
                <div style={{ fontSize: 18, fontWeight: 900 }}>{selected.productTitle}</div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <Chip>MSRP {money(selected.msrp)}</Chip>
                  {/* Only show VIP pricing for past season items */}
                  {isPastSeason(selected) && selected.vipPrice != null ? <Chip>VIP {money(selected.vipPrice)}</Chip> : null}
                  {isPastSeason(selected) && computePastSeasonVipPrice(selected) != null ? <Chip>Past-Season VIP {money(computePastSeasonVipPrice(selected)!)}</Chip> : null}
                </div>
              </div>
              <Chip style={statusStyle(selected)}>{statusText(selected)}</Chip>
            </div>

            {/* CTAs based on product type */}
            {isPastSeason(selected) ? (
              <button
                onClick={() => {
                  setTryChoice(selected);
                  setTryOpen(true);
                  setSelected(null);
                }}
                style={primaryBtn}
              >
                Schedule private appointment
              </button>
            ) : selected.status === "Available" ? (
              <button
                onClick={() => {
                  setPhotoSources(["In-Store Associate Photo"]);
                  requestPhotos(selected);
                }}
                style={primaryBtn}
              >
                Request exclusive imagery
              </button>
            ) : (
              <button
                onClick={() => {
                  setPhotoSources(["Runway Styling"]);
                  requestPhotos(selected);
                }}
                style={primaryBtn}
              >
                Request preview imagery
              </button>
            )}

            {photoToast ? (
              <div style={{ border: "1px solid #bbf7d0", background: "#f0fdf4", color: "#166534", padding: 10, borderRadius: 14, fontSize: 12, fontWeight: 900 }}>
                Request received — visible now in the Staff Dashboard.
              </div>
            ) : (
              <div style={{ fontSize: 12, color: "var(--muted)" }}>Demo: creates a request (New) and routes to staff inbox.</div>
            )}
          </div>
        ) : null}
      </Modal>

      {/* try-on modal */}
      <Modal open={tryOpen} onClose={() => setTryOpen(false)} title={tryChoice ? `Try in Store — ${tryChoice.productTitle}` : "Try in Store"}>
        {tryChoice ? (
          <div style={{ display: "grid", gap: 12 }}>
            <div style={{ fontSize: 12, color: "var(--muted)", fontWeight: 900 }}>{tryChoice.vendor}</div>
            <div style={{ fontSize: 16, fontWeight: 900 }}>{tryChoice.productTitle}</div>

            <label style={labelStyle}>
              Preferred date/time
              <select value={slot} onChange={(e) => setSlot(e.target.value)} style={inputStyle}>
                <option>Today — 5:00 PM</option>
                <option>Tomorrow — 2:00 PM</option>
                <option>Tomorrow — 6:30 PM</option>
                <option>Saturday — 12:00 PM</option>
                <option>Saturday — 4:00 PM</option>
              </select>
            </label>

            <label style={labelStyle}>
              Store location
              <select value={location} onChange={(e) => setLocation(e.target.value)} style={inputStyle}>
                {allowedTryOnLocations.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </label>

            <label style={labelStyle}>
              Notes (optional)
              <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Sizes, fit preferences…" style={{ ...inputStyle, minHeight: 90 }} />
            </label>

            <button onClick={requestTryOn} style={primaryBtn}>Submit Request</button>

            {tryToast ? (
              <div style={{ border: "1px solid #bbf7d0", background: "#f0fdf4", color: "#166534", padding: 10, borderRadius: 14, fontSize: 12, fontWeight: 900 }}>
                Try-on request received — visible now in the Staff Dashboard.
              </div>
            ) : null}
          </div>
        ) : null}
      </Modal>

      <GlobalStyles />
    </div>
  );
}

const labelStyle: React.CSSProperties = { fontSize: 12, fontWeight: 900 };

function pill(active: boolean): React.CSSProperties {
  return {
    border: "1px solid var(--border)",
    background: active ? "#0a0a0a" : "white",
    color: active ? "white" : "#0a0a0a",
    borderRadius: 999,
    padding: "8px 12px",
    cursor: "pointer",
    fontWeight: 900,
    fontSize: 12,
  };
}

function MenuButton({ label, onClick, hint, danger }: { label: string; onClick: () => void; hint?: string; danger?: boolean }) {
  return (
    <button
      onClick={onClick}
      style={{ width: "100%", textAlign: "left", padding: "12px 12px", borderRadius: 14, border: "1px solid var(--border)", background: danger ? "#0a0a0a" : "white", color: danger ? "white" : "#0a0a0a", cursor: "pointer" }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
        <div style={{ fontWeight: 900 }}>{label}</div>
        {hint ? <div style={{ fontSize: 12, color: danger ? "#e5e7eb" : "var(--muted)", fontWeight: 900 }}>{hint}</div> : null}
      </div>
    </button>
  );
}

function CustomerHome({ name, onGoNew, onGoArchive, onGoRequests }: { name: string; onGoNew: () => void; onGoArchive: () => void; onGoRequests: () => void }) {
  return (
    <div style={{ maxWidth: 920, margin: "0 auto", display: "grid", gap: 14 }}>
      <Card>
        <div style={{ fontWeight: 900, fontSize: 16 }}>Welcome {name}!</div>
        <div style={{ marginTop: 8, fontSize: 12, color: "var(--muted)", lineHeight: 1.55 }}>
          A focused clienteling layer for pre-ecomm arrivals, past-season access, and concierge requests.
        </div>
      </Card>

      <button onClick={onGoNew} style={homeBtn}>
        <div style={{ fontWeight: 900 }}>New Arrivals</div>
        <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 4 }}>Pre-launch arrivals before e-comm photography</div>
      </button>

      <button onClick={onGoArchive} style={homeBtn}>
        <div style={{ fontWeight: 900 }}>Past Seasons</div>
        <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 4 }}>Request an in-store fitting for past-season pieces</div>
      </button>

      <button onClick={onGoRequests} style={homeBtn}>
        <div style={{ fontWeight: 900 }}>My Requests</div>
        <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 4 }}>Photo requests and fitting requests</div>
      </button>
    </div>
  );
}

const homeBtn: React.CSSProperties = {
  width: "100%",
  textAlign: "left",
  border: "1px solid var(--border)",
  background: "white",
  borderRadius: 18,
  padding: 14,
  cursor: "pointer",
  boxShadow: "0 10px 36px rgba(0,0,0,0.06)",
};

function NewArrivals({
  title = "New Arrivals",
  products,
  prefs,
  sheetState,
  onReload,
  vendors,
  vendorFilter,
  setVendorFilter,
  statusFilter,
  setStatusFilter,
  onSelect,
}: {
  title?: string;
  products: Product[];
  prefs: CustomerPrefs | null;
  sheetState: SheetState;
  onReload: () => void;
  vendors: string[];
  vendorFilter: string;
  setVendorFilter: (v: string) => void;
  statusFilter: "available" | "upcoming" | "all";
  setStatusFilter: (v: "available" | "upcoming" | "all") => void;
  onSelect: (p: Product) => void;
}) {

  const favVendors = (prefs?.favoriteVendors || []).map((v) => v.toLowerCase());
  const favSet = new Set(favVendors);

  // Filter: Only show products available in customer's size
  const filteredBySize = prefs
    ? products.filter((p) => isAvailableInUserSize(p, prefs))
    : products;

  // Sort by favorite vendors, then availability
  const sortedProducts = [...filteredBySize].sort((a, b) => {
    const aFav = favSet.has((a.vendor || "").toLowerCase()) ? 1 : 0;
    const bFav = favSet.has((b.vendor || "").toLowerCase()) ? 1 : 0;
    if (aFav !== bFav) return bFav - aFav;

    // Then by availability
    const aAvail = a.status === "Available" ? 1 : 0;
    const bAvail = b.status === "Available" ? 1 : 0;
    if (aAvail !== bAvail) return bAvail - aAvail;

    return (a.vendor + a.productTitle).localeCompare(b.vendor + b.productTitle);
  });
  
  return (
    <div style={{ maxWidth: 1040, margin: "0 auto", display: "grid", gap: 14 }}>
      <Card>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <div>
            <div style={{ fontWeight: 900, fontSize: 16 }}>{title}</div>
            <div style={{ marginTop: 6, fontSize: 12, color: "var(--muted)" }}>Text-only feed (no imagery). Filters match your spec.</div>
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <select value={vendorFilter} onChange={(e) => setVendorFilter(e.target.value)} style={{ ...inputStyle, width: 220, marginTop: 0 }}>
              {vendors.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
            <Segmented value={statusFilter} onChange={setStatusFilter} />
            <button onClick={onReload} style={{ border: "1px solid var(--border)", background: "white", borderRadius: 14, padding: "10px 12px", cursor: "pointer", fontWeight: 900, fontSize: 12 }}>
              Refresh
            </button>
          </div>
        </div>

        <div style={{ marginTop: 10, display: "flex", justifyContent: "space-between", gap: 10, fontSize: 12, color: "var(--muted)" }}>
          <div>{sheetState.loading ? "Loading sheet…" : sheetState.error ? `Sheet: ${sheetState.error}` : `Updated: ${sheetState.updated}`}</div>
          <div style={{ fontWeight: 900 }}>{sortedProducts.length} products</div>
        </div>
      </Card>
  
      <div style={{ display: "grid", gap: 10 }}>
        {sortedProducts.map((p) => (
          <button key={p.id} onClick={() => onSelect(p)} style={itemBtn}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
              <div style={{ display: "grid", gap: 6 }}>
                <div style={{ fontSize: 12, color: "var(--muted)", fontWeight: 900 }}>{p.vendor} • {p.season}{p.productType ? ` • ${p.productType}` : ""}</div>
                <div style={{ fontSize: 15, fontWeight: 900 }}>{p.productTitle}</div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <Chip>MSRP {money(p.msrp)}</Chip>
                  {/* Only show VIP pricing for past season items */}
                  {isPastSeason(p) && p.vipPrice != null ? <Chip>VIP {money(p.vipPrice)}</Chip> : null}
                  {isPastSeason(p) && computePastSeasonVipPrice(p) != null ? <Chip>Past-Season VIP {money(computePastSeasonVipPrice(p)!)}</Chip> : null}
                </div>
              </div>
              <div style={{ display: "grid", justifyItems: "end", gap: 8 }}>
                <Chip style={statusStyle(p)}>{statusText(p)}</Chip>
                <div style={{ fontSize: 12, color: "var(--muted)", fontWeight: 900, textAlign: "right" }}>
  {vipAvailabilityLine(p, prefs)}
</div>
              </div>
            </div>
          </button>
        ))}

        {!sortedProducts.length ? (
          <div style={{ border: "1px dashed var(--border)", borderRadius: 18, padding: 18, textAlign: "center", color: "var(--muted)" }}>No products available in your size.</div>
        ) : null}
      </div>
    </div>
  );
}

const itemBtn: React.CSSProperties = {
  width: "100%",
  textAlign: "left",
  border: "1px solid var(--border)",
  background: "white",
  borderRadius: 18,
  padding: 14,
  cursor: "pointer",
};

function ArchiveTryOn({ onTry }: { onTry: (vendor: string, title: string) => void }) {
  return (
    <div style={{ maxWidth: 1040, margin: "0 auto", display: "grid", gap: 14 }}>
      <Card>
        <div style={{ fontWeight: 900, fontSize: 16 }}>Past Seasons Try-On</div>
        <div style={{ marginTop: 6, fontSize: 12, color: "var(--muted)" }}>Demo archive list. Try In Store submits a request.</div>
      </Card>

      <div style={{ display: "grid", gap: 10 }}>
        {ARCHIVE_ITEMS.map((it) => (
          <div key={it.vendor + it.title} style={{ border: "1px solid var(--border)", borderRadius: 18, padding: 14, background: "white" }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center" }}>
              <div>
                <div style={{ fontSize: 12, color: "var(--muted)", fontWeight: 900 }}>{it.vendor}</div>
                <div style={{ fontSize: 15, fontWeight: 900, marginTop: 4 }}>{it.title}</div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
                  <Chip>{it.sizeRange}</Chip>
                  <Chip>{money(it.msrp)}</Chip>
                </div>
              </div>
              <button onClick={() => onTry(it.vendor, it.title)} style={{ border: "none", background: "#0a0a0a", color: "white", borderRadius: 14, padding: "12px 14px", fontWeight: 900, cursor: "pointer", minWidth: 140 }}>
                Try In Store
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function MyRequests({ photo, tryOn }: { photo: PhotoRequest[]; tryOn: TryOnRequest[] }) {
  return (
    <div style={{ maxWidth: 1040, margin: "0 auto", display: "grid", gap: 14 }}>
      <Card>
        <div style={{ fontWeight: 900, fontSize: 16 }}>My Requests</div>
        <div style={{ marginTop: 6, fontSize: 12, color: "var(--muted)" }}>Requests you’ve submitted through SVRN+</div>
      </Card>

      <Card>
        <div style={{ fontWeight: 900, marginBottom: 10 }}>Photo Requests</div>
        {!photo.length ? <div style={{ fontSize: 12, color: "var(--muted)" }}>No photo requests yet.</div> : null}
        <div style={{ display: "grid", gap: 10 }}>
          {photo.map((r) => (
            <div key={r.id} style={{ border: "1px solid var(--border)", borderRadius: 16, padding: 12 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                <div>
                  <div style={{ fontSize: 12, color: "var(--muted)", fontWeight: 900 }}>{r.vendor} • {r.season}</div>
                  <div style={{ fontWeight: 900, marginTop: 4 }}>{r.productTitle}</div>
                </div>
                <Chip style={{ background: r.status === "Done" ? "#16a34a" : r.status === "In Progress" ? "#2563eb" : "#e5e7eb", color: r.status === "New" ? "#111827" : "white" }}>{r.status}</Chip>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <div style={{ fontWeight: 900, marginBottom: 10 }}>Try-On Requests</div>
        {!tryOn.length ? <div style={{ fontSize: 12, color: "var(--muted)" }}>No try-on requests yet.</div> : null}
        <div style={{ display: "grid", gap: 10 }}>
          {tryOn.map((r) => (
            <div key={r.id} style={{ border: "1px solid var(--border)", borderRadius: 16, padding: 12 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                <div>
                  <div style={{ fontSize: 12, color: "var(--muted)", fontWeight: 900 }}>{r.itemVendor}</div>
                  <div style={{ fontWeight: 900, marginTop: 4 }}>{r.itemTitle}</div>
                  <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 6 }}>{r.preferredSlot} • {r.location}</div>
                </div>
                <Chip style={{ background: r.status === "Completed" ? "#16a34a" : r.status === "Confirmed" ? "#2563eb" : "#e5e7eb", color: r.status === "New" ? "#111827" : "white" }}>{r.status}</Chip>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

function ProfileView({ session, customers }: { session: Session; customers: CustomerProfile[] }) {
  const profile = customers.find((c) => c.email.toLowerCase() === session.email.toLowerCase());
  return (
    <div style={{ maxWidth: 1040, margin: "0 auto", display: "grid", gap: 14 }}>
      <Card>
        <div style={{ fontWeight: 900, fontSize: 16 }}>Profile</div>
        <div style={{ marginTop: 6, fontSize: 12, color: "var(--muted)" }}>Demo profile + order history</div>
      </Card>

      <Card>
        <div style={{ display: "grid", gap: 8 }}>
          <div style={{ fontWeight: 900 }}>{session.name}</div>
          <div style={{ fontSize: 12, color: "var(--muted)" }}>{session.email}</div>

          {profile ? (
            <>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 8 }}>
                <Chip>Member since {profile.memberSince}</Chip>
                <Chip>Lifetime spend {money(profile.lifetimeSpend)}</Chip>
              </div>

              <div style={{ marginTop: 12 }}>
                <div style={{ fontWeight: 900, marginBottom: 10 }}>Order History</div>
                <div style={{ display: "grid", gap: 10 }}>
                  {profile.orders.map((o) => (
                    <div key={o.orderNo} style={{ border: "1px solid var(--border)", borderRadius: 16, padding: 12 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                        <div>
                          <div style={{ fontSize: 12, color: "var(--muted)", fontWeight: 900 }}>{o.date}</div>
                          <div style={{ fontWeight: 900, marginTop: 4 }}>{o.orderNo}</div>
                          <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 6 }}>{o.highlights}</div>
                        </div>
                        <Chip>{money(o.total)}</Chip>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div style={{ marginTop: 10, fontSize: 12, color: "var(--muted)" }}>No demo profile found for this account.</div>
          )}
        </div>
      </Card>
    </div>
  );
}

function StaffDashboard({
  tab,
  setTab,
  photoRequests,
  setPhotoRequests,
  tryOnRequests,
  setTryOnRequests,
  clients,
  selectedCustomer,
  setSelectedCustomer,
  notes,
  setNotes,
}: {
  tab: "photo" | "tryon" | "clients";
  setTab: (t: "photo" | "tryon" | "clients") => void;
  photoRequests: PhotoRequest[];
  setPhotoRequests: (r: PhotoRequest[]) => void;
  tryOnRequests: TryOnRequest[];
  setTryOnRequests: (r: TryOnRequest[]) => void;
  clients: CustomerProfile[];
  selectedCustomer: CustomerProfile | null;
  setSelectedCustomer: (c: CustomerProfile | null) => void;
  notes: Record<string, string>;
  setNotes: (n: Record<string, string>) => void;
}) {
  const [expandedClient, setExpandedClient] = useState<string | null>(null);

  // Group requests by client
  const requestsByClient = useMemo(() => {
    const map = new Map<string, { name: string; email: string; photoRequests: PhotoRequest[]; tryOnRequests: TryOnRequest[] }>();

    photoRequests.forEach((r) => {
      if (!map.has(r.customerEmail)) {
        map.set(r.customerEmail, { name: r.customerName, email: r.customerEmail, photoRequests: [], tryOnRequests: [] });
      }
      map.get(r.customerEmail)!.photoRequests.push(r);
    });

    tryOnRequests.forEach((r) => {
      if (!map.has(r.customerEmail)) {
        map.set(r.customerEmail, { name: r.customerName, email: r.customerEmail, photoRequests: [], tryOnRequests: [] });
      }
      map.get(r.customerEmail)!.tryOnRequests.push(r);
    });

    return Array.from(map.values());
  }, [photoRequests, tryOnRequests]);

  return (
    <div style={{ maxWidth: 1140, margin: "0 auto", display: "grid", gap: 14 }}>
      <Card>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <div>
            <div style={{ fontWeight: 900, fontSize: 16 }}>Sales Associate Dashboard</div>
            <div style={{ marginTop: 6, fontSize: 12, color: "var(--muted)" }}>Prioritized by lifetime spend + tenure (demo)</div>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button onClick={() => setTab("photo")} style={tabBtn(tab === "photo")}>Requests by Client</button>
            <button onClick={() => setTab("tryon")} style={tabBtn(tab === "tryon")}>Appointments</button>
            <button onClick={() => setTab("clients")} style={tabBtn(tab === "clients")}>Clients</button>
          </div>
        </div>
      </Card>

      {tab === "photo" ? (
        <Card>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <div style={{ fontWeight: 900 }}>Requests by Client</div>
            {requestsByClient.length > 0 && (
              <button
                onClick={() => {
                  if (confirm("Clear all requests? This cannot be undone.")) {
                    setPhotoRequests([]);
                    setTryOnRequests([]);
                    setExpandedClient(null);
                  }
                }}
                style={{
                  padding: "6px 12px",
                  fontSize: 12,
                  fontWeight: 900,
                  border: "1px solid #dc2626",
                  background: "white",
                  color: "#dc2626",
                  borderRadius: 8,
                  cursor: "pointer",
                }}
              >
                Clear All
              </button>
            )}
          </div>
          {!requestsByClient.length ? <div style={{ fontSize: 12, color: "var(--muted)" }}>No requests yet. Clients will appear here when they request items.</div> : null}
          <div style={{ display: "grid", gap: 10 }}>
            {requestsByClient.map((client) => {
              const isExpanded = expandedClient === client.email;
              const totalRequests = client.photoRequests.length + client.tryOnRequests.length;

              return (
                <div key={client.email} style={{ border: "1px solid var(--border)", borderRadius: 16, padding: 12 }}>
                  <button
                    onClick={() => setExpandedClient(isExpanded ? null : client.email)}
                    style={{
                      width: "100%",
                      textAlign: "left",
                      background: "transparent",
                      border: "none",
                      cursor: "pointer",
                      padding: 0,
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div>
                        <div style={{ fontWeight: 900, fontSize: 15 }}>{client.name}</div>
                        <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 4 }}>
                          {totalRequests} {totalRequests === 1 ? "item" : "items"} requested
                        </div>
                      </div>
                      <div style={{ fontSize: 18, color: "var(--muted)" }}>{isExpanded ? "−" : "+"}</div>
                    </div>
                  </button>

                  {isExpanded && (
                    <div style={{ marginTop: 14, paddingTop: 14, borderTop: "1px solid var(--border)", display: "grid", gap: 12 }}>
                      {/* Photo Requests */}
                      {client.photoRequests.length > 0 && (
                        <div>
                          <div style={{ fontSize: 12, fontWeight: 900, color: "var(--muted)", marginBottom: 8 }}>PHOTO REQUESTS</div>
                          <div style={{ display: "grid", gap: 10 }}>
                            {client.photoRequests.map((r) => (
                              <div key={r.id} style={{ border: "1px solid var(--border)", borderRadius: 12, padding: 10, background: "#fafafa" }}>
                                <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "flex-start" }}>
                                  <div>
                                    <div style={{ fontWeight: 900 }}>{r.vendor} — {r.productTitle}</div>
                                    <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 4 }}>{r.season}{r.productType ? ` • ${r.productType}` : ""}</div>
                                  </div>
                                  <select value={r.status} onChange={(e) => setPhotoRequests(photoRequests.map((x) => (x.id === r.id ? { ...x, status: e.target.value as any } : x)))} style={{ ...inputStyle, width: 140, marginTop: 0, fontSize: 12 }}>
                                    <option>New</option>
                                    <option>In Progress</option>
                                    <option>Done</option>
                                  </select>
                                </div>
                                <div style={{ marginTop: 8 }}>
                                  <textarea value={r.staffNotes} onChange={(e) => setPhotoRequests(photoRequests.map((x) => (x.id === r.id ? { ...x, staffNotes: e.target.value } : x)))} placeholder="Internal notes..." style={{ ...inputStyle, minHeight: 60, fontSize: 12 }} />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Try-On Requests */}
                      {client.tryOnRequests.length > 0 && (
                        <div>
                          <div style={{ fontSize: 12, fontWeight: 900, color: "var(--muted)", marginBottom: 8 }}>TRY-ON APPOINTMENTS</div>
                          <div style={{ display: "grid", gap: 10 }}>
                            {client.tryOnRequests.map((r) => (
                              <div key={r.id} style={{ border: "1px solid var(--border)", borderRadius: 12, padding: 10, background: "#fafafa" }}>
                                <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "flex-start" }}>
                                  <div>
                                    <div style={{ fontWeight: 900 }}>{r.itemVendor} — {r.itemTitle}</div>
                                    <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 4 }}>{r.preferredSlot} • {r.location}</div>
                                    {r.notes && <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 4, fontStyle: "italic" }}>"{r.notes}"</div>}
                                  </div>
                                  <select value={r.status} onChange={(e) => setTryOnRequests(tryOnRequests.map((x) => (x.id === r.id ? { ...x, status: e.target.value as any } : x)))} style={{ ...inputStyle, width: 140, marginTop: 0, fontSize: 12 }}>
                                    <option>New</option>
                                    <option>Confirmed</option>
                                    <option>Completed</option>
                                  </select>
                                </div>
                                <div style={{ marginTop: 8 }}>
                                  <textarea value={r.staffNotes} onChange={(e) => setTryOnRequests(tryOnRequests.map((x) => (x.id === r.id ? { ...x, staffNotes: e.target.value } : x)))} placeholder="Internal notes..." style={{ ...inputStyle, minHeight: 60, fontSize: 12 }} />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Card>
      ) : tab === "tryon" ? (
        <Card>
          <div style={{ fontWeight: 900, marginBottom: 10 }}>Scheduled Appointments</div>
          {!tryOnRequests.length ? <div style={{ fontSize: 12, color: "var(--muted)" }}>No appointments scheduled yet.</div> : null}
          <div style={{ display: "grid", gap: 10 }}>
            {tryOnRequests.map((r) => (
              <div key={r.id} style={{ border: "1px solid var(--border)", borderRadius: 16, padding: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "flex-start" }}>
                  <div>
                    <div style={{ fontSize: 12, color: "var(--muted)", fontWeight: 900 }}>{r.customerName} • {r.customerEmail}</div>
                    <div style={{ fontWeight: 900, marginTop: 4 }}>{r.itemVendor} — {r.itemTitle}</div>
                    <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 6 }}>{r.preferredSlot} • {r.location}</div>
                    {r.notes ? <div style={{ marginTop: 8, fontSize: 12, color: "var(--muted)" }}>Customer notes: {r.notes}</div> : null}
                  </div>
                  <select value={r.status} onChange={(e) => setTryOnRequests(tryOnRequests.map((x) => (x.id === r.id ? { ...x, status: e.target.value as any } : x)))} style={{ ...inputStyle, width: 160, marginTop: 0 }}>
                    <option>New</option>
                    <option>Confirmed</option>
                    <option>Completed</option>
                  </select>
                </div>

                <div style={{ marginTop: 10 }}>
                  <label style={labelStyle}>
                    Internal notes
                    <textarea value={r.staffNotes} onChange={(e) => setTryOnRequests(tryOnRequests.map((x) => (x.id === r.id ? { ...x, staffNotes: e.target.value } : x)))} placeholder="Prep fitting room, pull sizes…" style={{ ...inputStyle, minHeight: 80 }} />
                  </label>
                </div>
              </div>
            ))}
          </div>
        </Card>
      ) : (
        <div style={{ display: "grid", gap: 14 }}>
          <Card>
            <div style={{ fontWeight: 900, marginBottom: 10 }}>Client Inbox</div>
            <div style={{ display: "grid", gap: 10 }}>
              {clients.map((c) => (
                <button
                  key={c.email}
                  onClick={() => setSelectedCustomer(c)}
                  style={{
                    textAlign: "left",
                    border: "1px solid var(--border)",
                    borderRadius: 16,
                    padding: 12,
                    background: selectedCustomer?.email === c.email ? "#0a0a0a" : "white",
                    color: selectedCustomer?.email === c.email ? "white" : "#0a0a0a",
                    cursor: "pointer",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                    <div>
                      <div style={{ fontWeight: 900 }}>{c.name}</div>
                      <div style={{ fontSize: 12, opacity: 0.85, marginTop: 4 }}>{c.email}</div>
                    </div>
                    <div style={{ display: "grid", justifyItems: "end", gap: 6 }}>
                      <Chip style={{ background: selectedCustomer?.email === c.email ? "rgba(255,255,255,0.16)" : "#f4f4f5", borderColor: selectedCustomer?.email === c.email ? "rgba(255,255,255,0.18)" : "var(--border)", color: selectedCustomer?.email === c.email ? "white" : "#0a0a0a" }}>
                        {money(c.lifetimeSpend)}
                      </Chip>
                      <div style={{ fontSize: 12, opacity: 0.85 }}>Since {c.memberSince}</div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </Card>

          <Card>
            <div style={{ fontWeight: 900, marginBottom: 10 }}>Client Profile</div>
            {!selectedCustomer ? (
              <div style={{ fontSize: 12, color: "var(--muted)" }}>Select a client to view details.</div>
            ) : (
              <div style={{ display: "grid", gap: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                  <div>
                    <div style={{ fontWeight: 900, fontSize: 16 }}>{selectedCustomer.name}</div>
                    <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 6 }}>{selectedCustomer.email}</div>
                  </div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <Chip>Member since {selectedCustomer.memberSince}</Chip>
                    <Chip>Lifetime spend {money(selectedCustomer.lifetimeSpend)}</Chip>
                  </div>
                </div>

                <div>
                  <div style={{ fontWeight: 900, marginBottom: 10 }}>Order History</div>
                  <div style={{ display: "grid", gap: 10 }}>
                    {selectedCustomer.orders.map((o) => (
                      <div key={o.orderNo} style={{ border: "1px solid var(--border)", borderRadius: 16, padding: 12 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                          <div>
                            <div style={{ fontSize: 12, color: "var(--muted)", fontWeight: 900 }}>{o.date}</div>
                            <div style={{ fontWeight: 900, marginTop: 4 }}>{o.orderNo}</div>
                            <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 6 }}>{o.highlights}</div>
                          </div>
                          <Chip>{money(o.total)}</Chip>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <div style={{ fontWeight: 900, marginBottom: 10 }}>Associate Notes</div>
                  <textarea
                    value={notes[selectedCustomer.email] ?? ""}
                    onChange={(e) => setNotes({ ...notes, [selectedCustomer.email]: e.target.value })}
                    placeholder="Preferences, sizing, upcoming needs…"
                    style={{ ...inputStyle, minHeight: 110 }}
                  />
                </div>
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}

function tabBtn(active: boolean): React.CSSProperties {
  return {
    border: "1px solid var(--border)",
    background: active ? "#0a0a0a" : "white",
    color: active ? "white" : "#0a0a0a",
    borderRadius: 14,
    padding: "10px 12px",
    cursor: "pointer",
    fontWeight: 900,
    fontSize: 12,
  };
}


function OnboardingWizard({
  email,
  name,
  initial,
  onDone,
}: {
  email: string;
  name: string;
  initial: CustomerPrefs | null;
  onDone: (prefs: CustomerPrefs) => void;
}) {
  const [step, setStep] = useState<1 | 2 | 3>(1);

  const [favoriteVendors, setFavoriteVendors] = useState<string[]>(initial?.favoriteVendors || []);
  const [topSizes, setTopSizes] = useState<string[]>(initial?.sizes?.tops || []);
  const [pantSizes, setPantSizes] = useState<string[]>(initial?.sizes?.bottoms || []);
  const [shoeSizes, setShoeSizes] = useState<string[]>(initial?.sizes?.shoes || []);

  const [fits, setFits] = useState<CustomerPrefs["fit"]>(initial?.fit || []);
  const [interests, setInterests] = useState<CustomerPrefs["interests"]>(initial?.interests || ["Minimal"]);
  const [occasions, setOccasions] = useState<CustomerPrefs["occasions"]>(initial?.occasions || ["Travel"]);

  function toggle(list: string[], v: string) {
    return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
  }

  function done() {
    const prefs: CustomerPrefs = {
      favoriteVendors,
      sizes: { tops: topSizes, bottoms: pantSizes, shoes: shoeSizes },
      fit: fits,
      interests,
      occasions,
      completedAt: new Date().toISOString(),
    };
    onDone(prefs);
  }

  const dots = (
    <div style={{ display: "flex", gap: 6, justifyContent: "center", marginBottom: 10 }}>
      {[1, 2, 3].map((n) => (
        <span key={n} style={{ width: 8, height: 8, borderRadius: 999, background: n === step ? "#111827" : "#d1d5db", display: "inline-block" }} />
      ))}
    </div>
  );

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)", display: "flex", alignItems: "center", justifyContent: "center", padding: 18 }}>
      <div style={{ width: "min(560px, 100%)" }}>
        {dots}
        <Card>
          <div style={{ padding: 18 }}>
            <div style={{ fontSize: 12, letterSpacing: 2, color: "var(--muted)" }}>Step {step} of 3</div>

            {step === 1 ? (
              <>
                <div style={{ fontSize: 24, fontWeight: 900, marginTop: 8 }}>Which designers do you love?</div>
                <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 8 }}>Select your favorite brands to personalize your feed.</div>
                <div style={{ borderTop: "1px solid var(--border)", margin: "14px 0" }} />

                <div style={{ display: "grid", gap: 10, maxHeight: 400, overflowY: "auto", padding: "0 4px" }}>
                  {ALL_SVRN_DESIGNERS.map((v) => (
                    <label key={v} style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 14 }}>
                      <input type="checkbox" checked={favoriteVendors.includes(v)} onChange={() => setFavoriteVendors((cur) => toggle(cur, v))} />
                      <span style={{ fontWeight: 900 }}>{v}</span>
                    </label>
                  ))}
                </div>

                <div style={{ marginTop: 16 }}>
                  <button onClick={() => setStep(2)} style={{ ...primaryBtn, width: "100%" }} disabled={favoriteVendors.length === 0}>
                    Next
                  </button>
                </div>
              </>
            ) : null}

            {step === 2 ? (
              <>
                <div style={{ fontSize: 24, fontWeight: 900, marginTop: 8 }}>What are your sizes?</div>
                <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 8 }}>Select all sizes that fit you — we'll show products in any of these sizes.</div>
                <div style={{ borderTop: "1px solid var(--border)", margin: "14px 0" }} />

                <div style={{ display: "grid", gap: 14 }}>
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 900, marginBottom: 8 }}>Top Sizes</div>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      {["XS", "S", "M", "L", "XL", "XXL"].map((s) => (
                        <button key={s} onClick={() => setTopSizes((cur) => toggle(cur, s))} style={chipBtn(topSizes.includes(s))}>{s}</button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div style={{ fontSize: 12, fontWeight: 900, marginBottom: 8 }}>Pant Sizes</div>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      {["28", "29", "30", "31", "32", "33", "34", "36", "38"].map((s) => (
                        <button key={s} onClick={() => setPantSizes((cur) => toggle(cur, s))} style={chipBtn(pantSizes.includes(s))}>{s}</button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div style={{ fontSize: 12, fontWeight: 900, marginBottom: 8 }}>Shoe Sizes (EU)</div>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      {["39", "40", "41", "42", "43", "44", "45", "46"].map((s) => (
                        <button key={s} onClick={() => setShoeSizes((cur) => toggle(cur, s))} style={chipBtn(shoeSizes.includes(s))}>{s}</button>
                      ))}
                    </div>
                  </div>
                </div>

                <div style={{ marginTop: 16, display: "flex", gap: 10 }}>
                  <button onClick={() => setStep(1)} style={{ ...secondaryBtn, flex: 1 }}>Back</button>
                  <button onClick={() => setStep(3)} style={{ ...primaryBtn, flex: 1 }} disabled={topSizes.length === 0 && pantSizes.length === 0 && shoeSizes.length === 0}>Next</button>
                </div>
              </>
            ) : null}

            {step === 3 ? (
              <>
                <div style={{ fontSize: 24, fontWeight: 900, marginTop: 8 }}>Tell us about your style.</div>
                <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 8 }}>A few quick picks — you can change this later.</div>
                <div style={{ borderTop: "1px solid var(--border)", margin: "14px 0" }} />

                <div style={{ display: "grid", gap: 14 }}>
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 900, marginBottom: 8 }}>Preferred Fit</div>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      {["Relaxed", "Tailored", "Oversized"].map((s) => (
                        <button key={s} onClick={() => setFits((cur) => toggle(cur || [], s) as any)} style={chipBtn(fits?.includes(s as any) || false)}>{s}</button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div style={{ fontSize: 12, fontWeight: 900, marginBottom: 8 }}>Interests</div>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      {["Minimal", "Streetwear", "Smart Casual"].map((s) => (
                        <button key={s} onClick={() => setInterests((cur) => toggle(cur as any, s) as any)} style={chipBtn(interests?.includes(s as any) || false)}>{s}</button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div style={{ fontSize: 12, fontWeight: 900, marginBottom: 8 }}>Occasions</div>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      {["Night Out", "Travel", "Work"].map((s) => (
                        <button key={s} onClick={() => setOccasions((cur) => toggle(cur as any, s) as any)} style={chipBtn(occasions?.includes(s as any) || false)}>{s}</button>
                      ))}
                    </div>
                  </div>
                </div>

                <div style={{ marginTop: 16, display: "flex", gap: 10 }}>
                  <button onClick={() => setStep(2)} style={{ ...secondaryBtn, flex: 1 }}>Back</button>
                  <button onClick={done} style={{ ...primaryBtn, flex: 1 }}>Finish</button>
                </div>

                <div style={{ marginTop: 10, fontSize: 12, color: "var(--muted)" }}>Signed in as <span style={{ fontWeight: 900 }}>{name}</span> ({email})</div>
              </>
            ) : null}
          </div>
        </Card>
      </div>
    </div>
  );
}

function ThankYouScreen({ onContinue }: { onContinue: () => void }) {
  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)", display: "flex", alignItems: "center", justifyContent: "center", padding: 18 }}>
      <div style={{ width: "min(520px, 100%)" }}>
        <Card>
          <div style={{ padding: 22, textAlign: "center" }}>
            <div style={{ fontSize: 12, letterSpacing: 2, color: "var(--muted)" }}>SVRN+</div>
            <div style={{ fontSize: 28, fontWeight: 900, marginTop: 10 }}>Thank you.</div>
            <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 10, lineHeight: 1.6 }}>Your preferences are saved — we’ll tailor your private preview accordingly.</div>
            <button onClick={onContinue} style={{ ...primaryBtn, marginTop: 18, width: "100%" }}>Continue</button>
          </div>
        </Card>
      </div>
    </div>
  );
}

function chipBtn(active: boolean): any {
  return {
    padding: "10px 14px",
    borderRadius: 999,
    border: "1px solid var(--border)",
    background: active ? "#111827" : "#fff",
    color: active ? "#fff" : "#111827",
    fontSize: 13,
    fontWeight: 900,
    cursor: "pointer",
  };
}

function GlobalStyles() {
  return (
    <style jsx global>{`
      :root{
        --bg:#ffffff;
        --fg:#0a0a0a;
        --muted:#6b7280;
        --card:#ffffff;
        --border:#e5e7eb;
        --chip:#f4f4f5;
      }
      *{box-sizing:border-box}
      html,body{height:100%}
      body{
        margin:0;
        color:var(--fg);
        background:var(--bg);
        font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, "Apple Color Emoji","Segoe UI Emoji";
      }
      ::selection{ background: rgba(0,0,0,0.12); }

      @keyframes slideInLeft {
        from {
          transform: translateX(-100%);
        }
        to {
          transform: translateX(0);
        }
      }

      @keyframes fadeIn {
        from {
          opacity: 0;
        }
        to {
          opacity: 1;
        }
      }
    `}</style>
  );
}
