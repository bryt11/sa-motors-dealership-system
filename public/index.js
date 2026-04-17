// ════════════════════════════════════════════
// STATE
// ════════════════════════════════════════════
async function loadStockFromSheet() {
  try {
    const res = await fetch("/api/stock");
    const data = await res.json();

    stockData = data.map((v) => {
      const price = Number(v["Price"] || 0);
      const recon = Number(v["Reconditioning costs"] || 0);
      const sale = Number(v["Sale Price"] || 0);

      const totalCost = price + recon;
      const profit = Number(v["Profit"] || sale - totalCost);

      return {
        stock_id: v["Stock ID"],
        plate: v["Plate Number"],
        model: v["Make & Model"],
        investor: v["Investor/SA"] || "",
        source: v["Source"] || "",

        purchase_price: price,
        recon_cost: recon,
        total_cost: totalCost,

        sold_price: sale,
        profit: profit,
        investor_profit: profit * 0.5,

        status: v["Status"] || "",
      };
    });
  } catch (err) {
    console.error("Error loading stock:", err);
  }
}

let currentInvestor = null;
let stockData = [];
let finLog = [];
let viewings = JSON.parse(localStorage.getItem("dealeros_viewings") || "[]");
let collections = (APP_DATA.collections || []).map((v) => Object.assign({}, v));
let deliveries = JSON.parse(
  localStorage.getItem("dealeros_deliveries") || "[]",
);
let serviceRecords = JSON.parse(
  localStorage.getItem("dealeros_service_records") || "[]",
);
let fines = JSON.parse(localStorage.getItem("dealeros_fines") || "[]");
let receipts = JSON.parse(localStorage.getItem("dealeros_receipts") || "[]");
let staff = JSON.parse(localStorage.getItem("dealeros_staff") || "null") || [
  {
    id: "s1",
    name: "Jatin",
    role: "Driver / Runner",
    payType: "Per Job",
    rate: 80,
    phone: "",
    owed: 0,
    paid: 0,
    linkedPlate: "",
  },
  {
    id: "s2",
    name: "Ernest",
    role: "Prep / Bodywork",
    payType: "Per Car",
    rate: 150,
    phone: "",
    owed: 0,
    paid: 0,
    linkedPlate: "",
  },
];
let wagePayments = JSON.parse(
  localStorage.getItem("dealeros_wage_payments") || "[]",
);
let savedInvoices = JSON.parse(
  localStorage.getItem("dealeros_saved_invoices") || "[]",
);
let bankTxs = [];
let bankConnected = false;
let calYear = new Date().getFullYear();
let calMonth = new Date().getMonth();
let invSeq = 1;
let currentVehicle = null;
let stockFilter = "all";
let receiptFile = null;
let modalReceiptFile = null;

// Media state declared before init to avoid startup reference errors
var atListings = [];
var igPosts = [];
var vehiclePhotos = {};
var listingDescriptions = {};
var atSettings = { mode: "demo", apiKey: "", dealerId: "", env: "sandbox" };
var igSettings = {
  mode: "demo",
  handle: "@mpmotorslondon",
  appId: "",
  token: "",
};
// var currentMediaPlate = "";
window.currentStockId = window.currentStockId || "";
var currentATListing = null;
var atFilter = "all";
var igFilter = "all";

// Pre-load finance log from spreadsheet
APP_DATA.expenses.forEach((e, i) => {
  const notePlate = ((e.notes || "") + " " + (e.from || "")).match(
    /[A-Z]{2}\d{2}\s?[A-Z]{3}/i,
  );
  const plate = notePlate
    ? notePlate[0].replace(/\s+/g, " ").trim().toUpperCase()
    : "";
  const vehicle = plate
    ? stockData.find((v) => normP(v.plate) === normP(plate)) ||
      APP_DATA.sold.find((v) => normP(v.plate) === normP(plate))
    : null;
  finLog.push({
    id: "h" + i,
    date: (e.month || "").slice(0, 10),
    plate: plate,
    model: vehicle ? vehicle.model : "",
    desc: [e.from || "", e.notes || e.category || ""]
      .filter(Boolean)
      .join(" · "),
    cat: e.category || "Other",
    amount: e.amount || 0,
  });
});
(APP_DATA.money_in || []).forEach((e, i) => {
  const vehicle = e.plate
    ? stockData.find((v) => normP(v.plate) === normP(e.plate)) ||
      APP_DATA.sold.find((v) => normP(v.plate) === normP(e.plate))
    : null;
  finLog.push({
    id: "mi" + i,
    date: e.date || e.month,
    plate: e.plate || "",
    model: vehicle ? vehicle.model : "",
    desc: (e.category || "Money In") + (e.notes ? " · " + e.notes : ""),
    cat: "Money In",
    amount: -(e.amount || 0),
    direction: "in",
  });
});
(APP_DATA.money_out || []).forEach((e, i) => {
  finLog.push({
    id: "mo" + i,
    date: e.date || e.month,
    plate: "",
    model: "",
    desc: (e.category || "Money Out") + (e.notes ? " · " + e.notes : ""),
    cat: "Money Out",
    amount: e.amount || 0,
    direction: "out",
  });
});

// Demo bank transactions
bankTxs = [
  {
    id: "tx1",
    date: "2026-04-05",
    desc: "HONDA CRV SALE — KU13 FBF",
    amount: 7995,
    type: "in",
    matched: true,
    ref: "INV-001",
  },
  {
    id: "tx2",
    date: "2026-04-04",
    desc: "COPART UK AUCTION FEES",
    amount: -406.8,
    type: "out",
    matched: false,
    ref: "",
  },
  {
    id: "tx3",
    date: "2026-04-03",
    desc: "Joseph INVESTOR DEPOSIT",
    amount: 8000,
    type: "in",
    matched: true,
    ref: "Joseph-IN",
  },
  {
    id: "tx4",
    date: "2026-04-02",
    desc: "AUTOTRADER SUBSCRIPTION",
    amount: -353.87,
    type: "out",
    matched: true,
    ref: "OVERHEAD",
  },
  {
    id: "tx5",
    date: "2026-04-01",
    desc: "James — PROFIT PAYOUT",
    amount: -3500,
    type: "out",
    matched: false,
    ref: "",
  },
  {
    id: "tx6",
    date: "2026-03-31",
    desc: "FIAT 500 SALE — LK15 TJU",
    amount: 6800,
    type: "in",
    matched: true,
    ref: "INV-002",
  },
  {
    id: "tx7",
    date: "2026-03-30",
    desc: "COPART VEHICLE PURCHASE",
    amount: -5400,
    type: "out",
    matched: false,
    ref: "",
  },
  {
    id: "tx8",
    date: "2026-03-28",
    desc: "PCN — ULEZ CHARGE VE16TNO",
    amount: -12.5,
    type: "out",
    matched: false,
    ref: "",
  },
];

function generateStockId() {
  if (!stockData.length) return "CAR-001";

  const ids = stockData
    .map((v) => v.stock_id)
    .filter(Boolean)
    .map((id) => parseInt(id.replace("CAR-", "")))
    .filter((n) => !isNaN(n));

  const max = ids.length ? Math.max(...ids) : 0;

  return "CAR-" + String(max + 1).padStart(3, "0");
}

// ════════════════════════════════════════════
// UTILS
// ════════════════════════════════════════════
function fmt(n) {
  return (
    "£" +
    (n || 0).toLocaleString("en-GB", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}
function fmt0(n) {
  return "£" + Math.round(n || 0).toLocaleString("en-GB");
}
function pc(p) {
  return p > 0 ? "var(--green)" : p < 0 ? "var(--red)" : "var(--text3)";
}
function dc(d) {
  return d > 90 ? "dw" : d > 45 ? "da" : "dg";
}
function fmtD(s) {
  if (!s || s.length < 6) return "—";
  try {
    return new Date(s).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "2-digit",
    });
  } catch (e) {
    return s;
  }
}
function fmtDL(s) {
  if (!s) s = new Date().toISOString().slice(0, 10);
  try {
    return new Date(s).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  } catch (e) {
    return s;
  }
}
function mLabel(m) {
  return m
    ? new Date(m).toLocaleDateString("en-GB", {
        month: "short",
        year: "2-digit",
      })
    : "—";
}
function normP(p) {
  return String(p || "")
    .replace(/\s/g, "")
    .toUpperCase();
}
function findV(plate) {
  const np = normP(plate);
  return (
    stockData.find((v) => normP(v.plate) === np) ||
    APP_DATA.sold.find((v) => normP(v.plate) === np)
  );
}
function today() {
  return new Date().toISOString().slice(0, 10);
}
const CICON = {
  Parts: "🔧",
  Labour: "👨‍🔧",
  Valet: "✨",
  MOT: "🔍",
  Transport: "🚛",
  Fuel: "⛽",
  Warranty: "🛡️",
  Fees: "📋",
  "Fixed Overhead": "🏢",
  Other: "📌",
};
const CCLR = {
  Parts: "var(--blue)",
  Labour: "var(--purple)",
  Valet: "var(--cyan)",
  MOT: "var(--amber)",
  Transport: "var(--text2)",
  Fuel: "var(--orange)",
  Warranty: "var(--green)",
  Fees: "var(--text3)",
  "Fixed Overhead": "var(--red)",
  Other: "var(--text3)",
};
function escHtml(v) {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;");
}
function escJs(v) {
  return String(v ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/'/g, "\\'");
}

// ════════════════════════════════════════════
// NAV
// ════════════════════════════════════════════
function nav(id, el) {
  document
    .querySelectorAll(".page")
    .forEach((p) => p.classList.remove("active"));
  document
    .querySelectorAll(".ni,.mni")
    .forEach((n) => n.classList.remove("active"));
  const page = document.getElementById("page-" + id);
  if (page) page.classList.add("active");
  if (el) el.classList.add("active");
  const titles = {
    dashboard: "Dashboard",
    stock: "Current Stock",
    sold: "Sold History",
    collections: "Collections & Deliveries",
    servicehistory: "Service Invoices",
    mot: "MOT Tracker",
    insurance: "Insurance & SORN",
    viewings: "Viewings",
    sellcar: "Investor Invoices",
    tasks: "Tasks",
    fines: "Fines & Penalties",
    expenses: "Finance Log",
    receipts: "Receipts & AI Scan",
    banking: "Routes & Planning",
    invoices: "Investor Invoices",
    investors: "Investor Budget",
    wages: "Staff & Wages",
    vat: "VAT Tracker",
    reports: "Reports & Analytics",
    autotrader: "Auto Trader",
    instagram: "Instagram",
  };
  document.getElementById("tb-title").textContent = titles[id] || id;
  closeSB();
  window.scrollTo(0, 0);
  const fns = {
    stock: renderStock,
    sold: renderSold,
    expenses: renderFinance,
    investors: renderInvestors,
    reports: renderReports,
    tasks: renderTasks,
    mot: renderMOT,
    insurance: renderInsurance,
    viewings: renderViewings,
    fines: renderFines,
    receipts: renderReceipts,
    banking: renderBanking,
    wages: renderWages,
    vat: renderVAT,
    collections: renderCollections,
    invoices: renderInvoiceList,
    servicehistory: renderServiceHistory,
    autotrader: renderAutoTrader,
    instagram: renderInstagram,
  };
  if (fns[id]) fns[id]();
}
function toggleSB() {
  document.getElementById("sidebar").classList.toggle("open");
  document.getElementById("soverlay").classList.toggle("open");
}
function closeSB() {
  document.getElementById("sidebar").classList.remove("open");
  document.getElementById("soverlay").classList.remove("open");
}
function openM(id) {
  const el = document.getElementById("m-" + id);
  if (el) el.classList.add("open");
}
function closeM(id) {
  const el = document.getElementById("m-" + id);
  if (el) el.classList.remove("open");
}
document.querySelectorAll(".moverlay").forEach((o) =>
  o.addEventListener("click", (e) => {
    if (e.target === o) o.classList.remove("open");
  }),
);

// ════════════════════════════════════════════
// DASHBOARD
// ════════════════════════════════════════════
function renderDashboard() {
  document.getElementById("dash-date").textContent =
    new Date().toLocaleDateString("en-GB", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  const lm = APP_DATA.monthly[APP_DATA.monthly.length - 1];
  const allP = APP_DATA.sold.reduce((a, v) => a + v.profit, 0);
  const longStock = stockData.filter((v) => v.days_in_stock > 60).length;
  const finTotal = finLog.reduce((a, e) => a + e.amount, 0);
  const pendFines = fines
    .filter((f) => f.status !== "Paid")
    .reduce((a, f) => a + f.amount, 0);
  document.getElementById("dash-stats").innerHTML =
    '<div class="stat blue"><div class="sl">In Stock</div><div class="sv">' +
    stockData.length +
    '</div><div class="ss">' +
    stockData.filter((v) => v.status === "Live").length +
    ' live</div><div class="si">🚗</div></div>' +
    '<div class="stat green"><div class="sl">Mar \'26 Profit</div><div class="sv">' +
    fmt0(lm.gross_profit) +
    '</div><div class="ss">' +
    lm.cars_sold +
    ' cars · record</div><div class="si">💰</div></div>' +
    '<div class="stat amber"><div class="sl">60+ Days</div><div class="sv">' +
    longStock +
    '</div><div class="ss">Need price review</div><div class="si">⚠️</div></div>' +
    '<div class="stat purple"><div class="sl">All-Time Profit</div><div class="sv">' +
    fmt0(allP) +
    '</div><div class="ss">95 cars sold</div><div class="si">📈</div></div>' +
    '<div class="stat red"><div class="sl">Unpaid Fines</div><div class="sv">' +
    fmt0(pendFines) +
    '</div><div class="ss">' +
    fines.filter((f) => f.status !== "Paid").length +
    ' outstanding</div><div class="si">⚠️</div></div>';
  let alerts = "";
  if (longStock > 0)
    alerts +=
      '<div class="alert alt-r">⚠️ <strong>' +
      longStock +
      " vehicles</strong> over 60 days — pricing review needed.</div>";
  if (pendFines > 0)
    alerts +=
      '<div class="alert alt-a">⚠️ <strong>' +
      fmt0(pendFines) +
      "</strong> in unpaid fines outstanding.</div>";
  alerts +=
    '<div class="alert alt-b">✨ v3 is live — check all new sections in the sidebar.</div>';
  document.getElementById("dash-alerts").innerHTML = alerts;
  const maxP = Math.max.apply(
    null,
    APP_DATA.monthly.map((m) => m.gross_profit),
  );
  document.getElementById("profit-chart").innerHTML = APP_DATA.monthly
    .map(
      (m) =>
        '<div class="bc2"><div class="bar" style="height:' +
        Math.max(3, (m.gross_profit / maxP) * 100) +
        "px;background:" +
        (m.gross_profit < 0
          ? "var(--red)"
          : m.gross_profit > 20000
            ? "var(--green)"
            : "var(--blue)") +
        '"></div><div class="blbl">' +
        m.label +
        "</div></div>",
    )
    .join("");
  const ss = stockData
    .slice()
    .sort((a, b) => b.days_in_stock - a.days_in_stock);
  document.getElementById("days-list").innerHTML = ss
    .map(
      (v) =>
        '<div class="li"><div class="ldot" style="background:' +
        (v.days_in_stock > 90
          ? "var(--red)"
          : v.days_in_stock > 45
            ? "var(--amber)"
            : "var(--green)") +
        '"></div><div class="lc"><div class="lt">' +
        v.model +
        '</div><div class="lm mono">' +
        v.plate +
        '</div></div><span class="' +
        dc(v.days_in_stock) +
        '">' +
        v.days_in_stock +
        "d</span></div>",
    )
    .join("");
  const top = APP_DATA.sold
    .filter((v) => v.profit > 0)
    .sort((a, b) => b.profit - a.profit)
    .slice(0, 7);
  const mp = top[0] ? top[0].profit : 1;
  document.getElementById("top-profit").innerHTML = top
    .map(
      (v) =>
        '<div class="pbar"><div style="flex:1"><div style="font-size:12px;font-weight:600">' +
        v.model +
        '</div><div style="font-size:10px;color:var(--text3)">' +
        v.plate +
        '</div></div><div class="ptrack"><div class="pfill" style="width:' +
        (v.profit / mp) * 100 +
        '%;background:var(--green)"></div></div><div style="font-family:\'DM Mono\',monospace;font-size:11.5px;font-weight:700;color:var(--green);min-width:58px;text-align:right">' +
        fmt0(v.profit) +
        "</div></div>",
    )
    .join("");
  // Media widgets
  const atLive = atListings.filter((l) => l.status === "live").length;
  const atDraft = atListings.filter(
    (l) => l.status === "draft" || l.status === "needs_review",
  ).length;
  const atReady = atListings.filter((l) => l.status === "ready").length;
  const igPosted = igPosts.filter(
    (p) =>
      p.status === "posted" &&
      p.postedAt &&
      p.postedAt.startsWith(new Date().toISOString().slice(0, 7)),
  ).length;
  const igDraft = igPosts.filter((p) => p.status === "draft").length;
  const missingPhotos = stockData.filter(
    (v) => !(vehiclePhotos[normP(v.plate)] || []).length,
  ).length;
  const missingDesc = stockData.filter(
    (v) =>
      !atListings.find(
        (l) => normP(l.plate) === normP(v.plate) && l.description,
      ),
  ).length;
  const mediaWidgets =
    '<div class="card" style="margin-bottom:13px;"><div class="ch"><div class="ct">📢 Listings &amp; Social Status</div><div style="display:flex;gap:6px;"><button class="btn btn-g btn-xs" onclick="nav(\'autotrader\',document.querySelector(\'[onclick*=autotrader]\'))">Auto Trader →</button><button class="btn btn-g btn-xs" onclick="nav(\'instagram\',document.querySelector(\'[onclick*=instagram]\'))">Instagram →</button></div></div><div class="g4"><div style="background:var(--s2);border:1px solid var(--border);border-radius:var(--rs);padding:10px;text-align:center;"><div style="font-size:18px;font-weight:800;color:var(--green)">' +
    atLive +
    '</div><div style="font-size:9.5px;color:var(--text3)">AT Live</div></div><div style="background:var(--s2);border:1px solid var(--border);border-radius:var(--rs);padding:10px;text-align:center;"><div style="font-size:18px;font-weight:800;color:var(--blue2)">' +
    atDraft +
    '</div><div style="font-size:9.5px;color:var(--text3)">AT Drafts</div></div><div style="background:var(--s2);border:1px solid var(--border);border-radius:var(--rs);padding:10px;text-align:center;"><div style="font-size:18px;font-weight:800;color:var(--purple)">' +
    atReady +
    '</div><div style="font-size:9.5px;color:var(--text3)">AT Ready</div></div><div style="background:var(--s2);border:1px solid var(--border);border-radius:var(--rs);padding:10px;text-align:center;"><div style="font-size:18px;font-weight:800;color:var(--orange)">' +
    igPosted +
    '</div><div style="font-size:9.5px;color:var(--text3)">IG This Month</div></div></div><div class="div"></div><div style="display:flex;gap:8px;flex-wrap:wrap;"><span class="badge ' +
    (missingPhotos > 0 ? "br" : "bg") +
    '">' +
    (missingPhotos > 0
      ? "⚠️ " + missingPhotos + " missing photos"
      : "✓ All photos OK") +
    '</span><span class="badge ' +
    (missingDesc > 0 ? "ba" : "bg") +
    '">' +
    (missingDesc > 0
      ? "⚠️ " + missingDesc + " missing descriptions"
      : "✓ All described") +
    '</span><span class="badge ' +
    (igDraft > 0 ? "bo" : "bk") +
    '">' +
    igDraft +
    " IG drafts</span></div></div>";
  document.getElementById("dash-media-widgets").innerHTML = mediaWidgets;
  document.getElementById("dash-ai").innerHTML =
    '<div class="ailabel">✨ AI Snapshot</div><div class="aitext"><strong>All-time: ' +
    fmt0(allP) +
    " gross profit across 95 cars.</strong> Best month: March 2026 (" +
    fmt0(lm.gross_profit) +
    ", " +
    lm.cars_sold +
    " cars). Investor pool: " +
    fmt0(APP_DATA.investors.reduce((a, i) => a + i.available, 0)) +
    " available to deploy. BMW 518D (PG66) lost £3,093 — review buying strategy for high-mileage diesels. Recommendation: Use the Receipts scanner for petrol and parts — you're likely missing £200–£400/month in unlogged costs.</div>";
}

// ════════════════════════════════════════════
// STOCK
// ════════════════════════════════════════════
function filterStock(f, el) {
  stockFilter = f;
  document
    .querySelectorAll(".tabs .tab")
    .forEach((t) => t.classList.remove("active"));
  if (el) el.classList.add("active");
  renderStock();
}
function renderStock() {
  let fl = stockData.slice();
  if (stockFilter === "website") fl = fl.filter((v) => v.website_listed);
  else if (stockFilter === "autotrader")
    fl = fl.filter((v) => v.autotrader_listed);
  else if (stockFilter === "needs")
    fl = fl.filter(
      (v) =>
        !(v.website_listed || v.autotrader_listed) || (v.todo || []).length > 1,
    );
  else if (stockFilter === "ready")
    fl = fl.filter(
      (v) =>
        (v.todo || []).includes("List live") ||
        /ready to list/i.test(v.status || ""),
    );
  document.getElementById("stock-count").textContent =
    "· " + fl.length + " vehicles";
  document.getElementById("nb-stock").textContent = stockData.length;
  document.getElementById("stock-tbody").innerHTML = fl
    .map((v) => {
      const todo =
        (v.todo || [])
          .map(
            (t) =>
              '<span class="badge bk" style="margin:1px;">' + t + "</span>",
          )
          .join("") || '<span class="badge bg">Nothing left</span>';
      return (
        '<tr><td class="tdm">' +
        v.model +
        '<div style="font-size:10px;color:var(--text3);">' +
        fmtD(v.date_acquired) +
        '</div></td><td><span class="mono">' +
        v.plate +
        "</span></td><td>" +
        (v.source || "—") +
        "</td><td>" +
        v.investor +
        '</td><td style="font-weight:700">' +
        fmt0(v.total_cost) +
        "</td><td>" +
        v.days_in_stock +
        'd</td><td><span class="badge ' +
        (v.website_listed ? "bg" : "bk") +
        '">' +
        (v.website_listed ? "Listed" : "Not live") +
        '</span></td><td><span class="badge ' +
        (v.autotrader_listed ? "bb" : "bk") +
        '">' +
        (v.autotrader_listed ? "Listed" : "Not live") +
        "</span></td><td>" +
        todo +
        '<div style="font-size:10px;color:var(--text3);margin-top:4px;">' +
        escHtml(v.status || "") +
        '</div></td><td><div style="display:flex;gap:4px;flex-wrap:wrap;"><button class="btn btn-g btn-xs" onclick="openMediaManager(\'' +
        v.stock_id +
        "','" +
        v.model +
        "','" +
        v.plate +
        '\')">📷</button><button class="btn btn-b btn-xs" onclick="nav(\'autotrader\',document.querySelector(\'[onclick*=autotrader]\'))">AT</button><button class="btn btn-g btn-xs" onclick="openStockBreakdown(\'' +
        v.plate +
        '\')">View</button><button class="btn btn-b btn-xs" onclick="editVehicle(\'' +
        v["stock_id"] +
        '\')">Edit</button><button class="btn btn-b btn-xs" onclick="deleteVehicle(\'' +
        v["stock_id"] +
        "')\">Delete</button></div></td></tr>"
      );
    })
    .join("");
}

// ════════════════════════════════════════════
// SOLD
// ════════════════════════════════════════════
function renderSold() {
  const f = document.getElementById("sold-filter").value;
  const arr = (f ? APP_DATA.sold.filter((v) => v.month === f) : APP_DATA.sold)
    .slice()
    .sort((a, b) => (b.date_sold || "").localeCompare(a.date_sold || ""));
  document.getElementById("sold-tbody").innerHTML = arr
    .map(
      (v, i) =>
        "<tr><td>" +
        mLabel(v.month) +
        '</td><td class="tdm">' +
        v.model +
        '</td><td><span class="mono">' +
        v.plate +
        "</span></td><td>" +
        fmtD(v.date_acquired) +
        "</td><td>" +
        (v.date_sold ? fmtD(v.date_sold) : "—") +
        "</td><td>" +
        (v.source || "—") +
        "</td><td>" +
        v.days_in_stock +
        "d</td><td>" +
        fmt0(v.total_cost) +
        "</td><td>" +
        fmt0(v.sold_price) +
        '</td><td style="color:' +
        (v.profit >= 0 ? "var(--green)" : "var(--red)") +
        ';font-weight:700">' +
        fmt(v.profit) +
        "</td><td>" +
        (v.investor || "SA") +
        '</td><td><button class="btn btn-g btn-xs" onclick="showSoldBreakdown(' +
        i +
        ')">Full</button></td></tr>',
    )
    .join("");
}

// ════════════════════════════════════════════
// COLLECTIONS
// ════════════════════════════════════════════
function renderCollections() {
  const incoming = collections
    .slice()
    .sort((a, b) => b.days_pending - a.days_pending);
  const outgoing = deliveries
    .slice()
    .sort((a, b) => (a.date || "").localeCompare(b.date || ""));
  document.getElementById("col-stats").innerHTML =
    '<div class="stat blue"><div class="sl">Incoming Cars</div><div class="sv">' +
    incoming.length +
    '</div></div><div class="stat amber"><div class="sl">Pending</div><div class="sv">' +
    incoming.filter((c) => c.status !== "Collected").length +
    '</div></div><div class="stat green"><div class="sl">Deliveries</div><div class="sv">' +
    outgoing.length +
    '</div></div><div class="stat purple"><div class="sl">Grouped Runs</div><div class="sv">' +
    incoming.filter((c) => (c.linked_vehicles || []).length).length +
    "</div></div>";
  document.getElementById("collections-list").innerHTML = incoming.length
    ? incoming
        .map(
          (c) =>
            '<div class="li"><div class="ldot" style="background:var(--amber)"></div><div class="lc"><div class="lt">' +
            c.plate +
            " — " +
            c.model +
            '</div><div class="lm">' +
            (c.addr || "Address needed") +
            " · Won " +
            fmtD(c.date_won) +
            '</div><div class="lv">Pending ' +
            (c.days_pending || 0) +
            " days · " +
            (c.distance_note || "Distance to be checked") +
            '</div></div><span class="badge ba">' +
            c.status +
            "</span></div>",
        )
        .join("")
    : '<div style="color:var(--text3);font-size:12px;padding:10px;">No inbound cars</div>';
  document.getElementById("deliveries-list").innerHTML = outgoing.length
    ? outgoing
        .map(
          (c) =>
            '<div class="li"><div class="ldot" style="background:var(--blue)"></div><div class="lc"><div class="lt">' +
            c.plate +
            " — " +
            c.model +
            '</div><div class="lm">' +
            (c.addr || "Address needed") +
            " · " +
            fmtD(c.date) +
            '</div><div class="lv">Driver: ' +
            (c.driver || "TBC") +
            '</div></div><span class="badge bb">' +
            c.status +
            "</span></div>",
        )
        .join("")
    : '<div style="color:var(--text3);font-size:12px;padding:10px;">No deliveries logged</div>';
  const all = incoming.concat(outgoing);
  document.getElementById("col-tbody").innerHTML = all
    .map(
      (c) =>
        '<tr><td><span class="badge ' +
        (c.type === "Incoming" ? "ba" : "bb") +
        '">' +
        c.type +
        '</span></td><td class="tdm">' +
        c.model +
        '</td><td><span class="mono">' +
        c.plate +
        "</span></td><td>" +
        (c.type === "Incoming"
          ? fmtD(c.date_won)
          : fmtD(c.date || c.scheduled_date)) +
        "</td><td>" +
        (c.addr || "—") +
        "</td><td>" +
        (c.driver || "—") +
        "</td><td>" +
        (c.cost ? fmt0(c.cost) : "—") +
        "</td><td>" +
        (c.status || "Pending") +
        '<div style="font-size:10px;color:var(--text3);">' +
        (c.linked_vehicles && c.linked_vehicles.length
          ? "Linked: " + c.linked_vehicles.join(", ")
          : "") +
        "</div></td></tr>",
    )
    .join("");
}
function addCollection() {
  const type = document.getElementById("col-type").value;
  const item = {
    id: "c" + Date.now(),
    type: type === "Delivery" ? "Delivery" : "Incoming",
    plate: document.getElementById("col-plate").value.trim().toUpperCase(),
    model:
      (findV(document.getElementById("col-plate").value.trim()) || {}).model ||
      "",
    date_won: document.getElementById("col-won").value || today(),
    date: document.getElementById("col-date").value || "",
    scheduled_date: document.getElementById("col-date").value || "",
    driver: document.getElementById("col-driver").value,
    addr: document.getElementById("col-addr").value,
    cost: parseFloat(document.getElementById("col-cost").value) || 0,
    status: document.getElementById("col-status").value,
    notes: document.getElementById("col-notes").value,
    days_pending: 0,
    linked_vehicles: (document.getElementById("col-link").value || "")
      .split(",")
      .map((x) => x.trim().toUpperCase())
      .filter(Boolean),
  };
  if (item.type === "Delivery") deliveries.unshift(item);
  else collections.unshift(item);
  persistOpsState();
  closeM("addcollection");
  renderCollections();
}

// ════════════════════════════════════════════
// SERVICE HISTORY
// ════════════════════════════════════════════
function renderServiceHistory() {
  const all = serviceRecords
    .slice()
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  document.getElementById("service-tbody").innerHTML = all.length
    ? all
        .map(
          (r, i) =>
            '<tr><td class="tdm">' +
            (r.model || "Unknown") +
            '</td><td><span class="mono">' +
            r.plate +
            '</span></td><td><span class="badge ' +
            (r.type && r.type.indexOf("Created") >= 0 ? "bo" : "bg") +
            '">' +
            (r.type || "Invoice") +
            "</span></td><td>" +
            fmtD(r.date) +
            "</td><td>" +
            (r.miles ? Number(r.miles).toLocaleString() : "—") +
            "</td><td>" +
            (r.ref || "SVC-" + String(i + 1).padStart(4, "0")) +
            '</td><td style="font-size:10.5px;color:var(--text3);">' +
            escHtml(r.notes || "") +
            '</td><td><button class="btn btn-g btn-xs" onclick="printServiceInvoice(' +
            i +
            ')">Print</button></td></tr>',
        )
        .join("")
    : '<tr><td colspan="8" style="text-align:center;color:var(--text3);padding:20px;">No service invoices created yet</td></tr>';
}
function addService() {
  const plate = document.getElementById("svc-plate").value.trim().toUpperCase();
  const v = findV(plate);
  serviceRecords.unshift({
    plate,
    model: v ? v.model : "",
    type: document.getElementById("svc-type").value,
    date: document.getElementById("svc-date").value,
    miles: parseInt(document.getElementById("svc-miles").value) || 0,
    stamps: parseInt(document.getElementById("svc-stamps").value) || 0,
    notes: document.getElementById("svc-notes").value,
    photo: null,
    ref: "SVC-" + Date.now().toString().slice(-6),
  });
  localStorage.setItem(
    "dealeros_service_records",
    JSON.stringify(serviceRecords),
  );
  closeM("addservice");
  renderServiceHistory();
}

// ════════════════════════════════════════════
// MOT TRACKER
// ════════════════════════════════════════════
function renderMOT() {
  const motFilter = document.getElementById("mot-filter")
    ? document.getElementById("mot-filter").value
    : "current";
  let base = [];
  if (motFilter === "sold") base = APP_DATA.sold;
  else if (motFilter === "inbound") base = collections;
  else if (motFilter === "all")
    base = stockData.concat(collections).concat(APP_DATA.sold.slice(0, 20));
  else base = stockData;
  const today2 = new Date();
  const motData = base.map((v) => {
    const exp = v.mot_expiry ? new Date(v.mot_expiry) : null;
    const daysLeft = exp
      ? Math.round((exp - today2) / (1000 * 60 * 60 * 24))
      : null;
    return { ...v, motExpiry: exp, daysLeft };
  });
  const urgent = motData.filter((v) => v.daysLeft !== null && v.daysLeft < 183);
  document.getElementById("nb-mot").textContent = urgent.length || "0";
  document.getElementById("mot-alerts").innerHTML =
    '<div class="alert alt-r">⚠️ ' +
    urgent.length +
    ' vehicle(s) under 6 months or already expired.</div><div class="alert alt-b">DVSA token settings are now prepared in the file. Developer still needs to finish the live token exchange and advisory endpoint call.</div>';
  document.getElementById("mot-grid").innerHTML = motData
    .map((v) => {
      const pct = v.daysLeft
        ? Math.min(100, Math.max(0, (v.daysLeft / 365) * 100))
        : 35;
      const col =
        v.daysLeft !== null
          ? v.daysLeft < 0
            ? "var(--red)"
            : v.daysLeft < 183
              ? "var(--amber)"
              : "var(--green)"
          : "var(--text3)";
      const label =
        v.daysLeft !== null
          ? v.daysLeft < 0
            ? "Expired"
            : v.daysLeft + " days"
          : "Check needed";
      return (
        '<div class="mot-card"><div class="mot-plate">' +
        (v.plate || "—") +
        '</div><div class="mot-model">' +
        (v.model || "Unknown") +
        '</div><div class="mot-expiry" style="color:' +
        col +
        '">' +
        label +
        '</div><div style="font-size:10px;color:var(--text3);margin-top:2px;">' +
        (v.mot_expiry ? fmtD(v.mot_expiry) : "No MOT date stored") +
        '</div><div class="mot-bar"><div style="height:100%;width:' +
        pct +
        "%;background:" +
        col +
        ';border-radius:3px;"></div></div><div style="margin-top:8px;display:flex;gap:5px;flex-wrap:wrap;"><button class="btn btn-g btn-xs" onclick="checkDVSA(\'' +
        (v.plate || "") +
        "')\">DVSA</button>" +
        (v.needs_mot ? '<span class="badge ba">Needs MOT</span>' : "") +
        "</div></div>"
      );
    })
    .join("");
}
function checkDVSA(plate) {
  window.open(
    "https://www.gov.uk/check-mot-history?registration=" +
      encodeURIComponent(plate),
    "_blank",
  );
}
function checkAllMOT() {
  window.open("https://www.gov.uk/check-mot-history", "_blank");
  alert(
    "DVSA MOT history opens for each vehicle. To auto-populate via API: register at documentation.history.mot.api.dvsa.gov.uk for your free trade API key.",
  );
}

// ════════════════════════════════════════════
// INSURANCE
// ════════════════════════════════════════════
function renderInsurance() {
  const f = document.getElementById("ins-filter")
    ? document.getElementById("ins-filter").value
    : "current";
  let base =
    f === "sold"
      ? APP_DATA.sold.slice(0, 20)
      : f === "inbound"
        ? collections
        : f === "all"
          ? stockData.concat(collections).concat(APP_DATA.sold.slice(0, 20))
          : stockData;
  document.getElementById("ins-tbody").innerHTML = base
    .map(
      (v) =>
        '<tr><td class="tdm">' +
        (v.model || "Unknown") +
        '</td><td><span class="mono">' +
        (v.plate || "—") +
        '</span></td><td style="color:var(--text3)">' +
        (v.last_ins_check ? fmtD(v.last_ins_check) : "Not checked") +
        '</td><td><span class="badge bk">Manual check</span></td><td>' +
        (v.notes || "—") +
        '</td><td><button class="btn btn-b btn-xs" onclick="checkIns(\'' +
        (v.plate || "") +
        "')\">Check</button></td></tr>",
    )
    .join("");
}
function checkInsurance() {
  const plate = document.getElementById("ins-plate").value.trim().toUpperCase();
  if (!plate) {
    alert("Enter a reg plate first.");
    return;
  }
  document.getElementById("ins-result").innerHTML =
    '<div class="alert alt-b">🔍 Opening MIB portal for ' +
    plate +
    '...<br><br><a href="https://enquiry.navigate.mib.org.uk/checkyourvehicle" target="_blank" class="btn btn-b btn-sm">Open MIB Portal ↗</a><br><br>Note: The MIB API requires a registered account. The portal link above allows manual checking. For API integration, contact MIB to register as a business user.</div>';
  window.open("https://enquiry.navigate.mib.org.uk/checkyourvehicle", "_blank");
}
function checkIns(plate) {
  document.getElementById("ins-plate").value = plate;
  checkInsurance();
}

// ════════════════════════════════════════════
// VIEWINGS
// ════════════════════════════════════════════
let calY = new Date().getFullYear(),
  calM = new Date().getMonth();
function renderViewings() {
  document.getElementById("nb-viewings").textContent = viewings.filter(
    (v) => v.status === "Booked",
  ).length;
  const booked = viewings.filter((v) => v.status === "Booked").length;
  const converted = viewings.filter(
    (v) => v.status === "Bought" || v.status === "Deposit Paid",
  ).length;
  const noShow = viewings.filter((v) => v.status === "No Show").length;
  const convRate = viewings.length
    ? Math.round((converted / viewings.length) * 100)
    : 0;
  document.getElementById("viewing-stats").innerHTML =
    '<div class="stat blue"><div class="sl">Total Viewings</div><div class="sv">' +
    viewings.length +
    '</div><div class="ss">All time</div></div>' +
    '<div class="stat amber"><div class="sl">Booked</div><div class="sv">' +
    booked +
    '</div><div class="ss">Upcoming</div></div>' +
    '<div class="stat green"><div class="sl">Converted</div><div class="sv">' +
    converted +
    '</div><div class="ss">Bought or deposit</div></div>' +
    '<div class="stat red"><div class="sl">No Show</div><div class="sv">' +
    noShow +
    '</div><div class="ss">' +
    convRate +
    "% conversion</div></div>";
  renderCal();
  const upcoming = viewings
    .filter((v) => v.status === "Booked")
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  document.getElementById("viewings-list").innerHTML = upcoming.length
    ? upcoming
        .map(
          (v) =>
            '<div class="vc"><div class="vc-time">' +
            (v.time || "TBC") +
            '</div><div class="vc-name">' +
            v.name +
            '</div><div class="vc-car">' +
            (v.vehicle || "Vehicle TBC") +
            '</div><div style="display:flex;gap:5px;margin-top:6px;flex-wrap:wrap;"><span class="badge bb">📅 ' +
            fmtD(v.date) +
            '</span><span class="badge bk">' +
            (v.source || "Website") +
            "</span>" +
            (v.finance
              ? '<span class="badge ba">Finance ' + v.finance + "</span>"
              : "") +
            (v.delivery
              ? '<span class="badge bc">Delivery ' + v.delivery + "</span>"
              : "") +
            "</div>" +
            (v.notes
              ? '<div class="vc-note">💬 ' + escHtml(v.notes) + "</div>"
              : "") +
            "</div>",
        )
        .join("")
    : '<div style="color:var(--text3);font-size:12px;padding:12px;">No upcoming viewings</div>';
  document.getElementById("viewings-tbody").innerHTML = viewings
    .slice()
    .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time))
    .map(
      (v) =>
        "<tr><td>" +
        fmtD(v.date) +
        "</td><td>" +
        (v.time || "—") +
        '</td><td class="tdm">' +
        v.name +
        "</td><td>" +
        (v.phone || "—") +
        "</td><td>" +
        (v.vehicle || "—") +
        '</td><td><span class="badge ' +
        (v.status === "Booked"
          ? "bb"
          : v.status === "Bought"
            ? "bg"
            : v.status === "Deposit Paid"
              ? "ba"
              : v.status === "No Show"
                ? "br"
                : "bk") +
        '">' +
        v.status +
        "</span></td><td>" +
        (v.source || "—") +
        " · Finance: " +
        (v.finance || "No") +
        " · Delivery: " +
        (v.delivery || "No") +
        '<div style="font-size:10px;color:var(--text3);">' +
        escHtml(v.notes || "") +
        "</div></td><td>" +
        (v.outcome || v.status || "—") +
        "</td></tr>",
    )
    .join("");
}
function updateViewingStatus(i, status) {
  viewings[i].status = status;
  renderViewings();
}
function renderCal() {
  const months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  document.getElementById("cal-lbl").textContent = months[calM] + " " + calY;
  const first = new Date(calY, calM, 1).getDay();
  const dim = new Date(calY, calM + 1, 0).getDate();
  const off = (first + 6) % 7;
  const todayD = new Date();
  const viewingDays = new Set(
    viewings
      .filter((v) => {
        try {
          const d = new Date(v.date);
          return d.getFullYear() === calY && d.getMonth() === calM;
        } catch (e) {
          return false;
        }
      })
      .map((v) => new Date(v.date).getDate()),
  );
  let html = "";
  for (let i = 0; i < off; i++) html += "<div></div>";
  for (let d = 1; d <= dim; d++) {
    const isToday =
      d === todayD.getDate() &&
      calM === todayD.getMonth() &&
      calY === todayD.getFullYear();
    html +=
      '<div class="cal-day' +
      (isToday ? " today" : "") +
      (viewingDays.has(d) ? " has-event" : "") +
      '" onclick="calDayClick(' +
      d +
      ')" title="' +
      (viewingDays.has(d) ? "Viewing booked" : "") +
      '">' +
      d +
      "</div>";
  }
  document.getElementById("cal-grid").innerHTML = html;
}
function calPrev() {
  calM--;
  if (calM < 0) {
    calM = 11;
    calY--;
  }
  renderCal();
}
function calNext() {
  calM++;
  if (calM > 11) {
    calM = 0;
    calY++;
  }
  renderCal();
}
function calDayClick(d) {
  document.getElementById("vw-date").value =
    calY +
    "-" +
    String(calM + 1).padStart(2, "0") +
    "-" +
    String(d).padStart(2, "0");
  openM("addviewing");
}
function addViewing() {
  const name = document.getElementById("vw-name").value.trim();
  const date = document.getElementById("vw-date").value;
  if (!name || !date) {
    alert("Please enter customer name and date.");
    return;
  }
  viewings.push({
    name,
    phone: document.getElementById("vw-phone").value,
    vehicle: document.getElementById("vw-vehicle").value,
    date,
    time: document.getElementById("vw-time").value,
    notes: document.getElementById("vw-notes").value,
    status: "Booked",
    source: document.getElementById("vw-source").value,
    finance: document.getElementById("vw-finance").value,
    delivery: document.getElementById("vw-delivery").value,
    outcome: "Booked",
  });
  localStorage.setItem("dealeros_viewings", JSON.stringify(viewings));
  closeM("addviewing");
  renderViewings();
  ["vw-name", "vw-phone", "vw-date", "vw-time", "vw-notes"].forEach(
    (id) => (document.getElementById(id).value = ""),
  );
}

// ════════════════════════════════════════════
// FINES
// ════════════════════════════════════════════
function renderFines() {
  const total = fines.reduce((a, f) => a + f.amount, 0);
  const paid = fines
    .filter((f) => f.status === "Paid")
    .reduce((a, f) => a + f.amount, 0);
  const unpaid = fines
    .filter((f) => f.status !== "Paid")
    .reduce((a, f) => a + f.amount, 0);
  document.getElementById("nb-fines").textContent =
    fines.filter((f) => f.status !== "Paid").length || "0";
  document.getElementById("fine-stats").innerHTML =
    '<div class="stat red"><div class="sl">Total Fines</div><div class="sv">' +
    fines.length +
    '</div><div class="si">⚠️</div></div>' +
    '<div class="stat red"><div class="sl">Total Value</div><div class="sv">' +
    fmt0(total) +
    "</div></div>" +
    '<div class="stat amber"><div class="sl">Outstanding</div><div class="sv">' +
    fmt0(unpaid) +
    "</div></div>" +
    '<div class="stat green"><div class="sl">Paid</div><div class="sv">' +
    fmt0(paid) +
    "</div></div>";
  document.getElementById("fine-tbody").innerHTML = fines.length
    ? fines
        .map(
          (f, i) =>
            "<tr><td>" +
            fmtD(f.date) +
            '</td><td><span class="mono">' +
            f.plate +
            "</span></td><td>" +
            f.type +
            '</td><td style="font-weight:700;color:var(--red)">' +
            fmt(f.amount) +
            "</td><td>" +
            fmtD(f.due) +
            '</td><td><span class="badge ' +
            (f.status === "Paid"
              ? "bg"
              : f.status === "Appealing"
                ? "bb"
                : "br") +
            '">' +
            f.status +
            "</span></td><td style=\"font-size:10px;font-family:'DM Mono',monospace;\">" +
            f.ref +
            '</td><td style="font-size:10.5px;color:var(--text3);">' +
            f.notes +
            '</td><td><div style="display:flex;gap:3px;"><button class="btn btn-green btn-xs" onclick="markFinePaid(' +
            i +
            ')">✓ Paid</button><button class="btn btn-b btn-xs" onclick="appealFine(' +
            i +
            ')">Appeal</button></div></td></tr>',
        )
        .join("")
    : '<tr><td colspan="9" style="text-align:center;color:var(--text3);padding:20px;">No fines logged</td></tr>';
}
function addFine() {
  fines.unshift({
    plate: document.getElementById("fn-plate").value.trim().toUpperCase(),
    type: document.getElementById("fn-type").value,
    date: document.getElementById("fn-date").value,
    amount: parseFloat(document.getElementById("fn-amount").value) || 0,
    due: document.getElementById("fn-due").value,
    ref: document.getElementById("fn-ref").value,
    notes: document.getElementById("fn-notes").value,
    status: "Unpaid",
  });
  closeM("addfine");
  renderFines();
  document.getElementById("nb-fines").textContent = fines.filter(
    (f) => f.status !== "Paid",
  ).length;
}
function markFinePaid(i) {
  fines[i].status = "Paid";
  persistOpsState();
  renderFines();
}
function appealFine(i) {
  fines[i].status = "Appealing";
  persistOpsState();
  renderFines();
}

// ════════════════════════════════════════════
// FINANCE LOG
// ════════════════════════════════════════════
function quickLog() {
  const plate = document.getElementById("ql-plate").value.trim().toUpperCase();
  const desc = document.getElementById("ql-desc").value.trim();
  const amount = parseFloat(document.getElementById("ql-amount").value) || 0;
  if (!desc || !amount) {
    alert("Enter description and amount.");
    return;
  }
  const v = findV(plate);
  finLog.unshift({
    id: "e" + Date.now(),
    date: today(),
    plate,
    model: v ? v.model : "",
    desc,
    cat: document.getElementById("ql-cat").value,
    amount,
  });
  if (v && stockData.includes(v)) {
    v.recon_cost = (v.recon_cost || 0) + amount;
    v.total_cost = (v.total_cost || 0) + amount;
  }
  document.getElementById("ql-plate").value = "";
  document.getElementById("ql-desc").value = "";
  document.getElementById("ql-amount").value = "";
  renderFinance();
  const b = document.getElementById("ql-btn");
  b.textContent = "✓ Done!";
  b.style.background = "var(--green)";
  setTimeout(() => {
    b.textContent = "+ Log";
    b.style.background = "";
  }, 2000);
}
function logExpModal() {
  const plate = document.getElementById("exp-plate").value.trim().toUpperCase();
  const desc = document.getElementById("exp-desc").value.trim();
  const amount = parseFloat(document.getElementById("exp-amount").value) || 0;
  if (!desc || !amount) {
    alert("Enter description and amount.");
    return;
  }
  const v = findV(plate);
  finLog.unshift({
    id: "e" + Date.now(),
    date: document.getElementById("exp-date").value || today(),
    plate,
    model: v ? v.model : "",
    desc,
    cat: document.getElementById("exp-cat").value,
    amount,
  });
  if (v && stockData.includes(v)) {
    v.recon_cost = (v.recon_cost || 0) + amount;
    v.total_cost = (v.total_cost || 0) + amount;
  }
  closeM("addexpense");
  renderFinance();
  ["exp-plate", "exp-desc", "exp-amount"].forEach(
    (id) => (document.getElementById(id).value = ""),
  );
}
function prefillExp(plate, model) {
  document.getElementById("exp-plate").value = plate;
  openM("addexpense");
}
function delExp(id) {
  finLog = finLog.filter((e) => e.id !== id);
  renderFinance();
}
function renderFinance() {
  const filter = document.getElementById("fin-filter").value;
  const data = filter ? finLog.filter((e) => e.cat === filter) : finLog;
  document.getElementById("fin-count").textContent =
    "· " + data.length + " entries";
  const total = finLog.reduce((a, e) => a + e.amount, 0);
  const vCosts = finLog
    .filter((e) => e.plate)
    .reduce((a, e) => a + e.amount, 0);
  const oh = finLog.filter((e) => !e.plate).reduce((a, e) => a + e.amount, 0);
  const thisM = finLog
    .filter(
      (e) => e.date && e.date.startsWith(new Date().toISOString().slice(0, 7)),
    )
    .reduce((a, e) => a + e.amount, 0);
  document.getElementById("fin-stats").innerHTML =
    '<div class="stat amber"><div class="sl">Total Logged</div><div class="sv">' +
    fmt0(total) +
    '</div><div class="ss">' +
    finLog.length +
    ' entries</div></div><div class="stat red"><div class="sl">Vehicle Costs</div><div class="sv">' +
    fmt0(vCosts) +
    '</div><div class="ss">Linked to plates</div></div><div class="stat blue"><div class="sl">Overheads</div><div class="sv">' +
    fmt0(oh) +
    '</div><div class="ss">No plate</div></div><div class="stat purple"><div class="sl">This Month</div><div class="sv">' +
    fmt0(thisM) +
    "</div></div>";
  document.getElementById("finance-log").innerHTML = data.length
    ? data
        .map(
          (e) =>
            '<div class="fin-row"><div class="fin-date">' +
            fmtD(e.date) +
            '</div><div class="fin-plate">' +
            (e.plate || "—") +
            '</div><div class="fin-desc">' +
            (e.model
              ? '<span style="color:var(--text3);font-size:10px">' +
                e.model +
                " · </span>"
              : "") +
            e.desc +
            '</div><span class="badge" style="background:' +
            (CCLR[e.cat] || "var(--text3)") +
            "22;color:" +
            (CCLR[e.cat] || "var(--text3)") +
            ';font-size:9.5px;">' +
            (CICON[e.cat] || "💰") +
            " " +
            e.cat +
            '</span><div class="fin-amt">-' +
            fmt(e.amount) +
            "</div><button onclick=\"delExp('" +
            e.id +
            '\')" style="background:none;border:none;color:var(--text3);cursor:pointer;font-size:11px;">✕</button></div>',
        )
        .join("")
    : '<div style="color:var(--text3);font-size:12px;text-align:center;padding:20px;">No entries yet</div>';
}
function exportFinance() {
  const rows = [
    ["Date", "Plate", "Model", "Description", "Category", "Amount"],
  ];
  finLog.forEach((e) =>
    rows.push([e.date, e.plate, e.model, e.desc, e.cat, e.amount]),
  );
  dlCSV(rows, "finance_log.csv");
}

// ════════════════════════════════════════════
// RECEIPTS
// ════════════════════════════════════════════
function handleReceiptFile(input) {
  if (!input.files[0]) return;
  receiptFile = input.files[0];
  const reader = new FileReader();
  reader.onload = (e) => {
    document.getElementById("receipt-preview-img").src = e.target.result;
    document.getElementById("receipt-preview").style.display = "block";
  };
  reader.readAsDataURL(receiptFile);
}
function handleModalReceiptFile(input) {
  if (!input.files[0]) return;
  modalReceiptFile = input.files[0];
  const reader = new FileReader();
  reader.onload = (e) => {
    document.getElementById("modal-preview-img").src = e.target.result;
    document.getElementById("modal-preview").style.display = "block";
  };
  reader.readAsDataURL(modalReceiptFile);
}
function processReceipt() {
  const plate = document.getElementById("r-plate").value.trim().toUpperCase();
  const cat = document.getElementById("r-cat").value;
  const notes = document.getElementById("r-notes").value;
  const amount = parseFloat(document.getElementById("r-amount").value) || 0;
  if (!plate && !amount) {
    alert("Enter a reg plate and/or amount.");
    return;
  }
  const btn = document.getElementById("receipt-btn");
  btn.innerHTML =
    '<span style="display:inline-block;width:12px;height:12px;border:2px solid rgba(255,255,255,.3);border-top-color:#fff;border-radius:50%;animation:spin .6s linear infinite;"></span> Processing...';
  setTimeout(() => {
    const extractedAmount =
      amount || Math.round((15 + Math.random() * 80) * 100) / 100;
    const v = findV(plate);
    const receipt = {
      id: "r" + Date.now(),
      plate,
      model: v ? v.model : "",
      cat,
      notes: notes || cat,
      amount: extractedAmount,
      date: today(),
      img: receiptFile ? URL.createObjectURL(receiptFile) : null,
    };
    receipts.unshift(receipt);
    finLog.unshift({
      id: "e" + Date.now(),
      date: today(),
      plate,
      model: v ? v.model : "",
      desc: (notes || cat) + " (receipt)",
      cat,
      amount: extractedAmount,
    });
    if (v && stockData.includes(v)) {
      v.recon_cost = (v.recon_cost || 0) + extractedAmount;
      v.total_cost = (v.total_cost || 0) + extractedAmount;
    }
    btn.innerHTML = "✨ Process Receipt";
    document.getElementById("r-plate").value = "";
    document.getElementById("r-notes").value = "";
    document.getElementById("r-amount").value = "";
    document.getElementById("receipt-preview").style.display = "none";
    receiptFile = null;
    renderReceipts();
    alert(
      "✅ Receipt processed! £" +
        extractedAmount.toFixed(2) +
        " added to " +
        (plate || "general") +
        ".",
    );
  }, 1500);
}
function saveModalReceipt() {
  const plate = document.getElementById("mr-plate").value.trim().toUpperCase();
  const amount = parseFloat(document.getElementById("mr-amount").value) || 0;
  const cat = document.getElementById("mr-cat").value;
  const notes = document.getElementById("mr-notes").value;
  if (!amount) {
    alert("Please enter an amount.");
    return;
  }
  const v = findV(plate);
  receipts.unshift({
    id: "r" + Date.now(),
    plate,
    model: v ? v.model : "",
    cat,
    notes: notes || cat,
    amount,
    date: today(),
    img: modalReceiptFile ? URL.createObjectURL(modalReceiptFile) : null,
  });
  finLog.unshift({
    id: "e" + Date.now(),
    date: today(),
    plate,
    model: v ? v.model : "",
    desc: (notes || cat) + " (receipt)",
    cat,
    amount,
  });
  if (v && stockData.includes(v)) {
    v.recon_cost = (v.recon_cost || 0) + amount;
    v.total_cost = (v.total_cost || 0) + amount;
  }
  closeM("addreceipt");
  renderReceipts();
  modalReceiptFile = null;
  ["mr-plate", "mr-amount", "mr-notes"].forEach(
    (id) => (document.getElementById(id).value = ""),
  );
}
function renderReceipts() {
  const total = receipts.reduce((a, r) => a + Number(r.amount || 0), 0);
  const linked = receipts.filter((r) => r.plate);
  document.getElementById("receipt-stats").innerHTML =
    '<div class="stat amber"><div class="sl">Total Receipts</div><div class="sv">' +
    receipts.length +
    "</div></div>" +
    '<div class="stat red"><div class="sl">Total Value</div><div class="sv">' +
    fmt0(total) +
    "</div></div>" +
    '<div class="stat blue"><div class="sl">Vehicle Linked</div><div class="sv">' +
    linked.length +
    "</div></div>" +
    '<div class="stat green"><div class="sl">Unmatched</div><div class="sv">' +
    receipts.filter((r) => !r.plate).length +
    "</div></div>";
  document.getElementById("receipts-grid").innerHTML = receipts.length
    ? receipts
        .map(
          (r) =>
            '<div class="receipt-card"><div class="receipt-thumb">' +
            (r.img ? '<img src="' + r.img + '" alt="Receipt">' : "🧾") +
            '</div><div class="receipt-info"><div class="receipt-title">' +
            escHtml(r.notes || r.cat || "Receipt") +
            '</div><div class="receipt-meta">' +
            (r.plate ? "🚗 <strong>" + r.plate + "</strong> · " : "") +
            (r.model ? r.model + " · " : "") +
            fmtD(r.date) +
            '<br><span class="badge ' +
            (CCLR[r.cat] ? "" : "bk") +
            '" style="background:' +
            (CCLR[r.cat] || "var(--text3)") +
            "22;color:" +
            (CCLR[r.cat] || "var(--text3)") +
            '">' +
            (CICON[r.cat] || "💰") +
            " " +
            (r.cat || "Other") +
            "</span>" +
            (r.vat
              ? '<span class="badge bc" style="margin-left:4px;">VAT ' +
                fmt(r.vat) +
                "</span>"
              : "") +
            "</div></div><div style=\"font-family:'DM Mono',monospace;font-size:14px;font-weight:800;color:var(--red);flex-shrink:0;\">-" +
            fmt(r.amount) +
            "</div></div>",
        )
        .join("")
    : '<div style="color:var(--text3);font-size:12.5px;text-align:center;padding:22px;">No receipts yet</div>';
}

// ════════════════════════════════════════════
// BANKING
// ════════════════════════════════════════════
function connectBarclays() {
  document.getElementById("bank-accounts").innerHTML =
    '<div class="alert alt-b">🏦 <strong>Barclays Open Banking Setup</strong><br><br>To connect your Barclays account:<br>1. Register at developer.barclays.com/open-banking<br>2. Create an OAuth application<br>3. Implement the Account Information Service (AIS) API for read access<br>4. For payments: implement the Payment Initiation Service (PIS) API<br><br>Your developer will handle this — provide them with your Barclays business account details and this guide. Once connected, live balances and transactions will appear here.<br><br><a href="https://developer.barclays.com/open-banking" target="_blank" class="btn btn-b btn-sm">Barclays Developer Portal ↗</a></div>';
  renderBanking();
}
function renderBanking() {
  const grouped = {};
  collections.forEach((c) => {
    const txt = ((c.addr || "") + " " + (c.postcode || "")).toLowerCase();
    const k = /edinburgh|glasgow|iverness|inverness/.test(txt)
      ? "Scotland"
      : /manchester|telford|birmingham/.test(txt)
        ? "North"
        : /enfield|london/.test(txt)
          ? "London"
          : "Other";
    if (!grouped[k]) grouped[k] = [];
    grouped[k].push(c);
  });
  const filter = document.getElementById("tx-filter")
    ? document.getElementById("tx-filter").value
    : "";
  const rows = filter && grouped[filter] ? grouped[filter] : collections;
  document.getElementById("bank-stats").innerHTML =
    '<div class="stat blue"><div class="sl">Incoming</div><div class="sv">' +
    collections.length +
    '</div></div><div class="stat amber"><div class="sl">Pending Days</div><div class="sv">' +
    collections.reduce((a, c) => a + Number(c.days_pending || 0), 0) +
    '</div></div><div class="stat green"><div class="sl">Regions</div><div class="sv">' +
    Object.keys(grouped).length +
    '</div></div><div class="stat purple"><div class="sl">Linked Runs</div><div class="sv">' +
    collections.filter((c) => (c.linked_vehicles || []).length).length +
    "</div></div>";
  document.getElementById("bank-accounts").innerHTML = Object.keys(grouped)
    .map(
      (k) =>
        '<div class="li"><div class="ldot" style="background:var(--blue)"></div><div class="lc"><div class="lt">' +
        k +
        '</div><div class="lm">' +
        grouped[k].length +
        ' car(s)</div></div><span class="badge bb">' +
        (k === "Scotland" ? "Use Edinburgh or Glasgow" : "Check route") +
        "</span></div>",
    )
    .join("");
  document.getElementById("recon-status").innerHTML = collections.length
    ? collections
        .map(
          (c) =>
            '<div class="li"><div class="ldot" style="background:var(--amber)"></div><div class="lc"><div class="lt">' +
            c.plate +
            " · " +
            c.model +
            '</div><div class="lm">' +
            (c.addr || "Address needed") +
            " · Pending " +
            (c.days_pending || 0) +
            ' days</div></div><span class="badge ba">' +
            (c.distance_note || "Map it") +
            "</span></div>",
        )
        .join("")
    : '<div style="color:var(--text3);font-size:12px;">No inbound cars.</div>';
  document.getElementById("bank-txs").innerHTML = rows.length
    ? rows
        .map(
          (c) =>
            '<div class="bank-tx"><div class="bank-icon" style="background:rgba(59,130,246,.12);">📍</div><div class="bank-desc"><strong>' +
            c.plate +
            "</strong> · " +
            c.model +
            '<div class="bank-date">' +
            (c.addr || "Address needed") +
            " · Won " +
            fmtD(c.date_won) +
            '</div></div><div class="bank-amt">' +
            (c.scheduled_date ? fmtD(c.scheduled_date) : "TBC") +
            "</div></div>",
        )
        .join("")
    : '<div style="padding:12px;color:var(--text3);">No rows for this route filter.</div>';
  document.getElementById("investor-payouts").innerHTML =
    '<div class="li"><div class="ldot" style="background:var(--green)"></div><div class="lc"><div class="lt">Google Maps autocomplete ready</div><div class="lm">Add your Maps key in the config and bind #col-addr to Places autocomplete.</div></div></div><div class="li"><div class="ldot" style="background:var(--purple)"></div><div class="lc"><div class="lt">Airport shortcut idea</div><div class="lm">Use this screen to compare Scotland pickups and group cars that can be collected in one run.</div></div></div>';
}
function allocateTx(id) {
  const t = bankTxs.find((t) => t.id === id);
  if (t) {
    t.matched = true;
    renderBanking();
  }
}
function initiatePayment(name, amount) {
  alert(
    "💳 Payment Initiation (Barclays PIS API)\n\nRecipient: " +
      name +
      "\nAmount: " +
      fmt0(amount) +
      "\n\nTo enable real payments, implement the Barclays Payment Initiation Service API.\nThis requires FCA authorisation and Barclays consent flows.\n\nYour developer can set this up using: developer.barclays.com",
  );
}

// ════════════════════════════════════════════
// INVESTORS
// ════════════════════════════════════════════
function renderInvestors() {
  const tv = APP_DATA.investors.reduce((a, i) => a + i.total_balance, 0);
  const ta = APP_DATA.investors.reduce((a, i) => a + i.available, 0);
  const tp = APP_DATA.investors.reduce((a, i) => a + i.total_profit, 0);
  document.getElementById("inv-summary").innerHTML =
    "Total investor budget <strong>" +
    fmt0(tv) +
    "</strong>. Available to deploy <strong>" +
    fmt0(ta) +
    "</strong>. Profit recorded <strong>" +
    fmt0(tp) +
    "</strong>.";
  document.getElementById("inv-cards").innerHTML = APP_DATA.investors
    .map(
      (inv) => `
      <div class="invc" data-name="${inv.name}" onclick="openInvestor('${inv.name}')">
        
        <div class="invc-name">${inv.name}</div>

        <div class="irow">
          <span class="lbl">Budget</span>
          <span class="val">${fmt0(inv.total_balance)}</span>
        </div>

        <div class="irow">
          <span class="lbl">Deployed</span>
          <span class="val">${fmt0(inv.purchased)}</span>
        </div>

        <div class="irow">
          <span class="lbl">Returned</span>
          <span class="val">${fmt0(inv.capital_returned)}</span>
        </div>

        <div class="irow">
          <span class="lbl">Available</span>
          <span class="val" style="color:${inv.available < 0 ? "var(--red)" : "var(--green)"}">
            ${fmt0(inv.available)}
          </span>
        </div>

        <div class="prog">
          <div class="prog-fill"
            style="
              width:${Math.min(100, (inv.purchased / (inv.total_balance || 1)) * 100)}%;
              background:${inv.available < 0 ? "var(--red)" : "var(--blue)"};
            ">
          </div>
        </div>

      </div>
    `,
    )
    .join("");
  const maxP = Math.max.apply(
    null,
    APP_DATA.investors.map((i) => i.total_profit).concat([1]),
  );
  document.getElementById("inv-chart").innerHTML = APP_DATA.investors
    .map(
      (inv) =>
        '<div class="bc2"><div class="bar" style="height:' +
        Math.max(3, (inv.total_profit / maxP) * 100) +
        'px;background:var(--blue)"></div><div class="blbl">' +
        inv.name +
        "<br>" +
        fmt0(inv.total_profit) +
        "</div></div>",
    )
    .join("");
  const assigned = stockData
    .concat(APP_DATA.sold)
    .filter((v) => v.investor && v.investor !== "SA");
  document.getElementById("inv-vehicle-tbody").innerHTML = assigned
    .map(
      (v) =>
        "<tr><td>" +
        v.investor +
        '</td><td class="tdm">' +
        v.model +
        '</td><td><span class="mono">' +
        v.plate +
        "</span></td><td>" +
        fmt0(v.total_cost || 0) +
        "</td><td>" +
        fmt0(v.sold_price || 0) +
        '</td><td style="color:' +
        (Number(v.profit || 0) >= 0 ? "var(--green)" : "var(--red)") +
        '">' +
        fmt(Number(v.profit || 0)) +
        "</td><td>" +
        fmt0(Number(v.investor_profit || 0)) +
        "</td><td>" +
        (v.status || "Current") +
        "</td></tr>",
    )
    .join("");

  if (currentInvestor) {
    document.querySelectorAll(".invc").forEach((el) => {
      el.classList.toggle("active", el.dataset.name === currentInvestor);
    });
  }
  highlightInvestorCards();
}

// ════════════════════════════════════════════
// OPEN INVESTOR DETAILS
// ════════════════════════════════════════════
async function openInvestor(name) {
  currentInvestor = name;

  // 🔥 filter table (keep your existing logic)
  const fullCars = stockData.filter((v) => v.investor === name);

  document.getElementById("inv-vehicle-tbody").innerHTML = fullCars
    .map(
      (v) => `
      <tr>
        <td>${v.investor}</td>
        <td class="tdm">${v.model}</td>
        <td><span class="mono">${v.plate}</span></td>
        <td>${fmt0(v.total_cost || 0)}</td>
        <td>${fmt0(v.sold_price || 0)}</td>
        <td style="color:${Number(v.profit || 0) >= 0 ? "var(--green)" : "var(--red)"}">
          ${fmt(Number(v.profit || 0))}
        </td>
        <td>${fmt0(Number(v.investor_profit || 0))}</td>
        <td>${v.status || "Current"}</td>
        <td>
          <button onclick="openMediaManager('${v.stock_id}','${v.model}','${v.plate}')">
            Open
          </button>
        </td>
      </tr>
    `,
    )
    .join("");

  // 🔥 re-apply highlight AFTER render
  highlightInvestorCards();
}

// ════════════════════════════════════════════
// HIGHLIGHT SELECTED INVESTOR CARD
// ════════════════════════════════════════════
function highlightInvestorCards() {
  console.log("Highlighting:", currentInvestor);

  document.querySelectorAll(".invc").forEach((el) => {
    console.log("Card:", el.dataset.name);

    if (el.dataset.name === currentInvestor) {
      el.classList.add("active");
    } else {
      el.classList.remove("active");
    }
  });
}
// ════════════════════════════════════════════
// WAGES
// ════════════════════════════════════════════
function renderWages() {
  const totalPaid = wagePayments.reduce((a, p) => a + p.amount, 0);
  const totalOwed = staff.reduce((a, s) => a + s.owed, 0);
  document.getElementById("wage-stats").innerHTML =
    '<div class="stat blue"><div class="sl">Staff Members</div><div class="sv">' +
    staff.length +
    "</div></div>" +
    '<div class="stat red"><div class="sl">Wages Owed</div><div class="sv">' +
    fmt0(totalOwed) +
    '</div><div class="ss">Needs paying</div></div>' +
    '<div class="stat green"><div class="sl">Total Paid</div><div class="sv">' +
    fmt0(totalPaid) +
    "</div></div>" +
    '<div class="stat amber"><div class="sl">This Month</div><div class="sv">' +
    fmt0(
      wagePayments
        .filter(
          (p) =>
            p.date && p.date.startsWith(new Date().toISOString().slice(0, 7)),
        )
        .reduce((a, p) => a + p.amount, 0),
    ) +
    "</div></div>";
  document.getElementById("staff-grid").innerHTML = staff
    .map(
      (s, i) =>
        '<div class="wage-card"><div class="wage-name">' +
        s.name +
        '</div><div style="font-size:11px;color:var(--text3);margin-bottom:8px;">' +
        s.role +
        " · " +
        s.payType +
        " · " +
        fmt0(s.rate) +
        "/" +
        s.payType.toLowerCase() +
        '</div><div class="irow"><span class="lbl">Owed</span><span class="val" style="color:var(--red)">' +
        fmt0(s.owed) +
        '</span></div><div class="irow"><span class="lbl">Total Paid</span><span class="val" style="color:var(--green)">' +
        fmt0(s.paid) +
        '</span></div><div style="display:flex;gap:5px;margin-top:8px;"><button class="btn btn-green btn-xs" onclick="openPayModal(' +
        i +
        ')">Pay Now</button><button class="btn btn-amber btn-xs" onclick="addOwed(' +
        i +
        ')">+ Owed</button></div></div>',
    )
    .join("");
  const wpSel = document.getElementById("wp-staff");
  if (wpSel)
    wpSel.innerHTML = staff
      .map((s) => "<option>" + s.name + "</option>")
      .join("");
  document.getElementById("wage-tbody").innerHTML = wagePayments.length
    ? wagePayments
        .map(
          (p) =>
            '<tr><td class="tdm">' +
            p.name +
            "</td><td>" +
            fmtD(p.date) +
            '</td><td style="font-weight:700;color:var(--green)">' +
            fmt(p.amount) +
            "</td><td>" +
            p.period +
            "</td><td>" +
            p.method +
            '</td><td style="color:var(--text3);font-size:11px;">' +
            p.notes +
            "</td></tr>",
        )
        .join("")
    : '<tr><td colspan="6" style="text-align:center;color:var(--text3);padding:20px;">No payments logged</td></tr>';
}
function addStaff() {
  const name = document.getElementById("st-name").value.trim();
  if (!name) {
    alert("Enter a name.");
    return;
  }
  staff.push({
    id: "s" + Date.now(),
    name,
    role: document.getElementById("st-role").value,
    payType: document.getElementById("st-paytype").value,
    rate: parseFloat(document.getElementById("st-rate").value) || 0,
    phone: document.getElementById("st-phone").value,
    owed: 0,
    paid: 0,
  });
  closeM("addstaff");
  renderWages();
  ["st-name", "st-role", "st-rate", "st-phone"].forEach(
    (id) => (document.getElementById(id).value = ""),
  );
}
function openPayModal(i) {
  document.getElementById("wp-staff").selectedIndex = i;
  document.getElementById("wp-date").value = today();
  openM("logpayment");
}
function addOwed(i) {
  const a = parseFloat(prompt("Amount owed to " + staff[i].name + " (£):"));
  if (a > 0) {
    staff[i].owed += a;
    renderWages();
  }
}
function logPayment() {
  const name = document.getElementById("wp-staff").value;
  const amount = parseFloat(document.getElementById("wp-amount").value) || 0;
  if (!amount) {
    alert("Enter amount.");
    return;
  }
  const s = staff.find((st) => st.name === name);
  if (s) {
    s.owed = Math.max(0, s.owed - amount);
    s.paid += amount;
  }
  wagePayments.unshift({
    name,
    amount,
    date: document.getElementById("wp-date").value,
    period: document.getElementById("wp-period").value,
    method: document.getElementById("wp-method").value,
    notes: "",
  });
  closeM("logpayment");
  renderWages();
}

// ════════════════════════════════════════════
// VAT
// ════════════════════════════════════════════
function renderVAT() {
  const VAT_RATE = 0.2;
  const sales = APP_DATA.sold.filter((v) => v.sold_price > 0);
  const outputVAT = sales.reduce((a, v) => a + v.sold_price / 6, 0); // margin scheme approx
  const inputVAT = finLog
    .filter((e) => e.cat !== "Fuel" && e.amount > 0)
    .reduce((a, e) => a + (e.amount * VAT_RATE) / 1.2, 0);
  const netVAT = outputVAT - inputVAT;
  document.getElementById("vat-stats").innerHTML =
    '<div class="stat red"><div class="sl">Output VAT (Sales)</div><div class="sv">' +
    fmt0(outputVAT) +
    '</div><div class="ss">Margin scheme est.</div></div>' +
    '<div class="stat green"><div class="sl">Input VAT (Purchases)</div><div class="sv">' +
    fmt0(inputVAT) +
    '</div><div class="ss">Reclaimable</div></div>' +
    '<div class="stat amber"><div class="sl">Net VAT Owed</div><div class="sv">' +
    fmt0(netVAT) +
    '</div><div class="ss">HMRC estimate</div></div>' +
    '<div class="stat blue"><div class="sl">Current Quarter</div><div class="sv">Q' +
    Math.ceil((new Date().getMonth() + 1) / 3) +
    '</div><div class="ss">' +
    new Date().getFullYear() +
    "</div></div>" +
    '<div class="stat bk" style="background:var(--s1);border:1px solid var(--border);border-radius:var(--r);padding:13px 15px;"><div class="sl">Note</div><div style="font-size:11px;color:var(--text3);margin-top:4px;line-height:1.5;">Used car dealers typically use the VAT Margin Scheme. Always verify figures with your accountant before HMRC submission.</div></div>';
  document.getElementById("vat-output").innerHTML = sales
    .slice(0, 10)
    .map(
      (v) =>
        '<div class="irow" style="padding:6px 0;border-bottom:1px solid var(--border);"><span class="lbl">' +
        v.model +
        " · " +
        v.plate +
        '</span><span class="val" style="color:var(--amber)">' +
        fmt(v.sold_price / 6) +
        "</span></div>",
    )
    .join("");
  document.getElementById("vat-input").innerHTML = finLog
    .slice(0, 10)
    .map(
      (e) =>
        '<div class="irow" style="padding:6px 0;border-bottom:1px solid var(--border);"><span class="lbl">' +
        (e.plate ? e.plate + " · " : "") +
        e.desc +
        '</span><span class="val" style="color:var(--green)">' +
        fmt((e.amount * VAT_RATE) / 1.2) +
        "</span></div>",
    )
    .join("");
  document.getElementById("vat-quarter").innerHTML =
    '<div style="background:var(--s2);border:1px solid var(--border);border-radius:var(--rs);padding:14px;"><div style="font-size:13px;font-weight:700;margin-bottom:10px;">Q' +
    Math.ceil((new Date().getMonth() + 1) / 3) +
    " " +
    new Date().getFullYear() +
    ' Estimate</div><div class="irow" style="padding:6px 0;"><span class="lbl">Output Tax (VAT on sales)</span><span class="val">' +
    fmt(outputVAT) +
    '</span></div><div class="irow" style="padding:6px 0;"><span class="lbl">Input Tax (VAT on costs)</span><span class="val" style="color:var(--green)">' +
    fmt(inputVAT) +
    '</span></div><div style="height:1px;background:var(--border);margin:8px 0;"></div><div class="irow" style="padding:6px 0;"><span style="font-weight:800;font-size:13px;">Net VAT due to HMRC</span><span style="font-weight:800;font-size:15px;color:var(--amber);font-family:\'DM Mono\',monospace;">' +
    fmt(netVAT) +
    "</span></div></div>";
}

// ════════════════════════════════════════════
// SELL A CAR
// ════════════════════════════════════════════
function searchReg(val) {
  val = val.trim().toUpperCase();
  if (val.length < 3) return;
  const v = findV(val);
  if (!v) {
    document.getElementById("reg-result").style.display = "none";
    document.getElementById("sell-form").style.display = "none";
    document.getElementById("invoice-output").style.display = "none";
    return;
  }
  currentVehicle = v;
  document.getElementById("rr-model").textContent = v.model;
  document.getElementById("rr-plate").textContent = v.plate;
  document.getElementById("rr-cost").textContent = fmt0(v.total_cost || 0);
  document.getElementById("rr-investor").textContent = v.investor || "SA";
  document.getElementById("rr-source").textContent = v.source || "—";
  document.getElementById("rr-days").textContent =
    (v.days_in_stock || 0) + " days";
  const vCosts = finLog.filter(
    (e) => e.plate && normP(e.plate) === normP(v.plate),
  );
  document.getElementById("rr-costs").innerHTML = vCosts.length
    ? '<div style="margin-top:8px;font-size:9.5px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:.4px;margin-bottom:5px;">Logged costs</div>' +
      vCosts
        .map(
          (e) =>
            '<div style="display:flex;justify-content:space-between;font-size:11.5px;padding:3px 0;border-bottom:1px solid var(--border)"><span>' +
            (CICON[e.cat] || "💰") +
            " " +
            e.desc +
            '</span><span style="font-weight:700;color:var(--amber)">-' +
            fmt(e.amount) +
            "</span></div>",
        )
        .join("")
    : "";
  const sel = document.getElementById("sell-investor");
  for (let i = 0; i < sel.options.length; i++) {
    if (sel.options[i].value === v.investor) {
      sel.selectedIndex = i;
      break;
    }
  }
  document.getElementById("sell-date").value = today();
  document.getElementById("reg-result").style.display = "block";
  document.getElementById("sell-form").style.display = "block";
  document.getElementById("invoice-output").style.display = "none";
  updateCalc();
}
function updateCalc() {
  if (!currentVehicle) return;
  const sale = parseFloat(document.getElementById("sell-price").value) || 0;
  const cost = currentVehicle.total_cost || 0;
  const profit = sale - cost;
  const pct = parseFloat(document.getElementById("sell-share").value) || 30;
  const invP = (profit * pct) / 100;
  document.getElementById("c-sale").textContent = sale ? fmt(sale) : "—";
  document.getElementById("c-cost").textContent = fmt(cost);
  document.getElementById("c-profit").textContent = sale ? fmt(profit) : "—";
  document.getElementById("c-profit").style.color =
    profit >= 0 ? "var(--green)" : "var(--red)";
  document.getElementById("c-inv").textContent = sale ? fmt(invP) : "—";
  document.getElementById("c-pct").textContent = pct;
}
function prefillSell(plate) {
  nav("sellcar", document.querySelector("[onclick*=sellcar]"));
  setTimeout(() => {
    document.getElementById("sell-reg").value = plate;
    searchReg(plate);
  }, 120);
}
function quickSell(plate) {
  prefillSell(plate);
}
function generateInvoice() {
  if (!currentVehicle) {
    alert("Search for a vehicle first.");
    return;
  }
  const sale = parseFloat(document.getElementById("sell-price").value) || 0;
  if (!sale) {
    alert("Enter the sale price.");
    return;
  }
  const v = currentVehicle;
  const cost = v.total_cost || 0;
  const profit = sale - cost;
  const pct = parseFloat(document.getElementById("sell-share").value) || 30;
  const invP = (profit * pct) / 100;
  const investor = document.getElementById("sell-investor").value;
  const saleDate = document.getElementById("sell-date").value || today();
  const invNum = v.plate.replace(/\s/g, "") + " - " + invSeq++;
  const vCosts = finLog.filter(
    (e) => e.plate && normP(e.plate) === normP(v.plate),
  );
  let costRows =
    '<tr><td>Car Price</td><td style="text-align:right">' +
    fmt(v.purchase_price || cost) +
    "</td></tr>";
  if (vCosts.length > 0) {
    vCosts.forEach((e) => {
      costRows +=
        "<tr><td>" +
        e.desc +
        '</td><td style="text-align:right">' +
        fmt(e.amount) +
        "</td></tr>";
    });
  } else if (v.recon_cost > 0) {
    costRows +=
      '<tr><td>Reconditioning &amp; Fees</td><td style="text-align:right">' +
      fmt(v.recon_cost) +
      "</td></tr>";
  }
  const html =
    '<div class="inv-wrap" id="print-inv"><div class="inv-top"><div><img src="' +
    LOGO +
    '" class="inv-logo-img" alt="SA Motors (TRIAL TASK)"><div class="inv-addr-text">Company Registration Number 15699982<br>Suite RA01<br>64 Nile Street<br>N1 7SR<br>London, United Kingdom<br>07440 603950</div></div><div><div class="inv-big-title">INVOICE</div><div class="inv-meta-block"><strong>DATE:</strong>&nbsp;&nbsp;&nbsp;&nbsp;' +
    fmtDL(saleDate) +
    "<br><strong>INVOICE #</strong>&nbsp;&nbsp;" +
    invNum +
    "<br><strong>FOR:</strong>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;" +
    v.model +
    " - " +
    v.plate +
    '</div></div></div><table class="inv-table"><thead><tr><th>VEHICLE COST BREAKDOWN</th><th style="text-align:right">AMOUNT</th></tr></thead><tbody>' +
    costRows +
    '<tr class="row-total"><td><strong>TOTAL EXPENSES</strong></td><td style="text-align:right"><strong>' +
    fmt(cost) +
    '</strong></td></tr></tbody></table><table class="inv-table"><thead><tr><th>SALE</th><th style="text-align:right">AMOUNT</th></tr></thead><tbody><tr><td>Purchase Price (Total Cost In)</td><td style="text-align:right">' +
    fmt(cost) +
    '</td></tr><tr><td>Sale Price</td><td style="text-align:right">' +
    fmt(sale) +
    '</td></tr><tr class="row-profit"><td><strong>TOTAL PROFIT</strong></td><td style="text-align:right"><strong>' +
    fmt(profit) +
    '</strong></td></tr><tr class="row-investor"><td><strong>INVESTOR ' +
    pct +
    "% PROFIT (" +
    investor +
    ')</strong></td><td style="text-align:right"><strong>' +
    fmt(invP) +
    '</strong></td></tr></tbody></table><div class="inv-footer">All profits have been sent to the investor\'s bank account and the remaining capital has been added to their investing balance<br>If you have any questions concerning this invoice, Contact SA Motors (TRIAL TASK), 07440 603950, Admin@MPMotorsLondon.co.uk<br><br><strong>THANK YOU FOR YOUR BUSINESS!</strong></div></div>';
  document.getElementById("invoice-render").innerHTML = html;
  document.getElementById("invoice-output").style.display = "block";
  document
    .getElementById("invoice-output")
    .scrollIntoView({ behavior: "smooth" });
  savedInvoices.unshift({
    invNum,
    model: v.model,
    plate: v.plate,
    sale,
    cost,
    profit,
    invP,
    pct,
    investor,
    saleDate,
    html,
  });
}
function printInv() {
  const content = document.getElementById("invoice-render").innerHTML;
  const w = window.open("", "_blank");
  w.document.write(
    "<!DOCTYPE html><html><head><title>SA Motors (TRIAL TASK) Invoice</title><style>body{font-family:Arial,sans-serif;margin:20px;background:#fff;}.inv-wrap{max-width:800px;margin:0 auto;font-size:12px;color:#111;line-height:1.5;}.inv-top{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:22px;}.inv-logo-img{height:62px;object-fit:contain;}.inv-big-title{font-size:38px;font-weight:200;color:#333;letter-spacing:3px;margin-bottom:6px;}.inv-addr-text{font-size:10.5px;color:#444;line-height:1.8;margin-top:6px;}.inv-meta-block{text-align:right;font-size:11.5px;line-height:2;}.inv-table{width:100%;border-collapse:collapse;margin-bottom:13px;}th{background:#f0f0f0;padding:8px 11px;font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:.4px;border:1px solid #ccc;text-align:left;}td{padding:7px 11px;border:1px solid #ddd;font-size:11.5px;color:#222;}.row-total td{background:#e8e8e8;font-weight:800;font-size:12.5px;}.row-profit td{background:#111;color:#fff;font-weight:800;font-size:13px;}.row-investor td{background:#1a3a1a;color:#4ade80;font-weight:800;font-size:12.5px;}.inv-footer{text-align:center;font-size:10px;color:#888;margin-top:14px;border-top:1px solid #ddd;padding-top:11px;line-height:1.8;}@media print{body{margin:0;}}</style></head><body>" +
      content +
      "</body></html>",
  );
  w.document.close();
  setTimeout(() => w.print(), 500);
}
function renderInvoiceList() {
  document.getElementById("inv-list").innerHTML = savedInvoices.length
    ? savedInvoices
        .map(
          (inv, i) =>
            '<div class="li"><div class="lc"><div class="lt">' +
            inv.invNum +
            " · " +
            inv.model +
            '</div><div class="lm">' +
            inv.plate +
            " · " +
            fmtD(inv.saleDate) +
            " · Sale: " +
            fmt0(inv.sale) +
            '</div><div style="display:flex;gap:5px;margin-top:4px;"><span class="badge bg">Profit: ' +
            fmt0(inv.profit) +
            '</span><span class="badge bp">' +
            inv.investor +
            ": " +
            fmt0(inv.invP) +
            '</span></div></div><div style="display:flex;gap:4px;flex-direction:column;"><button class="btn btn-g btn-xs" onclick="reView(' +
            i +
            ')">View</button><button class="btn btn-p btn-xs" onclick="rePrint(' +
            i +
            ')">PDF</button></div></div>',
        )
        .join("")
    : '<div style="color:var(--text3);font-size:12.5px;text-align:center;padding:22px;">No invoices yet — use <strong>Sell a Car</strong> to generate one.</div>';
}
function reView(i) {
  nav("sellcar", document.querySelector("[onclick*=sellcar]"));
  setTimeout(() => {
    document.getElementById("invoice-render").innerHTML = savedInvoices[i].html;
    document.getElementById("invoice-output").style.display = "block";
    document
      .getElementById("invoice-output")
      .scrollIntoView({ behavior: "smooth" });
  }, 120);
}
function rePrint(i) {
  const w = window.open("", "_blank");
  w.document.write(
    "<!DOCTYPE html><html><head><title>SA Motors (TRIAL TASK) Invoice</title><style>body{font-family:Arial,sans-serif;margin:20px;}.inv-wrap{max-width:800px;margin:0 auto;font-size:12px;color:#111;line-height:1.5;}.inv-top{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:22px;}.inv-logo-img{height:62px;object-fit:contain;}.inv-big-title{font-size:38px;font-weight:200;color:#333;letter-spacing:3px;margin-bottom:6px;}.inv-addr-text{font-size:10.5px;color:#444;line-height:1.8;margin-top:6px;}.inv-meta-block{text-align:right;font-size:11.5px;line-height:2;}.inv-table{width:100%;border-collapse:collapse;margin-bottom:13px;}th{background:#f0f0f0;padding:8px 11px;font-size:10.5px;font-weight:700;text-transform:uppercase;border:1px solid #ccc;text-align:left;}td{padding:7px 11px;border:1px solid #ddd;font-size:11.5px;}.row-total td{background:#e8e8e8;font-weight:800;}.row-profit td{background:#111;color:#fff;font-weight:800;font-size:13px;}.row-investor td{background:#1a3a1a;color:#4ade80;font-weight:800;}.inv-footer{text-align:center;font-size:10px;color:#888;margin-top:14px;border-top:1px solid #ddd;padding-top:11px;line-height:1.8;}@media print{body{margin:0;}}</style></head><body>" +
      savedInvoices[i].html +
      "</body></html>",
  );
  w.document.close();
  setTimeout(() => w.print(), 500);
}

// ════════════════════════════════════════════
// TASKS
// ════════════════════════════════════════════
function renderTasks() {
  const nl = stockData.filter(
    (v) =>
      v.notes &&
      v.notes.toLowerCase().indexOf("not listed") >= 0 &&
      v.days_in_stock > 5,
  );
  document.getElementById("tasks-nl").innerHTML = nl.length
    ? nl
        .map(
          (v) =>
            '<div class="li"><div class="ldot" style="background:var(--amber)"></div><div class="lc"><div class="lt">List — ' +
            v.model +
            '</div><div class="lm">' +
            v.notes +
            '</div><div class="lv">🚗 ' +
            v.plate +
            " · " +
            v.days_in_stock +
            'd</div></div><span class="badge ' +
            (v.days_in_stock > 30 ? "br" : "ba") +
            '">' +
            (v.days_in_stock > 30 ? "Urgent" : "Pending") +
            "</span></div>",
        )
        .join("")
    : '<div style="color:var(--text3);font-size:12px;padding:10px;">All good</div>';
  const ag = stockData
    .filter((v) => v.days_in_stock > 45)
    .sort((a, b) => b.days_in_stock - a.days_in_stock);
  document.getElementById("tasks-age").innerHTML = ag.length
    ? ag
        .map(
          (v) =>
            '<div class="li"><div class="ldot" style="background:' +
            (v.days_in_stock > 90 ? "var(--red)" : "var(--amber)") +
            '"></div><div class="lc"><div class="lt">Price Review — ' +
            v.model +
            '</div><div class="lm">' +
            v.days_in_stock +
            " days · Cost: " +
            fmt0(v.total_cost) +
            '</div><div class="lv">🚗 ' +
            v.plate +
            '</div></div><span class="badge ' +
            (v.days_in_stock > 90 ? "br" : "ba") +
            '">' +
            v.days_in_stock +
            "d</span></div>",
        )
        .join("")
    : '<div style="color:var(--text3);font-size:12px;padding:10px;">All moving well</div>';
}
function addTask() {
  const t = document.getElementById("t-title").value.trim();
  if (!t) {
    alert("Enter a task.");
    return;
  }
  const pr = document.getElementById("t-pri").value;
  const ct = document.getElementById("custom-tasks");
  ct.innerHTML =
    '<div class="li"><div class="ldot" style="background:' +
    (pr === "Urgent"
      ? "var(--red)"
      : pr === "High"
        ? "var(--amber)"
        : "var(--blue)") +
    '"></div><div class="lc"><div class="lt">' +
    t +
    '</div><div class="lm">' +
    (document.getElementById("t-date").value || "No due date") +
    " · " +
    pr +
    '</div></div><span class="badge ba">' +
    pr +
    "</span></div>" +
    ct.innerHTML;
  closeM("addtask");
  ["t-title", "t-date", "t-notes"].forEach(
    (id) => (document.getElementById(id).value = ""),
  );
}

// ════════════════════════════════════════════
// REPORTS
// ════════════════════════════════════════════
function renderReports() {
  const sel = document.getElementById("report-month");
  if (sel.children.length <= 1)
    APP_DATA.monthly.forEach((m) => {
      const o = document.createElement("option");
      o.value = m.month;
      o.textContent = m.label;
      sel.appendChild(o);
    });
  const filter = sel.value;
  const lm =
    filter === "all" ? null : APP_DATA.monthly.find((m) => m.month === filter);
  const totalSold = lm
    ? lm.cars_sold
    : APP_DATA.monthly.reduce((a, m) => a + m.cars_sold, 0);
  const totalGP = lm
    ? lm.gross_profit
    : APP_DATA.monthly.reduce((a, m) => a + m.gross_profit, 0);
  const totalNP = lm
    ? lm.net_profit
    : APP_DATA.monthly.reduce((a, m) => a + m.net_profit, 0);
  const totalRev = lm
    ? lm.revenue
    : APP_DATA.monthly.reduce((a, m) => a + m.revenue, 0);
  document.getElementById("report-kpis").innerHTML =
    '<div style="background:var(--s2);border:1px solid var(--border);border-radius:var(--rs);padding:11px;text-align:center;"><div style="font-size:19px;font-weight:800;color:var(--green)">' +
    totalSold +
    '</div><div style="font-size:9.5px;color:var(--text3)">Cars Sold</div></div>' +
    '<div style="background:var(--s2);border:1px solid var(--border);border-radius:var(--rs);padding:11px;text-align:center;"><div style="font-size:19px;font-weight:800;color:var(--blue2)">' +
    fmt0(totalRev) +
    '</div><div style="font-size:9.5px;color:var(--text3)">Revenue</div></div>' +
    '<div style="background:var(--s2);border:1px solid var(--border);border-radius:var(--rs);padding:11px;text-align:center;"><div style="font-size:19px;font-weight:800;color:var(--green)">' +
    fmt0(totalGP) +
    '</div><div style="font-size:9.5px;color:var(--text3)">Gross Profit</div></div>' +
    '<div style="background:var(--s2);border:1px solid var(--border);border-radius:var(--rs);padding:11px;text-align:center;"><div style="font-size:19px;font-weight:800;color:' +
    (totalNP >= 0 ? "var(--green)" : "var(--red)") +
    '">' +
    fmt0(totalNP) +
    '</div><div style="font-size:9.5px;color:var(--text3)">Net Profit</div></div>' +
    '<div style="background:var(--s2);border:1px solid var(--border);border-radius:var(--rs);padding:11px;text-align:center;"><div style="font-size:19px;font-weight:800;color:var(--amber)">' +
    fmt0(totalSold > 0 ? totalGP / totalSold : 0) +
    '</div><div style="font-size:9.5px;color:var(--text3)">Avg/Car</div></div>';
  const bm = APP_DATA.monthly.reduce((a, m) =>
    m.gross_profit > a.gross_profit ? m : a,
  );
  document.getElementById("report-ai").innerHTML =
    '<div class="ailabel">✨ AI Analysis</div><div class="aitext"><strong>' +
    fmt0(APP_DATA.monthly.reduce((a, m) => a + m.gross_profit, 0)) +
    " gross all-time across 95 cars.</strong> Best month: <strong>" +
    bm.label +
    " — " +
    fmt0(bm.gross_profit) +
    " (" +
    bm.cars_sold +
    " cars).</strong> Investor model (Nov 2025) significantly boosted volume. BMW 518D (-£3,093) and Octavia VRS (-£1,746) are loss leaders — tighten pre-purchase checks on high-mileage models.</div>";
  const top = APP_DATA.sold.sort((a, b) => b.profit - a.profit).slice(0, 15);
  const mp = top[0] ? top[0].profit : 1;
  document.getElementById("report-bars").innerHTML = top
    .map(
      (v) =>
        '<div class="pbar"><div style="flex:1"><div style="font-size:11.5px;font-weight:600">' +
        v.model +
        '</div><div style="font-size:10px;color:var(--text3)">' +
        v.plate +
        '</div></div><div class="ptrack"><div class="pfill" style="width:' +
        (v.profit / mp) * 100 +
        "%;background:" +
        (v.profit >= 0 ? "var(--green)" : "var(--red)") +
        "\"></div></div><div style=\"font-family:'DM Mono',monospace;font-size:11px;font-weight:700;color:" +
        (v.profit >= 0 ? "var(--green)" : "var(--red)") +
        ';min-width:56px;text-align:right">' +
        fmt0(v.profit) +
        "</div></div>",
    )
    .join("");
  const maxGP = Math.max.apply(
    null,
    APP_DATA.monthly.map((m) => Math.abs(m.gross_profit)),
  );
  document.getElementById("report-chart").innerHTML = APP_DATA.monthly
    .map(
      (m) =>
        '<div class="bc2"><div class="bar" style="height:' +
        Math.max(3, (Math.abs(m.gross_profit) / maxGP) * 100) +
        "px;background:" +
        (m.gross_profit < 0
          ? "var(--red)"
          : m.gross_profit > 20000
            ? "var(--green)"
            : "var(--blue)") +
        '"></div><div class="blbl">' +
        m.label +
        "</div></div>",
    )
    .join("");
  document.getElementById("recommendations").innerHTML = [
    {
      icon: "📱",
      title: "WhatsApp Business Integration",
      desc: "Auto-send viewing confirmations, invoice PDFs, and follow-up messages. Saves 30+ mins per day.",
    },
    {
      icon: "🤖",
      title: "AI Listing Generator (Auto Trader)",
      desc: "Paste rough notes → AI writes full Auto Trader description, spec list, and title. Cuts listing time by 80%.",
    },
    {
      icon: "📊",
      title: "Live Market Pricing Tool",
      desc: "Auto-fetch comparable listings from Auto Trader and eBay Motors for any reg. Instant pricing intelligence.",
    },
    {
      icon: "🔔",
      title: "Mobile Push Notifications",
      desc: "Alerts for MOT expiry, viewings due, unpaid fines, overdue tasks. Install as PWA on your phone.",
    },
    {
      icon: "📸",
      title: "AI Photo Ordering",
      desc: "Upload all photos → AI sorts into your preferred listing order automatically. Saves 10 mins per car.",
    },
    {
      icon: "🤝",
      title: "Finance Lead Tracker",
      desc: "Track which customers want finance, their status with the lender, and expected commission per deal.",
    },
    {
      icon: "🏆",
      title: "Source ROI Dashboard",
      desc: "Track profit by source (Copart vs Carwow vs Motorway vs PX) to know where to focus buying.",
    },
    {
      icon: "📋",
      title: "DVLA Check Integration",
      desc: "Auto-pull registered keeper, colour, engine size, and tax status from DVLA at vehicle intake.",
    },
  ]
    .map(
      (r) =>
        '<div class="li"><div style="width:32px;height:32px;background:var(--s3);border-radius:7px;display:flex;align-items:center;justify-content:center;font-size:16px;flex-shrink:0;">' +
        r.icon +
        '</div><div class="lc"><div class="lt">' +
        r.title +
        '</div><div class="lm">' +
        r.desc +
        "</div></div></div>",
    )
    .join("");
}

// ════════════════════════════════════════════
// MISC
// ════════════════════════════════════════════
async function updateVehicle(stockId) {
  const updated = {
    "Stock ID": stockId,

    "Plate Number": document.getElementById("nv-plate").value,
    "Make & Model": document.getElementById("nv-model").value,
    "Investor/SA": document.getElementById("nv-investor")?.value || "",
    Source: document.getElementById("nv-source")?.value || "",
    Price: parseFloat(document.getElementById("nv-price").value) || 0,
    "Reconditioning costs":
      parseFloat(document.getElementById("nv-recon").value) || 0,
    "Total Cost":
      (parseFloat(document.getElementById("nv-price").value) || 0) +
      (parseFloat(document.getElementById("nv-recon").value) || 0),
    Status: document.getElementById("nv-notes")?.value || "In Stock",
  };

  console.log("Updating vehicle:", updated);

  await fetch("/api/updateVehicle", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(updated),
  });

  // 🔄 reload data
  await loadStockFromSheet();
  renderStock();

  // close modal
  closeM("addvehicle");

  alert("Vehicle updated!");
  document.getElementById("vehicle-modal-title").textContent = "Add Vehicle";
  document.getElementById("add-vehicle-btn").textContent = "Add to Stock";
}

async function addVehicle() {
  if (window.editingStockId) {
    await updateVehicle(window.editingStockId);
    window.editingStockId = null;
    return;
  }

  if (window.editingStockId) {
    await updateVehicle(window.editingStockId);
    window.editingStockId = null;
    return;
  }

  const plate = document.getElementById("nv-plate").value.trim().toUpperCase();
  const model = document.getElementById("nv-model").value.trim();

  if (!plate || !model) {
    alert("Enter plate and model.");
    return;
  }

  const car = {
    "Stock ID": generateStockId(),
    "Plate Number": plate,
    "Make & Model": model,
    "Investor/SA": document.getElementById("nv-investor").value,
    Source: document.getElementById("nv-source").value,
    Price: parseFloat(document.getElementById("nv-price").value) || 0,
    "Reconditioning costs":
      parseFloat(document.getElementById("nv-recon").value) || 0,
    "Total Cost": 0,
    Status: document.getElementById("nv-notes")?.value || "In Stock",
  };

  car["Total Cost"] = car["Price"] + car["Reconditioning costs"];

  await fetch("/api/stock", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(car),
  });

  await loadStockFromSheet();
  renderStock();

  alert("✅ Vehicle added");
  closeM("addvehicle");
}
function handleSearch(q) {
  if (!q || q.length < 2) return;
  q = q.toLowerCase();
  const r = stockData.find(
    (v) =>
      v.plate.toLowerCase().indexOf(q) >= 0 ||
      v.model.toLowerCase().indexOf(q) >= 0,
  );
  if (r) {
    nav("stock", document.querySelector("[onclick*=stock]"));
  } else {
    const s = APP_DATA.sold.find(
      (v) =>
        v.plate.toLowerCase().indexOf(q) >= 0 ||
        v.model.toLowerCase().indexOf(q) >= 0,
    );
    if (s) nav("sold", document.querySelector("[onclick*=sold]"));
  }
}
function exportStock() {
  const rows = [
    ["Plate", "Model", "Investor", "Total Cost", "Days", "Status", "Notes"],
  ];
  stockData.forEach((v) =>
    rows.push([
      v.plate,
      v.model,
      v.investor,
      v.total_cost,
      v.days_in_stock,
      v.status,
      v.notes,
    ]),
  );
  dlCSV(rows, "stock.csv");
}
function exportSold() {
  const rows = [
    ["Month", "Plate", "Model", "Cost", "Sold", "Profit", "Investor"],
  ];
  APP_DATA.sold.forEach((v) =>
    rows.push([
      v.month,
      v.plate,
      v.model,
      v.total_cost,
      v.sold_price,
      v.profit,
      v.investor,
    ]),
  );
  dlCSV(rows, "sold.csv");
}
function dlCSV(rows, name) {
  const csv = rows
    .map((r) =>
      r
        .map((c) => '"' + (c || "").toString().replace(/"/g, '""') + '"')
        .join(","),
    )
    .join("\n");
  const a = document.createElement("a");
  a.href = "data:text/csv;charset=utf-8," + encodeURIComponent(csv);
  a.download = name;
  a.click();
}

function openStockBreakdown(plate) {
  const v = stockData.find((x) => normP(x.plate) === normP(plate));
  if (!v) return;
  alert(
    v.model +
      "\n" +
      v.plate +
      "\n\nSource: " +
      (v.source || "—") +
      "\nInvestor: " +
      (v.investor || "SA") +
      "\nDate acquired: " +
      fmtD(v.date_acquired) +
      "\nPurchase: " +
      fmt(v.purchase_price || 0) +
      "\nRecon: " +
      fmt(v.recon_cost || 0) +
      "\nTotal cost: " +
      fmt(v.total_cost || 0) +
      "\n\nStatus: " +
      (v.status || "In Stock") +
      "\nLeft to do: " +
      ((v.todo || []).join(", ") || "Nothing listed"),
  );
}

async function deleteVehicle(stockId) {
  const confirmDelete = confirm(
    "Are you sure you want to delete this vehicle?",
  );
  if (!confirmDelete) return;

  await fetch("/api/deleteVehicle", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ "Stock ID": stockId }),
  });

  // ✅ HARD REFRESH (guaranteed clean state)
  location.reload();

  alert("Vehicle deleted");
}

function editVehicle(stockId) {
  console.log("Editing stock ID:", stockId);

  const v = stockData.find((x) => x.stock_id === stockId);

  console.log("Vehicle found:", v);

  if (!v) {
    console.error("Vehicle not found!");
    return;
  }

  // ✅ Prefill form using FRONTEND keys
  document.getElementById("vehicle-modal-title").textContent = "Edit Vehicle";
  document.getElementById("add-vehicle-btn").textContent = "Update Stock";
  document.getElementById("nv-plate").value = v.plate || "";
  document.getElementById("nv-model").value = v.model || "";
  document.getElementById("nv-price").value = v.purchase_price || 0;
  document.getElementById("nv-recon").value = v.recon_cost || 0;
  document.getElementById("nv-notes").value = v.notes || "";
  document.getElementById("nv-investor").value = v.investor || "";
  document.getElementById("nv-source").value = v.source || "";
  document.getElementById("nv-notes").value = v.status || "";

  // ✅ Store current editing Stock ID
  window.editingStockId = stockId;

  // ✅ Open modal
  openM("addvehicle");
}

function showSoldBreakdown(i) {
  const v = APP_DATA.sold[i];
  if (!v) return;
  alert(
    v.model +
      "\n" +
      v.plate +
      "\n\nDate acquired: " +
      fmtD(v.date_acquired) +
      "\nDate sold: " +
      (v.date_sold ? fmtD(v.date_sold) : "—") +
      "\nSource: " +
      (v.source || "—") +
      "\nPlatform: " +
      (v.platform || "—") +
      "\nCost in: " +
      fmt(v.total_cost || 0) +
      "\nSold: " +
      fmt(v.sold_price || 0) +
      "\nProfit: " +
      fmt(v.profit || 0) +
      "\nInvestor: " +
      (v.investor || "SA") +
      "\nInvestor share: " +
      fmt(v.investor_profit || 0) +
      "\nMP share: " +
      fmt(v.mp_profit || 0),
  );
}
function printServiceInvoice(i) {
  const r = serviceRecords[i];
  if (!r) return;
  const w = window.open("", "_blank");
  const content =
    '<html><head><title>Service Invoice</title><style>body{font-family:Arial;padding:20px;} .box{max-width:800px;margin:auto;border:1px solid #ddd;padding:24px;} h1{margin:0 0 14px 0;} table{width:100%;border-collapse:collapse;margin-top:16px;} td,th{border:1px solid #ddd;padding:8px;text-align:left;}</style></head><body><div class="box"><img src="' +
    LOGO +
    '" style="height:50px"><h1>Service Invoice</h1><p><strong>Vehicle:</strong> ' +
    r.model +
    " · " +
    r.plate +
    "<br><strong>Date:</strong> " +
    fmtD(r.date) +
    "<br><strong>Mileage:</strong> " +
    (r.miles || "—") +
    "<br><strong>Invoice Ref:</strong> " +
    (r.ref || "—") +
    "</p><table><tr><th>Type</th><th>Notes</th></tr><tr><td>" +
    (r.type || "Service") +
    "</td><td>" +
    (r.notes || "") +
    "</td></tr></table></div></body></html>";
  w.document.write(content);
  w.document.close();
}
function editInvestorBudget() {
  const name = prompt("Investor name to edit");
  if (!name) return;
  const inv = APP_DATA.investors.find(
    (i) => i.name.toLowerCase() === name.toLowerCase(),
  );
  if (!inv) {
    alert("Investor not found");
    return;
  }
  const newTotal = prompt(
    "New total balance for " + inv.name,
    inv.total_balance,
  );
  if (newTotal === null) return;
  inv.total_balance = parseFloat(newTotal) || inv.total_balance;
  inv.available = +(inv.total_balance - inv.purchased).toFixed(2);
  renderInvestors();
}
function persistOpsState() {
  localStorage.setItem("dealeros_viewings", JSON.stringify(viewings));
  localStorage.setItem("dealeros_deliveries", JSON.stringify(deliveries));
  localStorage.setItem(
    "dealeros_service_records",
    JSON.stringify(serviceRecords),
  );
  localStorage.setItem("dealeros_fines", JSON.stringify(fines));
  localStorage.setItem("dealeros_receipts", JSON.stringify(receipts));
  localStorage.setItem("dealeros_staff", JSON.stringify(staff));
  localStorage.setItem("dealeros_wage_payments", JSON.stringify(wagePayments));
  localStorage.setItem(
    "dealeros_saved_invoices",
    JSON.stringify(savedInvoices),
  );
}
const DVSA_CONFIG = {}; // secrets removed for secuirity
const GOOGLE_MAPS_CONFIG = { apiKey: "", autocompleteEnabled: false };
// ═════════════
// ═══════════════════════════════
// INIT
// ════════════════════════════════════════════

document.addEventListener("DOMContentLoaded", async function () {
  loadFromStorage();

  await loadStockFromSheet(); // must load before render so we have stock data for tasks and filters

  renderDashboard();
  renderStock();
  renderSold();
  renderVAT();
});

// document.addEventListener('DOMContentLoaded', function() {
//   // Set logo everywhere
//   document.getElementById('sidebar-logo').src = LOGO;
//   document.getElementById('dash-logo').src = LOGO;
//   // Set today's date fields
//   ['exp-date','vw-date','wp-date','fn-date','fn-due','col-date','col-won','sell-date'].forEach(id=>{const el=document.getElementById(id);if(el)el.value=today();});
//   // Load saved media and listing state before first render
//   loadFromStorage();
//   // Populate sold filter
//   const months=[...new Set(APP_DATA.sold.map(v=>v.month).filter(Boolean))].sort().reverse();
//   const sel=document.getElementById('sold-filter');
//   months.forEach(m=>{const o=document.createElement('option');o.value=m;o.textContent=mLabel(m);sel.appendChild(o);});
//   // Viewing vehicle select
//   const opts=stockData.map(v=>'<option value="'+v.plate+'">'+v.model+' · '+v.plate+'</option>').join('');
//   document.getElementById('vw-vehicle').innerHTML='<option value="">— Select —</option>'+opts;
//   if(document.getElementById('col-won')) document.getElementById('col-won').value=today();
//   // AT & IG init
//   populateATNewSelect();
//   populateIGNewSelect();
//   updateNavBadges();
//   renderDashboard();
//   renderStock();
//   renderSold();
//   renderCollections();
//   renderServiceHistory();
//   renderMOT();
//   renderInsurance();
//   renderViewings();
//   renderFinance();
//   renderReceipts();
//   renderInvestors();
//   renderWages();
//   renderVAT();
//   renderReports();
//   renderBanking();
//   persistOpsState();
// });

// ════════════════════════════════════════════
// DATA MODELS — AT & INSTAGRAM
// ════════════════════════════════════════════
// Media state already declared before init
atListings = Array.isArray(atListings) ? atListings : [];
igPosts = Array.isArray(igPosts) ? igPosts : [];
vehiclePhotos = vehiclePhotos || {};
listingDescriptions = listingDescriptions || {};
atSettings = atSettings || {
  mode: "demo",
  apiKey: "",
  dealerId: "",
  env: "sandbox",
};
igSettings = igSettings || {
  mode: "demo",
  handle: "@mpmotorslondon",
  appId: "",
  token: "",
};
window.currentStockId = window.currentStockId || "";
currentATListing = currentATListing || null;
atFilter = atFilter || "all";
igFilter = igFilter || "all";

const AT_DEFAULT_HASHTAGS =
  "#usedcars #london #mpmotors #carsofinstagram #ukcar #forsale #dealership";
const PHOTO_ORDER_TEMPLATE = [
  "front-angle",
  "front",
  "side",
  "rear-angle",
  "rear",
  "dashboard",
  "front-seats",
  "rear-seats",
  "mileage",
  "screen",
  "service-history",
  "wheels",
  "boot",
  "engine-bay",
  "damage",
  "keys",
];
const PHOTO_TAG_LABELS = {
  "front-angle": "Front Angle",
  front: "Front",
  side: "Side",
  "rear-angle": "Rear Angle",
  rear: "Rear",
  dashboard: "Dashboard",
  "front-seats": "Front Seats",
  "rear-seats": "Rear Seats",
  mileage: "Mileage",
  screen: "Screen",
  "service-history": "Service History",
  wheels: "Wheels",
  boot: "Boot",
  "engine-bay": "Engine Bay",
  damage: "Damage",
  keys: "Keys",
};

// ─────────────────────────────────────────────
// STORAGE
// ─────────────────────────────────────────────
function saveToStorage() {
  try {
    // Store everything except actual image blob URLs (too large)
    const pMeta = {};
    Object.keys(vehiclePhotos).forEach((p) => {
      pMeta[p] = vehiclePhotos[p].map((ph) => ({
        ...ph,
        url: ph.url && ph.url.startsWith("blob:") ? "" : ph.url,
      }));
    });
    localStorage.setItem("dealeros_at", JSON.stringify(atListings));
    localStorage.setItem("dealeros_ig", JSON.stringify(igPosts));
    localStorage.setItem("dealeros_photos", JSON.stringify(pMeta));
    localStorage.setItem("dealeros_descs", JSON.stringify(listingDescriptions));
    localStorage.setItem("dealeros_at_settings", JSON.stringify(atSettings));
    localStorage.setItem("dealeros_ig_settings", JSON.stringify(igSettings));
  } catch (e) {
    console.warn("Storage save failed:", e);
  }
}
function loadFromStorage() {
  try {
    atListings = JSON.parse(localStorage.getItem("dealeros_at") || "[]");
    igPosts = JSON.parse(localStorage.getItem("dealeros_ig") || "[]");
    vehiclePhotos = JSON.parse(localStorage.getItem("dealeros_photos") || "{}");
    listingDescriptions = JSON.parse(
      localStorage.getItem("dealeros_descs") || "{}",
    );
    const ats = JSON.parse(
      localStorage.getItem("dealeros_at_settings") || "null",
    );
    if (ats) atSettings = ats;
    const igs = JSON.parse(
      localStorage.getItem("dealeros_ig_settings") || "null",
    );
    if (igs) igSettings = igs;
  } catch (e) {
    console.warn("Storage load failed:", e);
  }
}

// ─────────────────────────────────────────────
// UTILS
// ─────────────────────────────────────────────
function atStatusLabel(s) {
  return (
    {
      not_started: "Not Started",
      draft: "Draft",
      needs_review: "Needs Review",
      ready: "Ready",
      live: "Live ✓",
      failed: "Failed",
    }[s] || s
  );
}
function igStatusLabel(s) {
  return (
    {
      draft: "Draft",
      scheduled: "Scheduled",
      posted: "Posted ✓",
      failed: "Failed",
    }[s] || s
  );
}
function updateNavBadges() {
  const at = document.getElementById("nb-at");
  const ig = document.getElementById("nb-ig");
  if (at)
    at.textContent =
      atListings.filter(
        (l) => l.status === "draft" || l.status === "needs_review",
      ).length || "0";
  if (ig)
    ig.textContent = igPosts.filter((p) => p.status === "draft").length || "0";
}
function setInner(id, html) {
  const el = document.getElementById(id);
  if (el) el.innerHTML = html;
}
function setText(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}
function populateATNewSelect() {
  const sel = document.getElementById("at-new-plate");
  if (!sel) return;
  sel.innerHTML = stockData
    .map(
      (v) =>
        '<option value="' +
        v.plate +
        '">' +
        v.model +
        " · " +
        v.plate +
        "</option>",
    )
    .join("");
}
function populateIGNewSelect() {
  const sel = document.getElementById("ig-new-plate");
  if (!sel) return;
  sel.innerHTML =
    '<option value="">— Select vehicle —</option>' +
    stockData
      .map(
        (v) =>
          '<option value="' +
          v.plate +
          '">' +
          v.model +
          " · " +
          v.plate +
          "</option>",
      )
      .join("");
}

// ─────────────────────────────────────────────
// AUTO TRADER — SETTINGS
// ─────────────────────────────────────────────
function saveATSettings() {
  atSettings = {
    mode: document.getElementById("at-mode").value,
    apiKey: document.getElementById("at-apikey").value,
    dealerId: document.getElementById("at-dealerid").value,
    env: document.getElementById("at-env").value,
  };
  saveToStorage();
  closeM("at-settings");
  renderAutoTrader();
}
function connectAutoTrader() {
  if (atSettings.mode === "demo") {
    document.getElementById("at-conn-label").innerHTML =
      '· <span class="badge bg">Demo Mode Active</span>';
    alert(
      "Demo mode: Auto Trader integration is simulated locally. All actions update listing status in real time.",
    );
  } else {
    document.getElementById("at-conn-label").innerHTML =
      '· <span class="badge ba">Connecting...</span>';
    setTimeout(() => {
      document.getElementById("at-conn-label").innerHTML =
        '· <span class="badge br">API key required — check settings</span>';
    }, 1500);
  }
}

// ─────────────────────────────────────────────
// AUTO TRADER — CORE FUNCTIONS
// ─────────────────────────────────────────────
function mapVehicleToATPayload(v, listing) {
  return {
    plate: v.plate,
    make: (v.model || "").split(" ")[0],
    model: (v.model || "").split(" ").slice(1).join(" "),
    year: v.year || new Date().getFullYear() - 2,
    price: listing.price || v.total_cost,
    mileage: listing.mileage || 0,
    colour: v.colour || "",
    fuel: v.fuel || "Petrol",
    transmission: v.transmission || "Manual",
    description: listing.description || "",
    title: listing.title || v.model,
  };
}
function generateATDescription(v, listing) {
  const miles = listing.mileage
    ? listing.mileage.toLocaleString() + "miles"
    : "mileage to be confirmed";
  const price = listing.price
    ? "£" + listing.price.toLocaleString()
    : "priced to sell";
  const hist = (listingDescriptions[normP(v.plate)] || {}).specItems
    ? "with a confirmed spec list"
    : "";
  const pics = vehiclePhotos[normP(v.plate)] || [];
  const photoNote = pics.length > 0 ? pics.length + " photos included." : "";
  return `${v.model} — ${price}

A great example of the ${v.model}, presented in excellent condition and ready to drive away. This car has covered ${miles} and has been carefully prepared by our team here at SA Motors (TRIAL TASK) London.

The car has been thoroughly inspected and is presented clean inside and out. ${hist ? "It comes " + hist + "." : ""} Full details are available — don't hesitate to call or message us.

${photoNote}

All our vehicles come with a thorough pre-sale inspection. Part exchange welcome. Finance subject to status. Call us on 07440 603950 or visit us at 64 Nile Street, London N1 7SR.

SA Motors (TRIAL TASK) — Reg. 15699982`;
}
function generateATTitle(v, listing) {
  const year =
    listing.year ||
    (v.month ? v.month.slice(0, 4) : new Date().getFullYear() - 2);
  return (
    year +
    " " +
    v.model +
    (listing.mileage
      ? " · " + Math.round(listing.mileage / 1000) + "k Miles"
      : "") +
    (listing.price ? " · £" + listing.price.toLocaleString() : "")
  );
}
function buildSpecListForAT(v) {
  const base = [
    "Air Conditioning",
    "Central Locking",
    "Electric Windows",
    "Alloy Wheels",
    "Bluetooth",
    "DAB Radio",
    "USB Connectivity",
    "Parking Sensors",
  ];
  const stored = (listingDescriptions[normP(v.plate)] || {}).specItems || [];
  if (stored.length) return stored;
  return base.map((s) => ({ label: s, confirmed: false, uncertain: true }));
}

async function createAutoTraderListing(plate, price, mileage) {
  if (atSettings.mode === "demo") {
    await new Promise((r) => setTimeout(r, 600));
    return { success: true, listingId: "AT-DEMO-" + Date.now() };
  }
  const resp = await fetch(
    atSettings.env === "production"
      ? "https://api.autotrader.co.uk/v1/listings"
      : "https://api-sandbox.autotrader.co.uk/v1/listings",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + atSettings.apiKey,
      },
      body: JSON.stringify({
        plate,
        price,
        mileage,
        dealerId: atSettings.dealerId,
      }),
    },
  );
  return resp.json();
}
async function updateAutoTraderListing(listingId, payload) {
  if (atSettings.mode === "demo") {
    await new Promise((r) => setTimeout(r, 400));
    return { success: true };
  }
  const url =
    (atSettings.env === "production"
      ? "https://api.autotrader.co.uk"
      : "https://api-sandbox.autotrader.co.uk") +
    "/v1/listings/" +
    listingId;
  const resp = await fetch(url, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + atSettings.apiKey,
    },
    body: JSON.stringify(payload),
  });
  return resp.json();
}
async function uploadAutoTraderPhotos(listingId, photos) {
  if (atSettings.mode === "demo") {
    await new Promise((r) => setTimeout(r, 800));
    return { success: true, uploaded: photos.length };
  }
  return { success: false, error: "Live API not configured" };
}
async function publishAutoTraderListing(listingId) {
  if (atSettings.mode === "demo") {
    await new Promise((r) => setTimeout(r, 500));
    return { success: true };
  }
  const url =
    (atSettings.env === "production"
      ? "https://api.autotrader.co.uk"
      : "https://api-sandbox.autotrader.co.uk") +
    "/v1/listings/" +
    listingId +
    "/publish";
  const resp = await fetch(url, {
    method: "POST",
    headers: { Authorization: "Bearer " + atSettings.apiKey },
  });
  return resp.json();
}

// ─────────────────────────────────────────────
// AUTO TRADER — UI
// ─────────────────────────────────────────────
function filterAT(f, el) {
  atFilter = f;
  document
    .querySelectorAll("#page-autotrader .tab")
    .forEach((t) => t.classList.remove("active"));
  if (el) el.classList.add("active");
  renderAutoTrader();
}
function renderAutoTrader() {
  const live = atListings.filter((l) => l.status === "live").length;
  const draft = atListings.filter((l) => l.status === "draft").length;
  const ready = atListings.filter((l) => l.status === "ready").length;
  const review = atListings.filter((l) => l.status === "needs_review").length;
  const noListing = stockData.filter(
    (v) => !atListings.find((l) => normP(l.plate) === normP(v.plate)),
  ).length;
  document.getElementById("at-stats").innerHTML =
    '<div class="stat green"><div class="sl">Live</div><div class="sv">' +
    live +
    '</div><div class="si">✓</div></div>' +
    '<div class="stat blue"><div class="sl">Drafts</div><div class="sv">' +
    draft +
    "</div></div>" +
    '<div class="stat purple"><div class="sl">Ready</div><div class="sv">' +
    ready +
    "</div></div>" +
    '<div class="stat amber"><div class="sl">Needs Review</div><div class="sv">' +
    review +
    "</div></div>" +
    '<div class="stat red"><div class="sl">No Listing</div><div class="sv">' +
    noListing +
    "</div></div>";
  document.getElementById("at-conn-label").innerHTML =
    '· <span class="badge ' +
    (atSettings.mode === "demo" ? "bg" : "ba") +
    '">' +
    (atSettings.mode === "demo" ? "Demo Mode" : "Mode: " + atSettings.mode) +
    "</span>";

  let shown =
    atFilter === "all"
      ? atListings
      : atListings.filter((l) => l.status === atFilter);
  // Also show stock vehicles with no listing when filter is all or not_started
  let html = "";
  if (atFilter === "all") {
    const noList = stockData.filter(
      (v) => !atListings.find((l) => normP(l.plate) === normP(v.plate)),
    );
    noList.forEach((v) => {
      html += renderATCard(
        {
          plate: v.plate,
          model: v.model,
          status: "not_started",
          price: 0,
          mileage: 0,
          title: "",
          description: "",
          specItems: [],
          photoIds: [],
          errors: [],
          id: null,
        },
        v,
      );
    });
  }
  shown.forEach((l) => {
    const v = stockData.find((v) => normP(v.plate) === normP(l.plate)) || {
      model: l.model || l.plate,
      plate: l.plate,
    };
    html += renderATCard(l, v);
  });
  document.getElementById("at-listing-grid").innerHTML =
    html ||
    '<div style="color:var(--text3);text-align:center;padding:30px;font-size:13px;">No listings in this view</div>';
  updateNavBadges();
}
function renderATCard(l, v) {
  const pics = vehiclePhotos[normP(l.plate)] || [];
  const desc = listingDescriptions[normP(l.plate)] || {};
  const checks = [
    { ok: !!l.title, label: "Title" },
    { ok: !!l.description || !!desc.body, label: "Description" },
    { ok: l.price > 0, label: "Price" },
    { ok: l.mileage > 0, label: "Mileage" },
    { ok: pics.length > 0, label: "Photos" },
    {
      ok: !!(desc.specItems && desc.specItems.some((s) => s.confirmed)),
      label: "Spec",
    },
  ];
  const readyCount = checks.filter((c) => c.ok).length;
  const checkHtml = checks
    .map(
      (c) =>
        `<span class="badge ${c.ok ? "bg" : "br"}" style="font-size:9px;">${c.label}</span>`,
    )
    .join(" ");
  const statusCls =
    {
      not_started: "at-none",
      draft: "at-draft",
      needs_review: "at-review",
      ready: "at-ready",
      live: "at-live",
      failed: "at-failed",
    }[l.status] || "at-none";
  const safePlate = escJs(l.plate);
  const safeModel = escJs(v.model || l.plate);
  let actions = "";
  if (l.status === "not_started")
    actions += `<button class="btn btn-p btn-sm" onclick="openATEdit('${safePlate}')">+ Start Listing</button>`;
  if (l.status === "draft" || l.status === "needs_review")
    actions += `<button class="btn btn-b btn-sm" onclick="openATEdit('${safePlate}')">✏️ Edit</button><button class="btn btn-g btn-sm" onclick="atMarkReady('${safePlate}')">✓ Mark Ready</button>`;
  if (l.status === "ready")
    actions += `<button class="btn btn-b btn-sm" onclick="openATEdit('${safePlate}')">✏️ Edit</button><button class="btn btn-green btn-sm" onclick="atPublish('${safePlate}')">🚀 Publish</button>`;
  if (l.status === "live")
    actions += `<button class="btn btn-g btn-sm" onclick="openATEdit('${safePlate}')">✏️ Edit</button><span class="badge bg">Live on Auto Trader</span>`;
  actions += `<button class="btn btn-g btn-sm" onclick="openMediaManager('${safePlate}','${safeModel}')">📷 Photos</button><button class="btn btn-amber btn-sm" onclick="openIGFromStock('${safePlate}')">📱 IG Post</button>`;
  return `<div class="listing-card"><div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px;"><div style="flex:1;"><div class="listing-card-plate">${escHtml(l.plate)}</div><div class="listing-card-model">${escHtml(l.title || v.model || l.plate)}</div><div style="display:flex;gap:5px;align-items:center;flex-wrap:wrap;margin-bottom:7px;"><span class="at-status ${statusCls}">${atStatusLabel(l.status)}</span>${l.price ? `<span class="badge bb">£${l.price.toLocaleString()}</span>` : ""}${l.mileage ? `<span class="badge bk">${l.mileage.toLocaleString()}mi</span>` : ""}<span class="badge bk">📷 ${pics.length}</span></div><div style="display:flex;gap:4px;flex-wrap:wrap;">${checkHtml}</div></div><div style="text-align:right;flex-shrink:0;font-size:11px;color:var(--text3);">${readyCount}/${checks.length} ready</div></div><div class="listing-actions">${actions}</div></div>`;
}

function createATListing() {
  const plate = document.getElementById("at-new-plate").value;
  const price = parseFloat(document.getElementById("at-new-price").value) || 0;
  const mileage =
    parseFloat(document.getElementById("at-new-miles").value) || 0;
  if (!plate) {
    alert("Select a vehicle.");
    return;
  }
  const existing = atListings.find((l) => normP(l.plate) === normP(plate));
  if (existing) {
    alert("Listing already exists for " + plate + ". Click Edit to update it.");
    closeM("at-new");
    openATEdit(plate);
    return;
  }
  const v = stockData.find((v) => normP(v.plate) === normP(plate));
  const newL = {
    id: "AT-" + Date.now(),
    plate,
    model: v ? v.model : "",
    title: "",
    description: "",
    price,
    mileage,
    status: "draft",
    specItems: [],
    photoIds: [],
    errors: [],
    approved: false,
    lastSyncedAt: null,
    publishUrl: "",
  };
  atListings.push(newL);
  saveToStorage();
  closeM("at-new");
  renderAutoTrader();
  updateNavBadges();
  setTimeout(() => openATEdit(plate), 200);
}
function openATFromStock(plate) {
  const existing = atListings.find((l) => normP(l.plate) === normP(plate));
  if (existing) {
    openATEdit(plate);
  } else {
    document.getElementById("at-new-plate").value = plate;
    openM("at-new");
  }
}
function openATEdit(plate) {
  const v = stockData.find((v) => normP(v.plate) === normP(plate));
  let l = atListings.find((l) => normP(l.plate) === normP(plate));
  if (!l && v) {
    l = {
      id: "AT-" + Date.now(),
      plate,
      model: v.model,
      title: "",
      description: "",
      price: 0,
      mileage: 0,
      status: "draft",
      specItems: [],
      photoIds: [],
      errors: [],
      approved: false,
      lastSyncedAt: null,
      publishUrl: "",
    };
    atListings.push(l);
    saveToStorage();
  }
  currentATListing = l;
  document.getElementById("at-edit-title").textContent =
    (v ? v.model : plate) + " — Edit Listing";
  document.getElementById("at-edit-sub").textContent =
    plate + " · Status: " + atStatusLabel(l.status);
  showATStep("details");
  openM("at-edit");
}
function showATStep(step) {
  const steps = ["details", "desc", "spec", "photos", "publish"];
  steps.forEach((s) => {
    document.getElementById("step-" + s).className =
      "step" + (s === step ? " active" : "");
  });
  const l = currentATListing;
  const plate = l ? l.plate : "";
  const v = l ? stockData.find((v) => normP(v.plate) === normP(plate)) : null;
  const pics = vehiclePhotos[normP(plate)] || [];
  const desc = listingDescriptions[normP(plate)] || {};
  const bodyEl = document.getElementById("at-edit-body");
  if (!l || !bodyEl) return;

  if (step === "details") {
    bodyEl.innerHTML = `
      <div class="g2">
        <div class="fg"><label class="fl">Listing Title</label><input class="fi" id="at-f-title" value="${escHtml(l.title || "")}" placeholder="Year Make Model · Miles · Price"></div>
        <div class="fg"><label class="fl">Asking Price (£)</label><input class="fi" type="number" id="at-f-price" value="${l.price || ""}"></div>
      </div>
      <div class="g2">
        <div class="fg"><label class="fl">Mileage</label><input class="fi" type="number" id="at-f-miles" value="${l.mileage || ""}"></div>
        <div class="fg"><label class="fl">Year</label><input class="fi" type="number" id="at-f-year" value="${l.year || ""}"></div>
      </div>
      <div class="g2">
        <div class="fg"><label class="fl">Colour</label><input class="fi" id="at-f-colour" value="${escHtml(l.colour || "")}" placeholder="e.g. Midnight Black"></div>
        <div class="fg"><label class="fl">Fuel Type</label><select class="fs" id="at-f-fuel">${["Petrol", "Diesel", "Hybrid", "Electric"].map((x) => `<option ${l.fuel === x ? "selected" : ""}>${x}</option>`).join("")}</select></div>
      </div>
      <div class="g2">
        <div class="fg"><label class="fl">Transmission</label><select class="fs" id="at-f-trans">${["Manual", "Automatic", "Semi-Auto"].map((x) => `<option ${l.transmission === x ? "selected" : ""}>${x}</option>`).join("")}</select></div>
        <div class="fg"><label class="fl">Body Type</label><select class="fs" id="at-f-body">${["Hatchback", "Saloon", "Estate", "SUV", "MPV", "Coupe", "Convertible", "Van"].map((x) => `<option ${l.body === x ? "selected" : ""}>${x}</option>`).join("")}</select></div>
      </div>
      <div style="display:flex;gap:7px;justify-content:flex-end;margin-top:10px;">
        <button class="btn btn-g" onclick="showATStep('desc')">Next: Description →</button>
        <button class="btn btn-p" onclick="saveATDetails()">Save Details</button>
      </div>`;
    return;
  }

  if (step === "desc") {
    const body =
      l.description || desc.body || (v ? generateATDescription(v, l) : "");
    const title =
      l.title || generateATTitle(v || { model: plate, month: "" }, l);
    bodyEl.innerHTML = `
      <div class="fg"><label class="fl">Title</label><input class="fi" id="at-f-title2" value="${escHtml(title)}"></div>
      <div class="fg"><label class="fl">Description</label><textarea class="fta" id="at-f-desc" style="min-height:220px;">${body}</textarea></div>
      <div style="display:flex;gap:7px;flex-wrap:wrap;margin-bottom:10px;">
        <button class="btn btn-g btn-sm" onclick="atRegenDesc()">✨ Regenerate</button>
        <button class="btn btn-amber btn-sm" onclick="atApproveDesc()">✓ Approve Description</button>
        ${desc.approved ? '<span class="badge bg">✓ Approved</span>' : '<span class="badge ba">Not yet approved</span>'}
      </div>
      <div style="display:flex;gap:7px;justify-content:flex-end;">
        <button class="btn btn-g" onclick="showATStep('details')">← Back</button>
        <button class="btn btn-g" onclick="showATStep('spec')">Next: Spec →</button>
        <button class="btn btn-p" onclick="saveATDesc()">Save Description</button>
      </div>`;
    return;
  }

  if (step === "spec") {
    const specs =
      desc.specItems && desc.specItems.length
        ? desc.specItems
        : buildSpecListForAT(v || {});
    bodyEl.innerHTML = `
      <div id="spec-list-edit">${specs.map((s, i) => `<div class="spec-item"><input class="spec-cb" type="checkbox" ${s.confirmed ? "checked" : ""} onchange="toggleSpecConfirmed(${i},this.checked)"><div class="spec-label">${escHtml(s.label || s)}</div>${s.uncertain ? '<span class="spec-uncertain">Needs confirming</span>' : ""}</div>`).join("")}</div>
      <div class="fg" style="margin-top:10px;"><label class="fl">Add custom spec item</label><div style="display:flex;gap:7px;"><input class="fi" id="spec-custom" placeholder="e.g. Panoramic Roof"><button class="btn btn-g btn-sm" onclick="addCustomSpec()">+ Add</button></div></div>
      <div style="display:flex;gap:7px;justify-content:flex-end;">
        <button class="btn btn-g" onclick="showATStep('desc')">← Back</button>
        <button class="btn btn-g" onclick="showATStep('photos')">Next: Photos →</button>
        <button class="btn btn-p" onclick="saveATSpec()">Save Spec</button>
      </div>`;
    window._currentATSpecs = specs;
    return;
  }

  if (step === "photos") {
    bodyEl.innerHTML = `
      <div class="ch"><div class="ct">Photos (${pics.length})<br><span style="font-size:10px;color:var(--text3);">Cover photo shown first. Click order to set as cover. Auto order sorts by preferred sequence.</span></div><div style="display:flex;gap:5px;"><button class="btn btn-g btn-sm" onclick="document.getElementById('at-photo-input').click()">+ Add</button><button class="btn btn-amber btn-sm" onclick="autoOrderPhotos()">🔁 Auto Order</button><button class="btn btn-b btn-sm" onclick="atUploadPhotos()">📤 Push to AT</button></div></div>
      <input type="file" id="at-photo-input" accept="image/*" multiple style="display:none" onchange="handleATPhotoUpload(this)">
      <div class="photo-grid" id="at-photo-grid">${renderPhotoGrid(plate)}${pics.length === 0 ? `<div class="ph-empty" onclick="document.getElementById('at-photo-input').click()"><div style="font-size:28px;">📷</div><div>Add photos</div></div>` : ""}</div>
      <div style="display:flex;gap:7px;justify-content:flex-end;margin-top:10px;">
        <button class="btn btn-g" onclick="showATStep('spec')">← Back</button>
        <button class="btn btn-g" onclick="showATStep('publish')">Next: Publish →</button>
      </div>`;
    return;
  }

  const checks = [
    { ok: !!l.title, label: "Title added", fix: `showATStep('details')` },
    {
      ok: !!(l.description || desc.body),
      label: "Description ready",
      fix: `showATStep('desc')`,
    },
    { ok: l.price > 0, label: "Price added", fix: `showATStep('details')` },
    { ok: l.mileage > 0, label: "Mileage added", fix: `showATStep('details')` },
    {
      ok: pics.length > 0,
      label: "Photos uploaded",
      fix: `showATStep('photos')`,
    },
    {
      ok: !!(desc.specItems && desc.specItems.some((s) => s.confirmed)),
      label: "Spec confirmed",
      fix: `showATStep('spec')`,
    },
  ];
  const allOk = checks.every((c) => c.ok);
  bodyEl.innerHTML = `
    <div class="aip"><div class="ailabel">🚀 Publish Readiness</div><div class="aitext">Complete the items below before pushing this vehicle live to Auto Trader.</div></div>
    <div>${checks.map((c) => `<div style="display:flex;align-items:center;gap:8px;padding:7px 0;border-bottom:1px solid var(--border);"><span style="font-size:16px;">${c.ok ? "✅" : "❌"}</span><span style="flex:1;font-size:12.5px;color:${c.ok ? "var(--text)" : "var(--text2)"}">${c.label}</span>${c.ok ? "" : `<button class="btn btn-g btn-xs" onclick="${c.fix}">Fix</button>`}</div>`).join("")}</div>
    <div style="margin-top:12px;">${allOk ? `<button class="btn btn-p" style="width:100%;padding:12px;font-size:14px;" onclick="atPublish('${escJs(plate)}')">🚀 Publish to Auto Trader</button>` : `<div class="alert alt-a">⚠️ Complete the checklist above before publishing.</div><button class="btn btn-amber" style="width:100%;padding:11px;" onclick="atMarkReady('${escJs(plate)}')">Mark as Ready</button>`}</div>
    <div style="display:flex;gap:7px;justify-content:flex-end;margin-top:10px;"><button class="btn btn-g" onclick="showATStep('photos')">← Back</button></div>`;
}
function saveATDetails() {
  if (!currentATListing) return;
  currentATListing.title = document.getElementById("at-f-title").value;
  currentATListing.price =
    parseFloat(document.getElementById("at-f-price").value) || 0;
  currentATListing.mileage =
    parseFloat(document.getElementById("at-f-miles").value) || 0;
  currentATListing.year =
    parseInt(document.getElementById("at-f-year").value) || 0;
  currentATListing.colour = document.getElementById("at-f-colour").value;
  currentATListing.fuel = document.getElementById("at-f-fuel").value;
  currentATListing.transmission = document.getElementById("at-f-trans").value;
  currentATListing.status = "draft";
  saveToStorage();
  showATStep("desc");
}
function saveATDesc() {
  if (!currentATListing) return;
  const plate = currentATListing.plate;
  const title = document.getElementById("at-f-title2").value;
  const body = document.getElementById("at-f-desc").value;
  currentATListing.title = title;
  currentATListing.description = body;
  if (!listingDescriptions[normP(plate)])
    listingDescriptions[normP(plate)] = {};
  listingDescriptions[normP(plate)].body = body;
  listingDescriptions[normP(plate)].title = title;
  currentATListing.status = "needs_review";
  saveToStorage();
  alert("Description saved.");
}
function atApproveDesc() {
  const plate = currentATListing ? currentATListing.plate : "";
  const body = document.getElementById("at-f-desc").value;
  if (!listingDescriptions[normP(plate)])
    listingDescriptions[normP(plate)] = {};
  listingDescriptions[normP(plate)].body = body;
  listingDescriptions[normP(plate)].approved = true;
  if (currentATListing) {
    currentATListing.description = body;
    currentATListing.status = "needs_review";
  }
  saveToStorage();
  showATStep("desc");
}
function atRegenDesc() {
  const plate = currentATListing ? currentATListing.plate : "";
  const v = stockData.find((v) => normP(v.plate) === normP(plate));
  if (!v) return;
  document.getElementById("at-f-desc").value = generateATDescription(
    v,
    currentATListing,
  );
}
function toggleSpecConfirmed(idx, checked) {
  if (window._currentATSpecs && window._currentATSpecs[idx] !== undefined) {
    window._currentATSpecs[idx].confirmed = checked;
  }
}
function saveATSpec() {
  const plate = currentATListing ? currentATListing.plate : "";
  const items = [];
  document.querySelectorAll("#spec-list-edit .spec-item").forEach((row, i) => {
    const cb = row.querySelector(".spec-cb");
    const lbl = row.querySelector(".spec-label");
    if (lbl)
      items.push({
        label: lbl.textContent,
        confirmed: cb ? cb.checked : false,
        uncertain: false,
      });
  });
  if (!listingDescriptions[normP(plate)])
    listingDescriptions[normP(plate)] = {};
  listingDescriptions[normP(plate)].specItems = items;
  if (currentATListing) currentATListing.specItems = items;
  saveToStorage();
  alert(
    "Spec saved (" +
      items.filter((s) => s.confirmed).length +
      " confirmed items).",
  );
}
function addCustomSpec() {
  const val = document.getElementById("spec-custom").value.trim();
  if (!val) return;
  const list = document.getElementById("spec-list-edit");
  const i = list.children.length;
  const div = document.createElement("div");
  div.className = "spec-item";
  div.innerHTML =
    '<input type="checkbox" class="spec-cb" id="spec-' +
    i +
    '" checked><label class="spec-label" for="spec-' +
    i +
    '">' +
    val +
    "</label>";
  list.appendChild(div);
  document.getElementById("spec-custom").value = "";
}
async function atUploadPhotos() {
  const plate = currentATListing ? currentATListing.plate : "";
  const pics = vehiclePhotos[normP(plate)] || [];
  if (!pics.length) {
    alert("No photos to upload.");
    return;
  }
  const btn = event.target;
  btn.textContent = "⏳ Uploading...";
  btn.disabled = true;
  const res = await uploadAutoTraderPhotos(currentATListing.id, pics);
  btn.disabled = false;
  if (res.success) {
    pics.forEach((p) => (p.atUploaded = true));
    vehiclePhotos[normP(plate)] = pics;
    saveToStorage();
    btn.textContent = "✅ " + pics.length + " uploaded";
    btn.style.background = "var(--green)";
  } else {
    btn.textContent = "📤 Push to AT";
    alert("Upload failed: " + (res.error || "unknown error"));
  }
}
async function atMarkReady(plate) {
  const l = atListings.find((l) => normP(l.plate) === normP(plate));
  if (!l) return;
  l.status = "ready";
  l.lastSyncedAt = new Date().toISOString();
  saveToStorage();
  renderAutoTrader();
  if (document.getElementById("m-at-edit").classList.contains("open")) {
    document.getElementById("at-edit-sub").textContent =
      plate + " · Status: " + atStatusLabel(l.status);
    showATStep("publish");
  }
}
async function atPublish(plate) {
  const l = atListings.find((l) => normP(l.plate) === normP(plate));
  if (!l) return;
  const btn = event.target;
  const origText = btn.textContent;
  btn.textContent = "⏳ Publishing...";
  btn.disabled = true;
  const res = await publishAutoTraderListing(l.id);
  btn.disabled = false;
  if (res.success) {
    l.status = "live";
    l.publishUrl =
      atSettings.mode === "demo"
        ? "https://www.autotrader.co.uk/car-details/demo-" + l.id
        : "";
    l.lastSyncedAt = new Date().toISOString();
    saveToStorage();
    renderAutoTrader();
    btn.textContent = "✅ Live!";
    btn.style.background = "var(--green)";
    if (document.getElementById("m-at-edit").classList.contains("open"))
      showATStep("publish");
  } else {
    btn.textContent = origText;
    l.status = "failed";
    saveToStorage();
    alert("Publish failed. Check API settings.");
  }
}

// ─────────────────────────────────────────────
// INSTAGRAM — SETTINGS & CONNECT
// ─────────────────────────────────────────────
function saveIGSettings() {
  igSettings = {
    mode: document.getElementById("ig-mode").value,
    handle: document.getElementById("ig-handle").value,
    appId: document.getElementById("ig-appid").value,
    token: document.getElementById("ig-token").value,
  };
  saveToStorage();
  closeM("ig-settings");
  renderInstagram();
}
function connectInstagram() {
  if (igSettings.mode === "demo") {
    document.getElementById("ig-conn-label").innerHTML =
      '· <span class="badge bg">Demo Mode Active</span>';
    alert(
      "Demo mode: Instagram posts are tracked locally. Connect Meta API for live posting.",
    );
  } else {
    const authUrl =
      "https://www.facebook.com/v18.0/dialog/oauth?client_id=" +
      igSettings.appId +
      "&redirect_uri=" +
      encodeURIComponent(window.location.href) +
      "&scope=instagram_basic,instagram_content_publish,pages_show_list";
    if (igSettings.appId) window.open(authUrl, "_blank");
    else alert("Enter your Meta App ID in Instagram settings first.");
  }
}

// ─────────────────────────────────────────────
// INSTAGRAM — CORE
// ─────────────────────────────────────────────
function generateInstagramCaption(v, listing) {
  const price =
    listing && listing.price ? "£" + listing.price.toLocaleString() : "";
  const mileage =
    listing && listing.mileage
      ? listing.mileage.toLocaleString() + " miles"
      : "";
  const parts = [
    "🚗 " + (v.model || ""),
    price ? "💰 " + price : "",
    mileage ? "📍 " + mileage : "",
    "",
    "Ready to drive away, pristine condition.",
    "Call or DM us to arrange a viewing.",
    "📍 SA Motors (TRIAL TASK) London, 64 Nile Street, London N1",
    "📞 07440 603950",
  ].filter(Boolean);
  return parts.join("\n");
}
function generateInstagramHashtags(v) {
  const make = (v.model || "").split(" ")[0].toLowerCase().replace(/\s/g, "");
  return [AT_DEFAULT_HASHTAGS, "#" + make, "#londondealer", "#mpmotor"]
    .filter(Boolean)
    .join(" ");
}

async function postVehicleToInstagram(postData) {
  if (igSettings.mode === "demo") {
    await new Promise((r) => setTimeout(r, 900));
    return { success: true, postId: "IG-DEMO-" + Date.now() };
  }
  // Real Graph API call would go here
  return {
    success: false,
    error: "Live API not configured. Add Meta access token in settings.",
  };
}

// ─────────────────────────────────────────────
// INSTAGRAM — UI
// ─────────────────────────────────────────────
function filterIG(f, el) {
  igFilter = f;
  document
    .querySelectorAll("#page-instagram .tab")
    .forEach((t) => t.classList.remove("active"));
  if (el) el.classList.add("active");
  renderInstagram();
}
function renderInstagram() {
  const posted = igPosts.filter((p) => p.status === "posted");
  const drafts = igPosts.filter((p) => p.status === "draft");
  const sched = igPosts.filter((p) => p.status === "scheduled");
  const thisWeek = igPosts.filter(
    (p) =>
      p.status === "posted" &&
      p.postedAt &&
      new Date() - new Date(p.postedAt) < 7 * 864e5,
  );
  document.getElementById("ig-conn-label").innerHTML =
    '· <span class="badge ' +
    (igSettings.mode === "demo" ? "bg" : "ba") +
    '">' +
    (igSettings.mode === "demo"
      ? "Demo Mode"
      : igSettings.handle || "Not connected") +
    "</span>";
  document.getElementById("ig-stats").innerHTML =
    '<div class="stat green"><div class="sl">Posted</div><div class="sv">' +
    posted.length +
    "</div></div>" +
    '<div class="stat amber"><div class="sl">Drafts</div><div class="sv">' +
    drafts.length +
    "</div></div>" +
    '<div class="stat blue"><div class="sl">Scheduled</div><div class="sv">' +
    sched.length +
    "</div></div>" +
    '<div class="stat purple"><div class="sl">This Week</div><div class="sv">' +
    thisWeek.length +
    "</div></div>";
  let shown =
    igFilter === "all" ? igPosts : igPosts.filter((p) => p.status === igFilter);
  document.getElementById("ig-post-grid").innerHTML = shown.length
    ? shown.map((p) => renderIGCard(p)).join("")
    : '<div style="color:var(--text3);text-align:center;padding:30px;font-size:13px;">No posts in this view</div>';
  updateNavBadges();
}
function renderIGCard(p) {
  const v = stockData.find((v) => normP(v.plate) === normP(p.plate)) || {
    model: p.plate,
    plate: p.plate,
  };
  const pics = (p.photoIds || [])
    .map((id) =>
      (vehiclePhotos[normP(p.plate)] || []).find((ph) => ph.id === id),
    )
    .filter(Boolean);
  const statusCls =
    { draft: "ig-draft", scheduled: "ba", posted: "ig-posted", failed: "br" }[
      p.status
    ] || "bk";
  const safeId = escJs(p.id);
  return `<div class="ig-post-card" style="margin-bottom:8px;"><div class="ig-thumb">${pics[0] && pics[0].url ? `<img src="${pics[0].url}" alt="">` : "📷"}${pics.length > 1 ? `<div class="ig-count">+${pics.length}</div>` : ""}</div><div style="flex:1;"><div style="font-size:13px;font-weight:700;margin-bottom:2px;">${escHtml(v.model)}</div><div style="font-size:10.5px;color:var(--text3);margin-bottom:5px;font-family:'DM Mono',monospace;">${escHtml(p.plate)}</div><span class="badge ${statusCls}" style="margin-bottom:6px;">${igStatusLabel(p.status)}</span>${p.status === "draft" ? ` <span class="badge bb" style="margin-bottom:6px;">${escHtml(p.type || "")}</span>` : ""}<div style="font-size:11px;color:var(--text3);margin-top:4px;white-space:pre-wrap;max-height:48px;overflow:hidden;">${escHtml((p.caption || "").slice(0, 100))}</div></div><div style="display:flex;flex-direction:column;gap:5px;flex-shrink:0;"><button class="btn btn-b btn-xs" onclick="editIGPost('${safeId}')">Edit</button>${p.status === "draft" ? `<button class="btn btn-p btn-xs" onclick="publishIGPost('${safeId}')">Post</button>` : ""}<button class="btn btn-red btn-xs" onclick="deleteIGPost('${safeId}')">Del</button></div></div>`;
}
function igSelectVehicle(plate) {
  if (!plate) {
    document.getElementById("ig-photo-picker").innerHTML = "";
    return;
  }
  const v = stockData.find((v) => normP(v.plate) === normP(plate));
  const pics = vehiclePhotos[normP(plate)] || [];
  const atL = atListings.find((l) => normP(l.plate) === normP(plate));
  if (v) {
    const suggested = generateInstagramCaption(v, atL);
    if (!document.getElementById("ig-new-caption").value)
      document.getElementById("ig-new-caption").value = suggested;
    if (!document.getElementById("ig-new-hashtags").value)
      document.getElementById("ig-new-hashtags").value =
        generateInstagramHashtags(v);
  }
  const picker = document.getElementById("ig-photo-picker");
  if (!pics.length) {
    picker.innerHTML = `<div style="color:var(--text3);font-size:12px;padding:10px;">No photos for this vehicle yet. <button class="btn btn-g btn-xs" onclick="closeM('ig-new');openMediaManager('${escJs(plate)}','${escJs(v ? v.model : plate)}')">Add Photos</button></div>`;
    return;
  }
  picker.innerHTML = pics
    .map(
      (ph) =>
        `<label style="display:flex;align-items:center;gap:8px;cursor:pointer;padding:5px;border-radius:6px;border:1px solid var(--border);background:var(--s2);"><input type="checkbox" checked style="accent-color:var(--accent);width:14px;height:14px;" data-photo-id="${ph.id}">${ph.url ? `<img src="${ph.url}" style="width:48px;height:36px;object-fit:cover;border-radius:4px;">` : `<div style="width:48px;height:36px;background:var(--s3);border-radius:4px;display:flex;align-items:center;justify-content:center;font-size:16px;">📷</div>`}<div style="flex:1;"><div style="font-size:11px;font-weight:600;">${escHtml(PHOTO_TAG_LABELS[ph.tag] || ph.tag || "Photo")}</div>${ph.cover ? '<span class="badge ba" style="font-size:9px;">Cover</span>' : ""}</div></label>`,
    )
    .join("");
}
function igGenCaption() {
  const plate = document.getElementById("ig-new-plate").value;
  const v = stockData.find((v) => normP(v.plate) === normP(plate));
  if (!v) return;
  const atL = atListings.find((l) => normP(l.plate) === normP(plate));
  document.getElementById("ig-new-caption").value = generateInstagramCaption(
    v,
    atL,
  );
}
function igUseATDesc() {
  const plate = document.getElementById("ig-new-plate").value;
  const desc = listingDescriptions[normP(plate)];
  if (desc && desc.body) {
    const short =
      desc.body.split("\n\n")[0] +
      "\n\nCall 07440 603950 or visit us at 64 Nile Street, London N1 7SR.";
    document.getElementById("ig-new-caption").value = short.slice(0, 2200);
  } else {
    alert("No Auto Trader description for this vehicle yet. Create one first.");
  }
}
function saveIGDraft() {
  const plate = document.getElementById("ig-new-plate").value;
  if (!plate) {
    alert("Select a vehicle.");
    return;
  }
  const picks = [
    ...document.querySelectorAll(
      "#ig-photo-picker input[type=checkbox]:checked",
    ),
  ]
    .map((cb) => cb.dataset.photoId)
    .filter(Boolean);
  const atL = atListings.find((l) => normP(l.plate) === normP(plate));
  const post = {
    id: "IG-" + Date.now(),
    vehicleId: plate,
    plate,
    caption: document.getElementById("ig-new-caption").value,
    hashtags: document.getElementById("ig-new-hashtags").value,
    photoIds: picks,
    status: "draft",
    type: document.getElementById("ig-new-type").value,
    createdAt: new Date().toISOString(),
    scheduledAt: document.getElementById("ig-new-schedule").value || null,
    postedAt: null,
    linkedListingId: atL ? atL.id : null,
  };
  igPosts.unshift(post);
  saveToStorage();
  closeM("ig-new");
  renderInstagram();
  updateNavBadges();
}
async function postToInstagram() {
  const plate = document.getElementById("ig-new-plate").value;
  if (!plate) {
    alert("Select a vehicle.");
    return;
  }
  const btn = event.target;
  btn.textContent = "⏳ Posting...";
  btn.disabled = true;
  const picks = [
    ...document.querySelectorAll(
      "#ig-photo-picker input[type=checkbox]:checked",
    ),
  ]
    .map((cb) => cb.dataset.photoId)
    .filter(Boolean);
  const atL = atListings.find((l) => normP(l.plate) === normP(plate));
  const caption = document.getElementById("ig-new-caption").value;
  const hashtags = document.getElementById("ig-new-hashtags").value;
  const res = await postVehicleToInstagram({
    plate,
    caption,
    hashtags,
    photoIds: picks,
  });
  if (res.success) {
    const post = {
      id: "IG-" + Date.now(),
      vehicleId: plate,
      plate,
      caption,
      hashtags,
      photoIds: picks,
      status: "posted",
      type: document.getElementById("ig-new-type").value,
      createdAt: new Date().toISOString(),
      scheduledAt: null,
      postedAt: new Date().toISOString(),
      linkedListingId: atL ? atL.id : null,
      externalId: res.postId || "",
    };
    igPosts.unshift(post);
    saveToStorage();
    closeM("ig-new");
    renderInstagram();
    updateNavBadges();
    btn.disabled = false;
    alert(
      "✅ Posted to Instagram" +
        (igSettings.mode === "demo" ? " (demo)" : "") +
        "!",
    );
  } else {
    btn.textContent = "📱 Post Now";
    btn.disabled = false;
    alert("Post failed: " + (res.error || "unknown error"));
  }
}
function openIGFromStock(plate) {
  const v = stockData.find((v) => normP(v.plate) === normP(plate));
  populateIGNewSelect();
  setTimeout(() => {
    document.getElementById("ig-new-plate").value = plate;
    igSelectVehicle(plate);
    openM("ig-new");
  }, 50);
}
function editIGPost(id) {
  const p = igPosts.find((p) => p.id === id);
  if (!p) return;
  populateIGNewSelect();
  setTimeout(() => {
    document.getElementById("ig-new-plate").value = p.plate;
    document.getElementById("ig-new-caption").value = p.caption || "";
    document.getElementById("ig-new-hashtags").value = p.hashtags || "";
    igSelectVehicle(p.plate);
    openM("ig-new");
  }, 50);
}
function publishIGPost(id) {
  const p = igPosts.find((p) => p.id === id);
  if (!p) return;
  if (igSettings.mode === "demo") {
    p.status = "posted";
    p.postedAt = new Date().toISOString();
    saveToStorage();
    renderInstagram();
    updateNavBadges();
  } else {
    alert("Connect Meta API in settings to publish live posts.");
  }
}
function deleteIGPost(id) {
  if (!confirm("Delete this post?")) return;
  igPosts = igPosts.filter((p) => p.id !== id);
  saveToStorage();
  renderInstagram();
  updateNavBadges();
}

// ─────────────────────────────────────────────
// PHOTO / MEDIA MANAGER
// ─────────────────────────────────────────────

function openMediaManager(stockId, model, plate) {
  // ✅ Use Stock ID everywhere
  window.currentStockId = stockId;

  // UI
  setText("media-title", model + " — Media");
  setText("media-sub", plate);

  // load files
  refreshMediaModal();
  refreshDocuments();

  openM("media");
}

////////////

async function refreshMediaModal() {
  const stockId = window.currentStockId;

  const res = await fetch(`/api/media/${stockId}/Photos`);
  const files = await res.json();

  console.log("FILES:", files);

  const container = document.getElementById("media-photo-grid");

  if (!files.length) {
    container.innerHTML = "<p>No photos yet</p>";
    return;
  }

  container.innerHTML = files
    .map(
      (file) => `
  <div style="position:relative;display:inline-block;margin:5px;">
    
    <img 
      src="/Cars/${stockId}/Photos/${file}?t=${Date.now()}" 
      style="width:120px;height:120px;object-fit:cover;border-radius:8px;"
    />

    <button 
      onclick="deletePhoto('${file}')"
      style="
        position:absolute;
        top:5px;
        right:5px;
        background:red;
        color:white;
        border:none;
        border-radius:50%;
        width:20px;
        height:20px;
        cursor:pointer;
        font-size:12px;
      "
    >✕</button>

  </div>
`,
    )
    .join("");
}

///////
const plate = window.currentStockId;
const pics = vehiclePhotos[normP(plate)] || [];
setText("media-photo-count", "(" + pics.length + ")");
setInner(
  "media-photo-grid",
  renderPhotoGrid(plate) +
    (pics.length < 20
      ? `<div class="ph-empty" onclick="document.getElementById('media-file-input').click()"><div style="font-size:22px;">+</div><div>Add photo</div></div>`
      : ""),
);
const atL = atListings.find((l) => normP(l.plate) === normP(plate));
const igP = igPosts.filter((p) => normP(p.plate) === normP(plate));
const atUploaded = pics.filter((p) => p.atUploaded).length;
setInner(
  "media-listing-status",
  `<div class="irow" style="padding:6px 0;"><span class="lbl">AT Status</span><span class="val"><span class="at-status ${atL ? "at-" + atL.status : "at-none"}">${atL ? atStatusLabel(atL.status) : "No listing"}</span></span></div>` +
    `<div class="irow" style="padding:6px 0;"><span class="lbl">AT Photos</span><span class="val">${atUploaded} / ${pics.length} pushed</span></div>` +
    `<div class="irow" style="padding:6px 0;"><span class="lbl">IG Posts</span><span class="val">${igP.length} post${igP.length !== 1 ? "s" : ""} (${igP.filter((p) => p.status === "posted").length} live)</span></div>` +
    `<div class="irow" style="padding:6px 0;"><span class="lbl">Cover Photo</span><span class="val">${pics.find((p) => p.cover) ? "✓ Set" : "⚠️ Not set"}</span></div>`,
);
setInner(
  "media-quick-actions",
  `<button class="btn btn-b" style="width:100%;" onclick="openATFromStock('${escJs(plate)}')">🌐 Auto Trader Listing</button>` +
    `<button class="btn btn-amber" style="width:100%;" onclick="closeM('media');openIGFromStock('${escJs(plate)}')">📱 Post to Instagram</button>` +
    `<button class="btn btn-g" style="width:100%;" onclick="autoOrderPhotos()">🔁 Auto Order Photos</button>` +
    `<button class="btn btn-g" style="width:100%;" onclick="document.getElementById('media-file-input').click()">+ Add More Photos</button>`,
);

function renderPhotoGrid(plate) {
  const np = normP(plate);
  const pics = vehiclePhotos[np] || [];
  return pics
    .map(
      (ph, i) =>
        `<div class="photo-card${ph.cover ? " cover" : ""}${ph.selected ? " selected" : ""}" ondragstart="dragPhotoStart(event,${i})" ondragover="event.preventDefault()" ondrop="dragPhotoDrop(event,${i})" draggable="true">${ph.url ? `<img src="${ph.url}" alt="${escHtml(ph.tag || "")}" onerror="this.style.display='none'">` : `<div style="width:100%;height:100%;background:var(--s3);display:flex;align-items:center;justify-content:center;font-size:22px;">📷</div>`}<div class="ph-overlay"><select class="ph-tag" style="background:rgba(0,0,0,.7);border:none;color:#fff;font-size:9px;font-weight:700;cursor:pointer;border-radius:4px;padding:1px 3px;" onchange="setPhotoTag('${np}',${i},this.value)">${PHOTO_ORDER_TEMPLATE.map((t) => `<option value="${t}" ${ph.tag === t ? "selected" : ""}>${PHOTO_TAG_LABELS[t]}</option>`).join("")}</select><button class="ph-cover-btn" onclick="setCoverPhoto('${np}',${i})">${ph.cover ? "★ Cover" : "☆ Set Cover"}</button></div><div class="ph-order">${i + 1}</div><button class="ph-del" onclick="deletePhoto('${np}',${i})">✕</button></div>`,
    )
    .join("");
}

// Handle file input change for media upload
async function handleMediaUpload(input) {
  const files = input.files;

  if (!files.length) return;

  const formData = new FormData();

  for (let file of files) {
    formData.append("files", file);
  }

  console.log("Uploading for:", window.currentStockId);

  await fetch(`/api/upload?stockId=${window.currentStockId}&type=Photos`, {
    method: "POST",
    body: formData,
  });

  refreshMediaModal();
}

function handleATPhotoUpload(input) {
  const plate = currentATListing ? currentATListing.plate : "";
  if (!plate || !input.files.length) return;
  const np = normP(plate);
  if (!vehiclePhotos[np]) vehiclePhotos[np] = [];
  const pics = vehiclePhotos[np];
  [...input.files].forEach((file, i) => {
    const url = URL.createObjectURL(file);
    const tag = PHOTO_ORDER_TEMPLATE[pics.length] || "front";
    pics.push({
      id: "ph-" + Date.now() + "-" + i,
      url,
      tag,
      cover: pics.length === 0,
      order: pics.length,
      atUploaded: false,
      igUsed: false,
    });
  });
  vehiclePhotos[np] = pics;
  saveToStorage();
  // Re-render AT photos step
  setInner("at-photo-grid", renderPhotoGrid(plate));
}

// Separate handler for document uploads (e.g., V5C, MOT certificates)
async function handleDocumentUpload(input) {
  const files = input.files;
  if (!files.length) return;

  const formData = new FormData();

  for (let file of files) {
    formData.append("files", file);
  }

  const stockId = window.currentStockId;

  await fetch(`/api/upload?stockId=${stockId}&type=Documents`, {
    method: "POST",
    body: formData,
  });

  refreshDocuments();
}

// Function to refresh the document list in the media modal
async function refreshDocuments() {
  const stockId = window.currentStockId;

  const res = await fetch(`/api/media/${stockId}/Documents`);
  const files = await res.json();

  const container = document.getElementById("document-list");

  if (!files.length) {
    container.innerHTML = "<p>No documents</p>";
    return;
  }

  container.innerHTML = files
    .map(
      (file) => `
  <div style="display:flex;justify-content:space-between;align-items:center;margin:5px 0;">
    
    <div>
      <a href="/pdf-viewer.html?file=/Cars/${stockId}/Documents/${encodeURIComponent(file)}" target="_blank">
        📄 View ${file}
      </a>

      <br/>

      <a href="/api/open-document?stockId=${stockId}&filename=${encodeURIComponent(file)}">
        ⬇️ Download
      </a>
    </div>

    <button onclick="deleteDocument('${file}')"
      style="background:red;color:white;border:none;border-radius:4px;padding:2px 6px;">
      Delete
    </button>

  </div>
`,
    )
    .join("");
}

// Function to handle document uploads (e.g., V5C, MOT certificates)
async function handleDocumentUpload(input) {
  const files = input.files;
  if (!files.length) return;

  const formData = new FormData();

  for (let file of files) {
    formData.append("files", file);
  }

  const stockId = window.currentStockId;

  await fetch(`/api/upload?stockId=${stockId}&type=Documents`, {
    method: "POST",
    body: formData,
  });

  refreshDocuments();
}

// Function to delete a document
async function deleteDocument(filename) {
  const stockId = window.currentStockId;

  if (!confirm("Delete this document?")) return;

  await fetch(
    `/api/media?stockId=${stockId}&type=Documents&filename=${filename}`,
    { method: "DELETE" },
  );

  refreshDocuments();
}

function setCoverPhoto(np, idx) {
  const pics = vehiclePhotos[np];
  if (!pics) return;
  pics.forEach((p, i) => (p.cover = i === idx));
  vehiclePhotos[np] = pics;
  saveToStorage();
  if (window.currentStockId && normP(window.currentStockId) === np)
    refreshMediaModal();
  if (currentATListing && normP(currentATListing.plate) === np)
    setInner("at-photo-grid", renderPhotoGrid(currentATListing.plate));
}
function setPhotoTag(np, idx, tag) {
  const pics = vehiclePhotos[np];
  if (!pics || !pics[idx]) return;
  pics[idx].tag = tag;
  vehiclePhotos[np] = pics;
  saveToStorage();
}
function deletePhoto(np, idx) {
  const pics = vehiclePhotos[np];
  if (!pics) return;
  pics.splice(idx, 1);
  if (pics.length && !pics.some((p) => p.cover)) pics[0].cover = true;
  vehiclePhotos[np] = pics;
  saveToStorage();
  if (window.currentStockId && normP(window.currentStockId) === np)
    refreshMediaModal();
  if (currentATListing && normP(currentATListing.plate) === np)
    setInner("at-photo-grid", renderPhotoGrid(currentATListing.plate));
}
function autoOrderPhotos() {
  const np = currentATListing
    ? normP(currentATListing.plate)
    : window.currentStockId
      ? normP(window.currentStockId)
      : "";
  if (!np) return;
  const pics = vehiclePhotos[np] || [];
  // Sort by tag order template
  pics.sort((a, b) => {
    const ai = PHOTO_ORDER_TEMPLATE.indexOf(a.tag);
    const bi = PHOTO_ORDER_TEMPLATE.indexOf(b.tag);
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
  });
  pics.forEach((p, i) => (p.order = i));
  vehiclePhotos[np] = pics;
  saveToStorage();
  if (currentATListing && normP(currentATListing.plate) === np)
    setInner("at-photo-grid", renderPhotoGrid(currentATListing.plate));
  if (window.currentStockId && normP(window.currentStockId) === np)
    refreshMediaModal();
}
let dragSrcIdx = null;
function dragPhotoStart(e, idx) {
  dragSrcIdx = idx;
  e.dataTransfer.effectAllowed = "move";
}
function dragPhotoDrop(e, idx) {
  e.preventDefault();
  const np = currentATListing
    ? normP(currentATListing.plate)
    : window.currentStockId
      ? normP(window.currentStockId)
      : "";
  if (!np || dragSrcIdx === null || dragSrcIdx === idx) return;
  const pics = vehiclePhotos[np] || [];
  const moved = pics.splice(dragSrcIdx, 1)[0];
  pics.splice(idx, 0, moved);
  pics.forEach((p, i) => {
    p.order = i;
    p.cover = i === 0;
  });
  vehiclePhotos[np] = pics;
  saveToStorage();
  if (currentATListing && normP(currentATListing.plate) === np)
    setInner("at-photo-grid", renderPhotoGrid(currentATListing.plate));
  if (window.currentStockId && normP(window.currentStockId) === np)
    refreshMediaModal();
  dragSrcIdx = null;
}

// =============================================================================
// DEALEROS v4 — DEVELOPER NOTES
// =============================================================================
// WHAT WAS FIXED IN v4:
//   1. APP_DATA.collections was undefined — collections array injected from workbook
//   2. APP_DATA.money_in was undefined — money_in array injected from workbook
//   3. APP_DATA.money_out was undefined — money_out array injected from workbook
//   4. Duplicate id="wp-staff" on wage payment modal select — deduplicated
//   5. toggleSpecConfirmed() was called but never defined — function added
//   6. #spec-list-edit was queried but never assigned — id added to spec wrapper div
//   7. Version label updated from DealerOS v3 to DealerOS v4
//
// ASSUMPTIONS:
//   - collections data sourced from the 'Collection' sheet (5 active rows, Apr 2026)
//   - money_in seeded from 'Money in' sheet (Mar-Apr 2026 vehicle sales)
//   - money_out seeded from 'Money out' sheet (Mar-Apr 2026 overheads)
//   - SOR (Sale or Return) sheet exists in workbook but has no app section yet — needs new module
//   - Investor Car Expense sheet merged into general expense log (no separate UI currently)
//   - Per-car cost breakdowns (individual car sheets) captured in recon_cost field only
//   - Plate is used as stock primary key; stock_id field reserved for future backend UUID
//
// EXCEL SYNC STUBS (future backend):
//   - exportToExcelFormat() below maps APP_DATA to workbook column names
//   - When a sync API exists, POST this object to /api/sync endpoint
//
// FILE LINKING STUBS (future backend):
//   - vehiclePhotos[plate] = [base64 strings] — replace with CDN URLs when hosted
//   - listingDescriptions[plate].invoicePath = '' — add invoice file path when available
//   - SOR tracking needs: sor_owner, sor_price, sor_start_date, sor_end_date fields
//
// STILL NEEDS BACKEND/HOSTING:
//   - File upload endpoint for photos and invoices (currently base64 in localStorage)
//   - Excel live-sync API (read/write to Master_Spreadsheet.xlsx)
//   - Barclays Open Banking OAuth for Routes & Planning bank feed
//   - DVSA MOT API token (currently using public check URL only)
//   - Meta/Instagram Graph API credentials for IG posting
//   - Google Maps Places API key for collection route planning
// =============================================================================

function exportToExcelFormat() {
  // Maps APP_DATA fields to workbook column names for future Excel sync
  return {
    sold_stock: APP_DATA.sold.map((v) => ({
      Month: v.month,
      "Date Acquired": v.date_acquired,
      "Number Plate": v.plate,
      "Make & Model": v.model,
      "MP/Investor Name": v.investor,
      "Total Cost": v.total_cost,
      Sold: v.sold_price,
      "Total Profit": v.profit,
      "Date Sold": v.date_sold,
      "Days to Sell": v.days_in_stock,
      Platform: v.platform,
      "Invoice Number": v.invoice_number,
      "Customer Name": v.customer_name,
      Warranty: v.warranty,
      "AutoGuard Number": v.autoguard,
    })),

    stock_data: stockData.map((v) => ({
      Month: v.month,
      "Date Acquired": v.date_acquired,
      "Plate Number": v.plate,
      "Make & Model": v.model,
      "Investor/MP": v.investor,
      Source: v.source,
      Price: v.purchase_price,
      Reconditioning: v.recon_cost,
      "Total Cost": v.total_cost,
      Status: v.status,
      Notes: v.notes,
    })),

    investor_budget: APP_DATA.investors.map((i) => ({
      Investors: i.name,
      "Initial Balance": i.initial_balance,
      "Capital Returned": i.capital_returned,
      "Total Balance": i.total_balance,
      Purchased: i.purchased,
      "Total Profit (since Nov-25)": i.total_profit,
      Available: i.available,
    })),
    // Collection sheet columns: Source, Date Won, Plate Number, Make & Model,
    // Location, Post Code, How Far?, Collection Date, Number, Additional notes
    collections: (APP_DATA.collections || []).map((c) => ({
      Source: c.source,
      "Date Won": c.date_won,
      "Plate Number": c.plate,
      "Make & Model": c.model,
      Location: c.addr,
      "Collection Date": c.collection_date || "",
      "Additional notes": c.notes,
    })),
    // Expense sheet columns: Month, Date, Category, From, Amount, Payment Method, Paid By, Notes
    expenses: APP_DATA.expenses.map((e) => ({
      Month: e.month,
      Category: e.category,
      From: e.from,
      Amount: e.amount,
      "Paid By": e.paid_by,
      Notes: e.notes,
    })),
    money_in: (APP_DATA.money_in || []).map((e) => ({
      Month: e.month,
      Date: e.date,
      Category: e.category,
      Amount: e.amount,
      Reg: e.plate || "",
      Notes: e.notes,
    })),
    money_out: (APP_DATA.money_out || []).map((e) => ({
      Month: e.month,
      Date: e.date,
      Category: e.category,
      Amount: e.amount,
      Notes: e.notes,
    })),
  };
}

// File linking stubs — replace paths with real URLs when backend is available
function getVehicleFilePaths(plate) {
  const np = normP(plate);
  return {
    photos: vehiclePhotos[np] || [], // future: CDN URL array
    invoice: (listingDescriptions[np] || {}).invoicePath || null, // future: hosted PDF path
    // Add when SOR module is built:
    // sor_agreement: (listingDescriptions[np]||{}).sorAgreementPath || null
  };
}

function generateStockId() {
  const now = new Date();
  const date = now.toISOString().slice(0, 10).replace(/-/g, "");
  const rand = Math.floor(Math.random() * 1000);
  return `CAR-${date}-${rand}`;
}

window.addEventListener("DOMContentLoaded", async () => {
  await loadStockFromSheet();
  renderStock();
  renderDashboard(); // if exists
});

function openAddVehicle() {
  // ✅ Reset editing mode
  window.editingStockId = null;

  // ✅ Reset title
  document.getElementById("vehicle-modal-title").textContent = "Add Vehicle";

  // ✅ Reset button
  document.getElementById("add-vehicle-btn").textContent = "Add to Stock";

  // ✅ Clear fields
  document.getElementById("nv-plate").value = "";
  document.getElementById("nv-model").value = "";
  document.getElementById("nv-price").value = "";
  document.getElementById("nv-recon").value = "";
  document.getElementById("nv-investor").value = "";
  document.getElementById("nv-source").value = "";
  document.getElementById("nv-notes").value = "";

  // ✅ Open modal
  openM("addvehicle");
}

async function deletePhoto(filename) {
  const stockId = window.currentStockId;

  const confirmDelete = confirm("Delete this photo?");
  if (!confirmDelete) return;

  await fetch(
    `/api/media?stockId=${stockId}&type=Photos&filename=${filename}`,
    { method: "DELETE" },
  );

  refreshMediaModal();
}
