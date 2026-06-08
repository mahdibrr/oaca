/* =====================================================================
   GLOBALS & FORMATTERS
===================================================================== */
const charts = {};
const money   = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
const number  = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });
const percent = new Intl.NumberFormat("fr-FR", { style: "percent", maximumFractionDigits: 1 });

const palette = {
  tuRed:   "#CC1417",
  tuRedLt: "#E04040",
  gold:    "#B8880A",
  goldLt:  "#D9A620",
  green:   "#16A34A",
  blue:    "#1A52A0",
  amber:   "#A85206",
  grey:    "#8A6668",
};

/* =====================================================================
   CHART.JS DARK DEFAULTS
===================================================================== */
Chart.defaults.color                 = "#8A6668";
Chart.defaults.borderColor           = "rgba(0,0,0,0.05)";
Chart.defaults.font.family           = "'Outfit', system-ui, sans-serif";
Chart.defaults.font.size             = 12;
Chart.defaults.animation.duration    = 900;
Chart.defaults.animation.easing      = "easeOutQuart";
Chart.defaults.plugins.legend.labels.usePointStyle = true;
Chart.defaults.plugins.legend.labels.boxWidth      = 8;
Chart.defaults.plugins.legend.labels.padding       = 14;

/* =====================================================================
   FORMATTERS
===================================================================== */
function fmtMoney(v)   { return `${money.format(v || 0)} TND`; }
function fmtNumber(v)  { return number.format(v || 0); }
function fmtPercent(v) { return percent.format(v || 0); }

/* =====================================================================
   ANIMATED NUMBER COUNTER
===================================================================== */
function animateNumber(el, endValue, formatter, duration) {
  if (!el) return;
  duration = duration || 900;
  const startTime = performance.now();
  function step(now) {
    const p    = Math.min((now - startTime) / duration, 1);
    const ease = 1 - Math.pow(1 - p, 3); // easeOutCubic
    el.textContent = formatter(endValue * ease);
    if (p < 1) requestAnimationFrame(step);
    else el.textContent = formatter(endValue); // snap to exact final value
  }
  requestAnimationFrame(step);
}

/* =====================================================================
   GRADIENT HELPER
===================================================================== */
function makeGradient(canvasEl, hexColor, alphaTop, alphaBot) {
  alphaTop = alphaTop !== undefined ? alphaTop : 0.4;
  alphaBot = alphaBot !== undefined ? alphaBot : 0;
  const ctx = canvasEl.getContext("2d");
  const g   = ctx.createLinearGradient(0, 0, 0, canvasEl.offsetHeight || 280);
  const rgb = hexToRgb(hexColor);
  g.addColorStop(0, `rgba(${rgb},${alphaTop})`);
  g.addColorStop(1, `rgba(${rgb},${alphaBot})`);
  return g;
}

function hexToRgb(hex) {
  const r = parseInt(hex.slice(1,3),16);
  const g = parseInt(hex.slice(3,5),16);
  const b = parseInt(hex.slice(5,7),16);
  return `${r},${g},${b}`;
}

/* =====================================================================
   FILTER HELPERS
===================================================================== */
function selectedFilters() {
  return new URLSearchParams({
    year:    document.querySelector("#filter-year").value,
    region:  document.querySelector("#filter-region").value,
    company: document.querySelector("#filter-company").value,
    slot:    document.querySelector("#filter-slot").value,
  });
}

function shortText(value, size) {
  size = size || 12;
  if (!value) return "--";
  return value.length > size ? `${value.slice(0, size)}...` : value;
}

/* =====================================================================
   CONNECTION STATUS
===================================================================== */
function setConnectionStatus(pbix) {
  const pill     = document.querySelector("#connection-status");
  const meta     = document.querySelector("#pbix-meta");
  const alertBox = document.querySelector("#connection-alert");
  if (!pill || !meta || !alertBox) return;

  if (pbix && pbix.connected) {
    pill.classList.remove("disconnected");
    pill.innerHTML = `<span class="pulse-dot"></span>Source active: PBIX`;
    meta.textContent = `Port ${pbix.port} | ${shortText(pbix.catalog, 10)}`;
    alertBox.classList.add("hidden");
    return;
  }

  pill.classList.add("disconnected");
  pill.innerHTML = `<span class="pulse-dot"></span>PBIX non connecté`;
  meta.textContent = pbix && pbix.exists ? "Ouvre le PBIX puis recharge" : "PBIX introuvable";
  alertBox.classList.remove("hidden");
  alertBox.innerHTML = `
    <strong>PBIX non connecté.</strong>
    Ouvre <code>C:\\Users\\mahdi\\Desktop\\etl\\powerbi\\analyse opérationelle.pbix</code>
    dans Power BI Desktop puis recharge cette page.
    ${pbix && pbix.error ? `<small>${pbix.error}</small>` : ""}
  `;
}

/* =====================================================================
   FETCH HELPER
===================================================================== */
async function fetchJson(url) {
  const response = await fetch(url);
  let payload = null;
  try { payload = await response.json(); } catch { payload = null; }
  if (payload && payload.pbix) setConnectionStatus(payload.pbix);
  if (!response.ok) throw new Error((payload && (payload.message || payload.error)) || `HTTP ${response.status}`);
  return payload;
}

/* =====================================================================
   SELECT FILL
===================================================================== */
function fillSelect(id, items, label) {
  label = label || "value";
  const select = document.querySelector(id);
  for (const item of items) {
    const opt     = document.createElement("option");
    opt.value     = item.value;
    opt.textContent = item[label] || item.value;
    select.appendChild(opt);
  }
}

/* =====================================================================
   CHART HELPERS
===================================================================== */
function destroyChart(id) {
  if (charts[id]) { charts[id].destroy(); delete charts[id]; }
}

const TOOLTIP_DEFAULTS = {
  backgroundColor: "#FFFFFF",
  borderColor:     "rgba(0,0,0,0.10)",
  borderWidth:     1,
  titleColor:      "#1A0A0B",
  bodyColor:       "#7A5254",
  padding:         12,
  cornerRadius:    8,
  mode:            "index",
  intersect:       false,
  callbacks: {
    label: function(ctx) {
      return ` ${ctx.dataset.label}: ${ctx.formattedValue}`;
    }
  }
};

const SCALE_DEFAULTS = {
  x: {
    grid:   { color: "rgba(0,0,0,0.06)", drawBorder: false },
    ticks:  { color: "#8A6668" },
    border: { display: false },
  },
  y: {
    grid:   { color: "rgba(0,0,0,0.06)", drawBorder: false },
    ticks:  { color: "#8A6668" },
    border: { display: false },
  },
};

function chart(id, type, labels, datasets, extraOpts) {
  destroyChart(id);
  const ctx = document.getElementById(id);
  if (!ctx) return;
  charts[id] = new Chart(ctx, {
    type,
    data: { labels, datasets },
    options: Object.assign(
      {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { labels: { color: "#8A6668" } },
          tooltip: TOOLTIP_DEFAULTS,
        },
        scales: SCALE_DEFAULTS,
      },
      extraOpts || {}
    ),
  });
}

/* =====================================================================
   PANEL LOADING STATE
===================================================================== */
function setPanelsLoading(loading) {
  document.querySelectorAll(".panel").forEach(function(el) {
    if (loading) el.classList.add("loading");
    else         el.classList.remove("loading");
  });
}

/* =====================================================================
   PROGRESS BARS
===================================================================== */
function setBar(id, value) {
  const el = document.getElementById(id);
  if (el) el.style.width = `${Math.min(100, Math.round((value || 0) * 100))}%`;
}

/* =====================================================================
   KPI UPDATE
===================================================================== */
function updateKpis(summary) {
  const loadEl    = document.querySelector("#kpi-load");
  const noshowEl  = document.querySelector("#kpi-noshow");
  const caVolEl   = document.querySelector("#kpi-ca-vol");
  const priceEl   = document.querySelector("#kpi-price");
  const tunisEl   = document.querySelector("#kpi-tunisair");
  const lostEl    = document.querySelector("#kpi-lost");
  const fuelEl    = document.querySelector("#kpi-fuel");

  animateNumber(loadEl,   summary.loadFactor,            fmtPercent);
  animateNumber(noshowEl, summary.tauxNoshow,             fmtPercent);
  animateNumber(caVolEl,  summary.caParVol,               fmtMoney);
  animateNumber(priceEl,  summary.prixMoyen,              fmtMoney);
  animateNumber(tunisEl,  summary.partTunisair,           fmtPercent);
  animateNumber(lostEl,   summary.recetteManqueAGagner,   fmtMoney, 700);
  animateNumber(fuelEl,   summary.surchargeFuel,          fmtMoney, 700);

  setBar("kpi-load-bar",     summary.loadFactor);
  setBar("kpi-noshow-bar",   summary.tauxNoshow);
  setBar("kpi-tunisair-bar", summary.partTunisair);
}

/* =====================================================================
   ROUTE TABLE
===================================================================== */
function renderRouteTable(rows) {
  const container = document.querySelector("#tunisair-table");
  container.innerHTML = "";
  rows.slice(0, 8).forEach(function(row) {
    const item = document.createElement("div");
    item.className = "route-row";
    item.innerHTML = `
      <div>
        <strong>${row.Destination}</strong>
        <small>${row.meilleurConcurrent || "Concurrent"} — ${fmtPercent(row.tauxConcurrent)}</small>
      </div>
      <strong style="color:${row.ecart < 0 ? palette.tuRed : palette.green}">${fmtPercent(row.ecart)}</strong>
    `;
    container.appendChild(item);
  });
}

/* =====================================================================
   QUALITY
===================================================================== */
function renderQualityTotal(rows) {
  const total = rows.reduce(function(sum, row) { return sum + (row.nbErreurs || 0); }, 0);
  const el    = document.querySelector("#quality-total");
  animateNumber(el, total, fmtNumber);
}

/* =====================================================================
   RENDER CHARTS
===================================================================== */
async function refreshDashboard() {
  setPanelsLoading(true);
  const data = await fetchJson(`/api/dashboard?${selectedFilters().toString()}`);
  setPanelsLoading(false);

  updateKpis(data.summary);
  renderRouteTable(data.tunisairVs);
  renderQualityTotal(data.quality);

  // ---- Executive: Passagers + CA combo ----
  const yearCanvas = document.getElementById("chart-year");
  chart(
    "chart-year", "bar",
    data.byYear.map(function(r) { return r.AnneeSource; }),
    [
      {
        label: "Passagers",
        data: data.byYear.map(function(r) { return r.totalPassagers; }),
        backgroundColor: palette.tuRed,
        borderRadius: 6,
        borderWidth: 0,
        order: 2,
      },
      {
        label: "CA (TND)",
        data: data.byYear.map(function(r) { return r.chiffreAffaires; }),
        type: "line",
        borderColor: palette.green,
        backgroundColor: yearCanvas ? makeGradient(yearCanvas, "#22c55e", 0.3, 0) : "transparent",
        tension: 0.4,
        fill: true,
        pointBackgroundColor: palette.green,
        pointRadius: 4,
        pointHoverRadius: 7,
        yAxisID: "y1",
        order: 1,
      },
    ],
    { scales: Object.assign({}, SCALE_DEFAULTS, { y1: { position: "right", grid: { display: false }, ticks: { color: "#8A6668" }, border: { display: false } } }) }
  );

  // ---- Executive: Slots doughnut ----
  const slotColors = [palette.tuRed, palette.gold, palette.green, palette.blue, palette.tuRedLt];
  const slotTotal  = data.slots.reduce(function(s, r) { return s + (r.nbVols || 0); }, 0);
  chart(
    "chart-slots", "doughnut",
    data.slots.map(function(r) { return r.CodePlage; }),
    [{ label: "Vols", data: data.slots.map(function(r) { return r.nbVols; }), backgroundColor: slotColors, borderWidth: 0, hoverOffset: 8 }],
    {
      cutout: "72%",
      scales: {},
      plugins: {
        legend: { position: "bottom", labels: { color: "#8A6668", padding: 16 } },
        tooltip: TOOLTIP_DEFAULTS,
        centerText: { total: slotTotal },
      },
    }
  );

  // ---- Executive: Destinations horizontal bar ----
  chart(
    "chart-destinations", "bar",
    data.destinations.map(function(r) { return r.Destination; }),
    [{ label: "Chiffre d'affaires", data: data.destinations.map(function(r) { return r.chiffreAffaires; }), backgroundColor: palette.tuRed, borderRadius: 5, borderWidth: 0 }],
    { indexAxis: "y" }
  );

  // ---- Executive: Companies ----
  chart(
    "chart-companies", "bar",
    data.companies.map(function(r) { return r.Compagnie; }),
    [{ label: "Passagers", data: data.companies.map(function(r) { return r.totalPassagers; }), backgroundColor: palette.gold, borderRadius: 5, borderWidth: 0 }],
    { indexAxis: "y" }
  );

  // ---- Load Factor: by destination ----
  chart(
    "chart-load-destination", "bar",
    data.destinations.map(function(r) { return r.Destination; }),
    [{ label: "Load Factor", data: data.destinations.map(function(r) { return r.loadFactor; }), backgroundColor: palette.green, borderRadius: 5, borderWidth: 0 }],
    { scales: Object.assign({}, SCALE_DEFAULTS, { y: Object.assign({}, SCALE_DEFAULTS.y, { max: 1, ticks: { color: "#8A6668", callback: function(v) { return Math.round(v * 100) + "%"; } } }) }) }
  );

  // ---- Load Factor: annual line ----
  const lfCanvas = document.getElementById("chart-load-year");
  chart(
    "chart-load-year", "line",
    data.byYear.map(function(r) { return r.AnneeSource; }),
    [{
      label: "Load Factor",
      data: data.byYear.map(function(r) { return r.loadFactor; }),
      borderColor: palette.green,
      backgroundColor: lfCanvas ? makeGradient(lfCanvas, "#22c55e", 0.35, 0) : "transparent",
      fill: true,
      tension: 0.4,
      pointBackgroundColor: palette.green,
      pointRadius: 5,
      pointHoverRadius: 8,
    }],
    { scales: Object.assign({}, SCALE_DEFAULTS, { y: Object.assign({}, SCALE_DEFAULTS.y, { max: 1, ticks: { color: "#8A6668", callback: function(v) { return Math.round(v * 100) + "%"; } } }) }) }
  );

  // ---- Noshow: by company ----
  chart(
    "chart-noshow-company", "bar",
    data.companies.map(function(r) { return r.Compagnie; }),
    [{ label: "Taux Noshow", data: data.companies.map(function(r) { return r.tauxNoshow; }), backgroundColor: palette.tuRed, borderRadius: 5, borderWidth: 0 }],
    { indexAxis: "y", scales: Object.assign({}, SCALE_DEFAULTS, { x: Object.assign({}, SCALE_DEFAULTS.x, { ticks: { color: "#8A6668", callback: function(v) { return Math.round(v * 100) + "%"; } } }) }) }
  );

  // ---- Slots: load + vols combo ----
  chart(
    "chart-slot-load", "bar",
    data.slots.map(function(r) { return r.PlageHoraire; }),
    [
      { label: "Vols", data: data.slots.map(function(r) { return r.nbVols; }), backgroundColor: palette.tuRed, borderRadius: 5, borderWidth: 0, order: 2 },
      { label: "Load Factor", data: data.slots.map(function(r) { return r.loadFactor; }), type: "line", borderColor: palette.green, pointBackgroundColor: palette.green, pointRadius: 4, pointHoverRadius: 7, tension: 0.35, yAxisID: "y1", order: 1 },
    ],
    { scales: Object.assign({}, SCALE_DEFAULTS, { y1: { position: "right", max: 1, grid: { display: false }, ticks: { color: "#8A6668", callback: function(v) { return Math.round(v * 100) + "%"; } }, border: { display: false } } }) }
  );

  // ---- Slots: CA ----
  chart(
    "chart-slot-ca", "bar",
    data.slots.map(function(r) { return r.CodePlage; }),
    [{ label: "CA", data: data.slots.map(function(r) { return r.chiffreAffaires; }), backgroundColor: palette.gold, borderRadius: 5, borderWidth: 0 }]
  );

  // ---- Finance: destinations ----
  chart(
    "chart-finance-dest", "bar",
    data.destinations.map(function(r) { return r.Destination; }),
    [{ label: "CA destination", data: data.destinations.map(function(r) { return r.chiffreAffaires; }), backgroundColor: palette.tuRed, borderRadius: 5, borderWidth: 0 }],
    { indexAxis: "y" }
  );

  // ---- Finance: annual ----
  const fnCanvas = document.getElementById("chart-finance-year");
  chart(
    "chart-finance-year", "bar",
    data.byYear.map(function(r) { return r.AnneeSource; }),
    [{
      label: "Chiffre d'affaires",
      data: data.byYear.map(function(r) { return r.chiffreAffaires; }),
      backgroundColor: fnCanvas ? makeGradient(fnCanvas, "#CC1417", 0.7, 0.25) : palette.tuRed,
      borderRadius: 6,
      borderWidth: 0,
    }]
  );

  // ---- Tunisair vs competitors ----
  chart(
    "chart-tunisair-vs", "bar",
    data.tunisairVs.map(function(r) { return r.Destination; }),
    [
      { label: "Tunisair",           data: data.tunisairVs.map(function(r) { return r.tauxTunisair; }),  backgroundColor: palette.tuRed, borderRadius: 5, borderWidth: 0 },
      { label: "Meilleur concurrent", data: data.tunisairVs.map(function(r) { return r.tauxConcurrent; }), backgroundColor: palette.gold, borderRadius: 5, borderWidth: 0 },
    ],
    { scales: Object.assign({}, SCALE_DEFAULTS, { y: Object.assign({}, SCALE_DEFAULTS.y, { max: 1, ticks: { color: "#8A6668", callback: function(v) { return Math.round(v * 100) + "%"; } } }) }) }
  );

  // ---- Quality ----
  chart(
    "chart-quality", "bar",
    data.quality.map(function(r) { return r.RaisonErreur; }),
    [{ label: "Erreurs", data: data.quality.map(function(r) { return r.nbErreurs; }), backgroundColor: palette.tuRed, borderRadius: 5, borderWidth: 0 }],
    { indexAxis: "y" }
  );
}

/* =====================================================================
   CENTER-TEXT PLUGIN (doughnut total)
===================================================================== */
Chart.register({
  id: "centerText",
  afterDraw: function(chartInst) {
    const opts = chartInst.config.options.plugins && chartInst.config.options.plugins.centerText;
    if (!opts) return;
    if (chartInst.config.type !== "doughnut") return;
    const { ctx, chartArea: { top, bottom, left, right } } = chartInst;
    const cx = (left + right) / 2;
    const cy = (top + bottom) / 2;
    ctx.save();
    ctx.textAlign    = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle    = "#1A0A0B";
    ctx.font         = "700 22px 'Cormorant Garamond', serif";
    ctx.fillText(number.format(opts.total), cx, cy - 6);
    ctx.fillStyle    = "#8A6668";
    ctx.font         = "500 11px 'Outfit', sans-serif";
    ctx.fillText("vols", cx, cy + 14);
    ctx.restore();
  }
});

/* =====================================================================
   TABS BINDING
===================================================================== */
function bindTabs() {
  document.querySelectorAll(".nav-tabs button").forEach(function(button) {
    button.addEventListener("click", function() {
      document.querySelectorAll(".nav-tabs button").forEach(function(b) { b.classList.remove("active"); });

      const current = document.querySelector(".page.active");
      if (current) current.classList.remove("active");

      button.classList.add("active");

      const target = document.querySelector(`#page-${button.dataset.page}`);
      if (target) {
        // Force reflow so animation re-triggers
        void target.offsetHeight;
        target.classList.add("active");
      }
    });
  });
}

/* =====================================================================
   INIT
===================================================================== */
async function init() {
  const pbix = JSON.parse(document.querySelector("#pbix-info").textContent);
  setConnectionStatus(pbix);

  const filters = await fetchJson("/api/filters");
  fillSelect("#filter-year",    filters.years);
  fillSelect("#filter-region",  filters.regions);
  fillSelect("#filter-company", filters.companies);
  fillSelect("#filter-slot",    filters.slots, "label");

  ["#filter-year", "#filter-region", "#filter-company", "#filter-slot"].forEach(function(id) {
    document.querySelector(id).addEventListener("change", refreshDashboard);
  });

  document.querySelector("#reset-filters").addEventListener("click", function() {
    ["#filter-year", "#filter-region", "#filter-company", "#filter-slot"].forEach(function(id) {
      document.querySelector(id).value = "all";
    });
    refreshDashboard();
  });

  bindTabs();
  await refreshDashboard();
}

init().catch(function(error) {
  console.error(error);
  setConnectionStatus({ connected: false, exists: true, error: error.message });
});
