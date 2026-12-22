(() => {
  "use strict";

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => [...document.querySelectorAll(sel)];
  const money = (n) =>
    n == null ? "n/a" : `$${Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const signed = (n) => `${n >= 0 ? "+" : ""}${money(n)}`;
  const esc = (t) =>
    String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const I18N = {
    id: {
      riskHdr: "RISK & AKUN",
      ecoHdr: "ECO · NEWS RED FOLDER & AGENDA",
      settingsHdr: "⚙ SETTINGS · KONFIGURASI TERMINAL",
      close: "✕ TUTUP",
      save: "SIMPAN",
      exportJson: "EXPORT JSON",
      tabAccounts: "Akun & MT5",
      tabMarket: "Watchlist & EA",
      tabNews: "Berita & Macro",
      tabChat: "AI Chat & Webhook",
      tabMcp: "MCP Servers",
      tabUi: "Tampilan & Reset",
      chatPlaceholder: "Ketik pesan...",
      chatSend: "SEND",
      eaLiveNote: "LAMPU LIVE DARI MT5 + HEARTBEAT EA",
      eaOffNote: "HEARTBEAT EA · MT5 TIDAK JALAN",
      noCandle: "tanpa candle live (MT5 tidak jalan)",
      candleLive: "candle MT5 {tf} live · EMA20/50",
      candleHint: "candle live muncul saat MT5 jalan",
      riskOk: "AMAN · FLAT",
      noData: "NO DATA",
      balEq: "Balance / Equity",
      remTarget: "Kurang Target",
      toTarget: "Ke",
      profitTarget: "Profit Target",
      dailyBuf: "Daily Loss Buffer",
      maxBuf: "Max Loss Buffer",
      days: "Hari",
      noEq: "Kurva ekuitas menunggu riwayat trade.",
      noStrat: "Belum ada data strategi.",
      newsToday: "{n} NEWS BERDAMPAK TINGGI HARI INI",
      newsWeek: "{n} NEWS HIGH TERDEKAT (MINGGU INI)",
      noNews: "Tidak ada berita HIGH minggu ini.",
      noMsg: "belum ada pesan.",
      noBias: "BIAS PAIR: belum ada data",
      demoLocal: "DEMO LOKAL",
      whActive: "WEBHOOK AKTIF",
      aiDirect: "AI DIRECT",
      loadingCfg: "Memuat konfigurasi...",
      loadCfgErr: "Gagal memuat config.",
      saving: "Menyimpan...",
      saved: "Tersimpan!",
      saveErr: "Gagal menyimpan.",
      netErr: "Error jaringan.",
      langLabel: "Bahasa / Language",
      brandLabel: "Nama Brand Topbar",
      tagLabel: "Tag Singkat (2-3 huruf)",
      tzLabel: "Zona Waktu (IANA)",
      refLabel: "Interval Refresh (detik)",
      localData: "Manajemen Data Lokal",
      clearChat: "Bersihkan Riwayat AI chat",
      chatCleared: "Riwayat AI chat dibersihkan.",
      biasLabel: "BIAS",
      stratTitle: "STRATEGI",
    },
    en: {
      riskHdr: "RISK & ACCOUNT",
      ecoHdr: "ECO · HIGH-IMPACT NEWS & AGENDA",
      settingsHdr: "⚙ SETTINGS · TERMINAL CONFIGURATION",
      close: "✕ CLOSE",
      save: "SAVE",
      exportJson: "EXPORT JSON",
      tabAccounts: "Accounts & MT5",
      tabMarket: "Watchlist & EA",
      tabNews: "News & Macro",
      tabChat: "AI Chat & Webhook",
      tabMcp: "MCP Servers",
      tabUi: "Display & Reset",
      chatPlaceholder: "Type a message...",
      chatSend: "SEND",
      eaLiveNote: "LIVE LAMPS FROM MT5 + EA HEARTBEAT",
      eaOffNote: "EA HEARTBEAT · MT5 NOT RUNNING",
      noCandle: "no live candles (MT5 not running)",
      candleLive: "MT5 {tf} live candles · EMA20/50",
      candleHint: "live candles appear when MT5 is running",
      riskOk: "SAFE · FLAT",
      noData: "NO DATA",
      balEq: "Balance / Equity",
      remTarget: "To Target",
      toTarget: "Goal",
      profitTarget: "Profit Target",
      dailyBuf: "Daily Loss Buffer",
      maxBuf: "Max Loss Buffer",
      days: "Days",
      noEq: "Equity curve awaits trade history.",
      noStrat: "No strategy data yet.",
      newsToday: "{n} HIGH-IMPACT NEWS TODAY",
      newsWeek: "{n} UPCOMING HIGH NEWS (THIS WEEK)",
      noNews: "No HIGH-impact news this week.",
      noMsg: "no messages yet.",
      noBias: "PAIR BIAS: no data yet",
      demoLocal: "LOCAL DEMO",
      whActive: "WEBHOOK ACTIVE",
      aiDirect: "AI DIRECT",
      loadingCfg: "Loading configuration...",
      loadCfgErr: "Failed to load config.",
      saving: "Saving...",
      saved: "Saved!",
      saveErr: "Save failed.",
      netErr: "Network error.",
      langLabel: "Language / Bahasa",
      brandLabel: "Topbar Brand Name",
      tagLabel: "Short Tag (2-3 chars)",
      tzLabel: "Timezone (IANA)",
      refLabel: "Refresh Interval (sec)",
      localData: "Local Data Management",
      clearChat: "Clear AI chat history",
      chatCleared: "AI chat history cleared.",
      biasLabel: "BIAS",
      stratTitle: "STRATEGIES",
    },
  };

  const state = {
    data: null,
    selected: "USDJPY",
    channel: "daily-report",
    accountId: "",
    cfgDraft: null,
    cfgTab: "accounts",
    lang: localStorage.getItem("ea_terminal_lang") || "",
  };

  const tr = (key, vars = {}) => {
    const lang = state.lang === "en" ? "en" : "id";
    let s = I18N[lang][key] || I18N.id[key] || key;
    for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v));
    return s;
  };

  function applyStaticLang() {
    document.documentElement.lang = state.lang === "en" ? "en" : "id";
    if ($("#langBtn")) $("#langBtn").textContent = (state.lang === "en" ? "EN" : "ID");
    if ($("#hdrRisk")) $("#hdrRisk").textContent = tr("riskHdr");
    if ($("#hdrEco")) $("#hdrEco").textContent = tr("ecoHdr");
    if ($("#hdrSettings")) $("#hdrSettings").textContent = tr("settingsHdr");
    if ($("#settingsClose")) $("#settingsClose").textContent = tr("close");
    if ($("#settingsSaveBtn")) $("#settingsSaveBtn").textContent = tr("save");
    if ($("#exportCfgBtn")) $("#exportCfgBtn").textContent = tr("exportJson");
    if ($("#stabAccounts")) $("#stabAccounts").textContent = tr("tabAccounts");
    if ($("#stabMarket")) $("#stabMarket").textContent = tr("tabMarket");
    if ($("#stabNews")) $("#stabNews").textContent = tr("tabNews");
    if ($("#stabChat")) $("#stabChat").textContent = tr("tabChat");
    if ($("#stabMcp")) $("#stabMcp").textContent = tr("tabMcp");
    if ($("#stabUi")) $("#stabUi").textContent = tr("tabUi");
    if ($("#chatInput")) $("#chatInput").placeholder = tr("chatPlaceholder");
    if ($("#chatSend")) $("#chatSend").textContent = tr("chatSend");
  }

  // ------------------------------------------------------------- data
  async function loadStatus(force = false) {
    try {
      const btn = $("#refreshBtn");
      if (btn && force) btn.classList.add("spinning");
      const qs = new URLSearchParams();
      if (force) qs.set("force", "1");
      if (state.accountId) qs.set("account", state.accountId);
      const url = qs.toString() ? `/api/status?${qs.toString()}` : "/api/status";
      const res = await fetch(url, { cache: "no-store" });
      state.data = await res.json();
      if (!state.lang && state.data?.app?.language) {
        state.lang = state.data.app.language === "en" ? "en" : "id";
      }
      if (!state.lang) state.lang = "id";
      if (!state.accountId && state.data.active_account) state.accountId = state.data.active_account;
      const pairs = state.data.fundednext.available ? state.data.fundednext.by_symbol.map((x) => x.symbol) : [];
      if (pairs.length && !pairs.includes(state.selected)) state.selected = pairs[0];
      renderAll();
      if (force) loadChat();
    } catch (err) {
      console.error(err);
    } finally {
      const btn = $("#refreshBtn");
      if (btn) btn.classList.remove("spinning");
    }
  }

  function renderAll() {
    if (!state.data) return;
    applyStaticLang();
    renderBrandAndAccounts();
    renderTicker();
    renderEa();
    renderBiases();
    renderChart();
    renderRisk();
    renderStrategies();
    renderNews();
    renderChatStatus();
    renderFooter();
  }

  function renderBrandAndAccounts() {
    const app = state.data?.app || {};
    if (app.brand_name && $("#brandName")) $("#brandName").textContent = app.brand_name;
    if (app.brand_tag && $("#brandTag")) $("#brandTag").textContent = app.brand_tag;
    if (app.ai_tab_label && $("#aiChatTab")) $("#aiChatTab").textContent = app.ai_tab_label;
    const sw = $("#acctSwitch");
    if (!sw) return;
    const list = state.data?.accounts || [];
    if (list.length <= 1) {
      sw.innerHTML = "";
      return;
    }
    sw.innerHTML = list
      .map(
        (a) =>
          `<button type="button" class="acct-btn ${a.id === state.accountId ? "active" : ""}" data-acct="${esc(a.id)}">${esc(a.label)}</button>`
      )
      .join("");
  }

  function renderBiases() {
    const strip = $("#biasStrip");
    if (!strip) return;
    const list = state.data?.biases || [];
    if (!list.length) {
      strip.innerHTML = `<span class="neu" style="font-size:8px">${tr("noBias")}</span>`;
      return;
    }
    const src = list[0]?.source === "mt5" ? "MT5 EMA20/50" : "DAILY REPORT";
    strip.innerHTML = `
      <div class="bias-group">
        <span class="bias-lbl">${tr("biasLabel")}</span>
        ${list
          .map((b) => {
            const isBull = String(b.bias).toUpperCase().includes("BULL");
            const cls = isBull ? "bias-bull" : "bias-bear";
            return `<span class="bias-chip ${cls}"><strong>${esc(b.symbol)}:</strong> ${esc(b.bias)}</span>`;
          })
          .join("")}
      </div>
      <span class="neu" style="font-size:8px">${src}</span>`;
  }

  // ----------------------------------------------------------- ticker
  function renderTicker() {
    const s = state.data;
    const fn = s.fundednext.available ? s.fundednext : null;
    const left = [];
    if (fn) {
      for (const sym of fn.by_symbol) {
        const tick = s.mt5.ticks[sym.symbol];
        const price = tick ? tick.bid : sym.last_price;
        left.push(`<span class="tick-item"><span class="tick-sym">${sym.symbol}</span> <span class="neu">${price ?? "--"}</span></span>`);
      }
    }
    for (const [sym, m] of Object.entries(s.mt5.market || {})) {
      left.push(`<span class="tick-item"><span class="tick-sym">${sym}</span> <span class="${m.bias === "BULL" ? "up" : "down"}">${m.bias}</span></span>`);
    }
    const high = s.news.filter((n) => n.impact === "HIGH").length;
    const nextNews = getNextHighNews(s.news);
    const cd = nextNews ? formatCountdown(nextNews.ts * 1000 - Date.now()) : null;
    const srcTag = s.news_source === "live" ? "LIVE" : s.news_source === "cache" ? "CACHE" : "CONTOH";
    if (nextNews && cd) {
      const urgCls = cd.urgent ? "down news-pulse" : cd.soon ? "warn" : "neu";
      left.push(`<span class="tick-item"><span class="tick-sym">RED</span> <span class="${urgCls}">${cd.short}</span></span>`);
    } else {
      left.push(`<span class="tick-item"><span class="tick-sym">RED-NEWS</span> <span class="down">${high} (${srcTag})</span></span>`);
    }

    const sessions = getMarketSessions();
    left.push(
      `<span class="tick-item sess-wrap">${sessions
        .map((x) => `<span class="sess-chip ${x.open ? "sess-on" : "sess-off"}">${x.code}</span>`)
        .join("")}</span>`
    );
    $("#tickerLeft").innerHTML = left.join("");
    const d = new Date();
    $("#tickerRight").textContent =
      `LIVE · ${d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" }).toUpperCase()} · ${d.toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour12: false })} WIB`;
  }

  function getMarketSessions() {
    const now = new Date();
    const minUtc = now.getUTCHours() * 60 + now.getUTCMinutes();
    const inRange = (start, end) => minUtc >= start && minUtc < end;
    return [
      { code: "ASIA", open: inRange(0, 9 * 60) },
      { code: "LDN", open: inRange(8 * 60, 16 * 60 + 30) },
      { code: "NY", open: inRange(13 * 60, 22 * 60) },
    ];
  }

  function getNextHighNews(list) {
    const nowMs = Date.now();
    const upcoming = (list || [])
      .filter((n) => n.impact === "HIGH" && n.ts && n.ts * 1000 > nowMs - 60_000)
      .sort((a, b) => a.ts - b.ts);
    return upcoming[0] || null;
  }

  function formatCountdown(ms) {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const days = Math.floor(totalSec / 86400);
    const hrs = Math.floor((totalSec % 86400) / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    const totalMin = totalSec / 60;
    let short = "";
    if (days > 0) short = `${days}h ${hrs}j`;
    else if (hrs > 0) short = `${hrs}j ${mins}m`;
    else if (totalSec > 0) short = `${mins}m ${String(secs).padStart(2, "0")}d`;
    else short = "RILIS!";
    return { short, urgent: totalMin <= 15, soon: totalMin <= 60 };
  }

  // --------------------------------------------------------------- EA
  function renderEa() {
    const s = state.data;
    const mt5 = s.mt5;
    const chips = [];
    const login = mt5.account?.login ?? s.fundednext.login ?? "";
    chips.push(`<span class="ea-chip ${mt5.connected ? "online" : "offline"}"><span class="lamp ${mt5.connected ? "lamp-on" : "lamp-off"}"></span><strong>MT5</strong> ${mt5.connected ? "ONLINE" : "OFFLINE"}${login ? ` (${login})` : ""}</span>`);
    for (const ea of s.ea.eas) {
      const cls = ea.status === "ON" ? "online" : ea.status === "PAUSED" ? "paused" : "offline";
      const lamp = ea.status === "ON" ? "lamp-on" : ea.status === "PAUSED" ? "lamp-pause" : "lamp-off";
      chips.push(`<span class="ea-chip ${cls}"><span class="lamp ${lamp}"></span>${esc(ea.name)}: <strong>${ea.status}</strong></span>`);
    }
    const posCount = (mt5.positions || []).length;
    const fpnl = Number(mt5.floating_pnl || 0);
    const posCls = !mt5.connected ? "offline" : posCount === 0 ? "online" : fpnl >= 0 ? "online" : "offline";
    const posTxt = !mt5.connected ? "POS: n/a" : posCount === 0 ? "POS: 0 FLAT" : `POS: ${posCount} (${signed(fpnl)})`;
    chips.push(`<span class="ea-chip ${posCls}"><strong>${posTxt}</strong></span>`);
    $("#eaGroup").innerHTML = chips.join("");
    $("#eaNote").textContent = mt5.connected
      ? tr("eaLiveNote")
      : tr("eaOffNote");
  }

  // ------------------------------------------------------------ chart
  function renderChart() {
    const s = state.data;
    const sym = state.selected;
    const market = s.mt5.market[sym];
    const row = s.fundednext.available ? s.fundednext.by_symbol.find((x) => x.symbol === sym) : null;

    $("#chartPair").textContent = sym;
    $("#pairTitle").textContent = sym;
    $("#pairMeta").textContent = row ? `${row.trades} trd · ${signed(row.net)}` : "";
    const biasEl = $("#pairBias");
    if (market) {
      biasEl.textContent = market.bias === "BULL" ? "BULLISH" : "BEARISH";
      biasEl.className = "pill " + (market.bias === "BULL" ? "pill-bull" : "pill-bear");
      $("#chartSrc").textContent = tr("candleLive", { tf: market.tf });
    } else {
      const guess = row && row.last_side ? (row.last_side === "Buy" ? "BULLISH" : "BEARISH") : tr("noData");
      biasEl.textContent = guess;
      biasEl.className = "pill " + (guess === "BULLISH" ? "pill-bull" : guess === "BEARISH" ? "pill-bear" : "pill-warn");
      $("#chartSrc").textContent = tr("noCandle");
    }

    const pairs = s.fundednext.available ? s.fundednext.by_symbol.map((x) => x.symbol) : [];
    $("#tfGroup").innerHTML = pairs
      .map((p) => {
        const base = p.slice(0, 3) === "USD" ? p.slice(3) : p.slice(0, 3);
        return `<button class="tf-btn ${p === sym ? "active" : ""}" data-pair="${p}">${base}</button>`;
      })
      .join("");

    drawCandles(market ? market.candles : []);
    renderMacro();
  }

  function renderMacro() {
    const box = $("#macroStrip");
    if (!box) return;
    const items = state.data?.macro || [];
    if (!items.length) {
      box.innerHTML = `<span class="neu" style="font-size:8px">DXY / US10Y belum tersedia</span>`;
      return;
    }
    box.innerHTML = items
      .map((m) => {
        const up = m.chg_pct >= 0;
        const col = up ? "#22c55e" : "#ef4444";
        const cls = up ? "up" : "down";
        const pts = m.spark || [];
        let svg = "";
        if (pts.length >= 2) {
          const W = 72, H = 18;
          const hi = Math.max(...pts), lo = Math.min(...pts);
          const span = hi - lo || 1;
          const coords = pts
            .map((v, i) => `${((i / (pts.length - 1)) * (W - 2) + 1).toFixed(1)},${(H - 2 - ((v - lo) / span) * (H - 4)).toFixed(1)}`)
            .join(" ");
          svg = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" class="macro-svg"><polyline points="${coords}" fill="none" stroke="${col}" stroke-width="1.3"/></svg>`;
        }
        return `<div class="macro-item">
          <div>
            <span class="macro-lbl">${esc(m.label)}</span>
            <span class="macro-val">${m.price}${esc(m.unit || "")}</span>
            <span class="${cls}" style="font-size:7.5px">${up ? "+" : ""}${m.chg_pct}%</span>
          </div>
          ${svg}
        </div>`;
      })
      .join("");
  }

  function drawCandles(candles) {
    const svg = $("#candleSvg");
    const ns = "http://www.w3.org/2000/svg";
    const W = 420, H = 124;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.innerHTML = "";
    for (let y = 24; y <= 96; y += 24) {
      const line = document.createElementNS(ns, "line");
      line.setAttribute("x1", 0); line.setAttribute("x2", W);
      line.setAttribute("y1", y); line.setAttribute("y2", y);
      line.setAttribute("stroke", "#191d24");
      svg.appendChild(line);
    }
    if (!candles.length) {
      const txt = document.createElementNS(ns, "text");
      txt.setAttribute("x", 14); txt.setAttribute("y", 24);
      txt.setAttribute("fill", "#8b92a2"); txt.setAttribute("font-size", "9");
      txt.textContent = tr("candleHint");
      svg.appendChild(txt);
      return;
    }
    const highs = candles.map((c) => c.h), lows = candles.map((c) => c.l);
    const hi = Math.max(...highs), lo = Math.min(...lows);
    const span = hi - lo || 1;
    const pad = 10;
    const toY = (v) => H - pad - ((v - lo) / span) * (H - pad * 2);
    const step = (W - 20) / candles.length;

    const poly = document.createElementNS(ns, "polyline");
    poly.setAttribute("points", candles.map((c, i) => `${10 + i * step + step / 2},${toY(c.c)}`).join(" "));
    poly.setAttribute("fill", "none"); poly.setAttribute("stroke", "#ff9e2c");
    poly.setAttribute("stroke-width", "1"); poly.setAttribute("stroke-dasharray", "3 3");
    poly.setAttribute("opacity", "0.7");
    svg.appendChild(poly);

    const bw = Math.max(2, Math.min(10, step * 0.6));
    for (const [i, c] of candles.entries()) {
      const x = 10 + i * step + step / 2;
      const color = c.c >= c.o ? "#22c55e" : "#ef4444";
      const wick = document.createElementNS(ns, "line");
      wick.setAttribute("x1", x); wick.setAttribute("x2", x);
      wick.setAttribute("y1", toY(c.h)); wick.setAttribute("y2", toY(c.l));
      wick.setAttribute("stroke", color); wick.setAttribute("stroke-width", "1.2");
      svg.appendChild(wick);
      const rect = document.createElementNS(ns, "rect");
      rect.setAttribute("x", x - bw / 2);
      rect.setAttribute("y", toY(Math.max(c.o, c.c)));
      rect.setAttribute("width", bw);
      rect.setAttribute("height", Math.max(1.5, Math.abs(toY(c.o) - toY(c.c))));
      rect.setAttribute("fill", color);
      svg.appendChild(rect);
    }
  }

  // ------------------------------------------------------------- risk
  function renderRisk() {
    const fn = state.data.fundednext;
    const body = $("#riskBody");
    const pill = $("#riskPill");
    if (!fn.available) {
      pill.textContent = tr("noData");
      pill.className = "pill pill-high";
      body.innerHTML = `<div class="down" style="font-size:9px">${esc(fn.error)}</div>`;
      return;
    }
    const pct = Math.min(100, Math.max(0, fn.profit_pct || 0));
    const remaining = Math.max(0, (fn.profit_target || 0) - fn.profit);
    pill.textContent = tr("riskOk");
    pill.className = "pill pill-ok";
    body.innerHTML = `
      <div class="kpi-row">
        <div class="kpi">
          <div class="kpi-lbl">${tr("balEq")}</div>
          <div class="kpi-val">${money(fn.balance)}</div>
          <div class="kpi-sub up">${signed(fn.profit)} (+${(100 * fn.profit / fn.initial_balance).toFixed(2)}%)</div>
        </div>
        <div class="kpi">
          <div class="kpi-lbl">${tr("remTarget")}</div>
          <div class="kpi-val" style="color:var(--amber)">${money(remaining)}</div>
          <div class="kpi-sub">${tr("toTarget")} ${money(fn.initial_balance + fn.profit_target)}</div>
        </div>
      </div>
      <div class="bar-row">
        <div class="bar-lbl"><span>${tr("profitTarget")}</span><span style="color:var(--amber);font-weight:700">${pct}%</span></div>
        <div class="bar-track"><div class="bar-fill-amber" style="width:${pct}%"></div></div>
      </div>
      <div class="bar-row">
        <div class="bar-lbl"><span>${tr("dailyBuf")} (${money(fn.daily_loss_limit)})</span><span class="up">${money(fn.daily_loss_buffer)}</span></div>
        <div class="bar-track"><div class="bar-fill-green" style="width:100%"></div></div>
      </div>
      <div class="bar-row">
        <div class="bar-lbl"><span>${tr("maxBuf")} (${money(fn.max_loss_limit)})</span><span class="up">${money(fn.max_loss_buffer)}</span></div>
        <div class="bar-track"><div class="bar-fill-green" style="width:100%"></div></div>
      </div>
      <div class="chip-strip">
        <span>${tr("days")}: <strong class="up">${fn.trading_days}/${fn.min_trading_days}</strong></span>
        <span>${fn.trade_count} trd · WR <strong>${fn.win_rate}%</strong> · PF <strong>${fn.profit_factor}</strong></span>
      </div>
      <div class="eq-box" id="eqBox"></div>`;
    drawEquityMini(fn);
  }

  function drawEquityMini(fn) {
    const box = $("#eqBox");
    if (!box) return;
    const pts = fn.equity_curve || [];
    if (pts.length < 2) {
      box.innerHTML = `<span class="neu" style="font-size:8px">${tr("noEq")}</span>`;
      return;
    }
    const W = 400, H = 56, padX = 4, padY = 6;
    const initBal = Number(fn.initial_balance || pts[0].v);
    const target = initBal + Number(fn.profit_target || 0);
    const vals = pts.map((p) => p.v);
    const rawHi = Math.max(...vals, target || -Infinity);
    const rawLo = Math.min(...vals, initBal);
    const margin = Math.max((rawHi - rawLo) * 0.08, 10);
    const hi = rawHi + margin;
    const lo = rawLo - margin;
    const span = hi - lo || 1;
    const toX = (i) => padX + (i / (pts.length - 1)) * (W - padX * 2);
    const toY = (v) => H - padY - ((v - lo) / span) * (H - padY * 2);

    const midVal = (rawHi + rawLo) / 2;
    const gridLines = [
      { y: toY(rawHi), col: "#1f2530", dash: "" },
      { y: toY(midVal), col: "#191e27", dash: "2 3" },
      { y: toY(initBal), col: "#374151", dash: "2 2" },
    ];
    const targetY = target > lo && target < hi ? toY(target) : null;
    const poly = pts.map((p, i) => `${toX(i).toFixed(1)},${toY(p.v).toFixed(1)}`).join(" ");
    const baseY = toY(initBal).toFixed(1);
    const area = `${padX},${baseY} ${poly} ${W - padX},${baseY}`;
    const last = pts[pts.length - 1];
    const lineCol = last.v >= initBal ? "#22c55e" : "#ef4444";

    box.innerHTML = `
      <div class="eq-hdr">
        <span>EQUITY CURVE (${pts.length - 1} TRD)</span>
        <span class="eq-meta">
          <span class="neu">Start ${money(initBal)}</span>
          <span>Target <strong style="color:var(--amber)">${money(target)}</strong></span>
          <span>Max DD <strong class="down">${money(fn.max_closed_dd)}</strong></span>
        </span>
      </div>
      <div class="eq-canvas">
        <svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" preserveAspectRatio="none" class="eq-svg">
          <defs>
            <linearGradient id="eqGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="${lineCol}" stop-opacity="0.16"/>
              <stop offset="100%" stop-color="${lineCol}" stop-opacity="0.01"/>
            </linearGradient>
          </defs>
          ${gridLines.map((g) => `<line x1="${padX}" x2="${W - padX}" y1="${g.y.toFixed(1)}" y2="${g.y.toFixed(1)}" stroke="${g.col}" stroke-width="0.7" ${g.dash ? `stroke-dasharray="${g.dash}"` : ""} vector-effect="non-scaling-stroke"/>`).join("")}
          <polygon points="${area}" fill="url(#eqGrad)"/>
          ${targetY != null ? `<line x1="${padX}" x2="${W - padX}" y1="${targetY.toFixed(1)}" y2="${targetY.toFixed(1)}" stroke="#ff9e2c" stroke-width="0.9" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"/>` : ""}
          <polyline points="${poly}" fill="none" stroke="${lineCol}" stroke-width="1.1" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
        </svg>
      </div>`;
  }

  // ----------------------------------------------------- strategies
  function renderStrategies() {
    const s = state.data;
    const tbody = $("#stratRows");
    const mt5 = s.mt5.strategies;
    const fn = s.fundednext;
    const mon = s.monitor || {};
    $("#stratTitle").textContent = mt5.length
      ? `STRATEGI MT5 (${mt5.reduce((a, x) => a + x.trades, 0)} TRADE)`
      : mon.available
      ? `STRATEGI MT5 · MONITOR ${mon.overall || ""}`
      : fn.available ? `PER PAIR · FUNDEDNEXT (${fn.trade_count} TRADE)` : "STRATEGI";
    $("#stratSub").textContent = s.mt5.connected
      ? "MT5 live"
      : mon.available
      ? mon.updated || "cached monitor"
      : fn.available ? `sync ${fn.updated_date}` : "";

    if (mt5.length) {
      const eaMap = Object.fromEntries(s.ea.eas.map((e) => [e.name, e.status]));
      tbody.innerHTML = mt5
        .map((x) => {
          const st = eaMap[x.name] || "OFFLINE";
          const cls = st === "ON" ? "lamp-on" : st === "PAUSED" ? "lamp-pause" : "lamp-off";
          const col = st === "ON" ? "up" : st === "PAUSED" ? "warn" : "down";
          return `<tr>
            <td><strong>${esc(x.name)}</strong> <span class="neu">${x.symbol.replace("USD", "")}</span></td>
            <td class="r"><span class="lamp ${cls}"></span><span class="${col}">${st.slice(0, 3)}</span></td>
            <td class="r">${x.trades}</td>
            <td class="r">${x.win_rate}%</td>
            <td class="r ${x.net_profit >= 0 ? "up" : "down"}">${signed(x.net_profit)}</td>
            <td class="r">${x.profit_factor ?? "-"}</td>
          </tr>`;
        })
        .join("");
      return;
    }

    if (mon.available && mon.rows.length) {
      const ths = $$("#stratRows").length ? document.querySelectorAll(".row2 table thead th") : [];
      if (ths.length >= 6) {
        ths[3].textContent = "PF20";
        ths[4].textContent = "Net10";
        ths[5].textContent = "PF";
      }
      tbody.innerHTML = mon.rows
        .map((x) => {
          const st = (x.status || "HIJAU").toUpperCase();
          const cls = st === "HIJAU" ? "lamp-on" : st === "KUNING" ? "lamp-pause" : "lamp-off";
          const col = st === "HIJAU" ? "up" : st === "KUNING" ? "warn" : "down";
          const netNum = parseFloat(String(x.net10 || "0").replace(/[^0-9.\-]/g, "")) || 0;
          return `<tr>
            <td><strong>${esc(x.name)}</strong> <span class="neu">${esc(x.symbol.replace("USD", ""))}</span></td>
            <td class="r"><span class="lamp ${cls}"></span><span class="${col}">${st}</span></td>
            <td class="r">${esc(x.trades)}</td>
            <td class="r">${esc(x.pf20)}</td>
            <td class="r ${netNum >= 0 ? "up" : "down"}">${esc(x.net10)}</td>
            <td class="r">${esc(x.pf)}</td>
          </tr>`;
        })
        .join("");
      return;
    }

    if (!fn.available) {
      tbody.innerHTML = `<tr><td colspan="6" class="neu">${tr("noStrat")}</td></tr>`;
      return;
    }
    tbody.innerHTML = fn.by_symbol
      .map((x) => {
        const pf = x.trades ? (x.net / Math.max(1, x.trades)).toFixed(2) : "-";
        return `<tr>
          <td><strong>${x.symbol}</strong></td>
          <td class="r"><span class="neu">FN</span></td>
          <td class="r">${x.trades}</td>
          <td class="r">${x.win_rate}%</td>
          <td class="r ${x.net >= 0 ? "up" : "down"}">${signed(x.net)}</td>
          <td class="r">avg ${pf}</td>
        </tr>`;
      })
      .join("");
  }

  // ------------------------------------------------------------- news
  function renderNews() {
    const s = state.data;
    const high = s.news.filter((n) => n.impact === "HIGH");
    const src = s.news_source || "contoh";
    const srcLabel = src === "live" ? "LIVE FF" : src === "cache" ? "CACHE FF" : "CONTOH";
    const srcCls = src === "live" ? "pill-ok" : src === "cache" ? "pill-warn" : "pill-high";
    const hasToday = high.some((n) => n.is_today);
    const nextNews = getNextHighNews(high);
    const cd = nextNews ? formatCountdown(nextNews.ts * 1000 - Date.now()) : null;
    const cdBadge = cd
      ? ` <span class="pill ${cd.urgent ? "pill-high news-pulse" : cd.soon ? "pill-warn" : "pill-ok"}" id="newsCountdown">NEXT ${cd.short}</span>`
      : "";
    const hdrText = hasToday
      ? tr("newsToday", { n: high.length })
      : tr("newsWeek", { n: high.length });
    $("#ecoSub").textContent = `News = ${high.length} HIGH (${srcLabel})`;
    $("#newsList").innerHTML = high.length
      ? `<div class="news-alert"><span>${hdrText}</span><span>${cdBadge} <span class="pill ${srcCls}">${srcLabel}</span></span></div>
        <table>${high
          .map(
            (n) => {
              const dt = n.date_label ? `${esc(n.date_label)} ` : "";
              const meta = [n.country, n.forecast ? `fc ${esc(n.forecast)}` : ""].filter(Boolean).join(" · ");
              return `<tr>
            <td style="color:var(--amber);font-weight:700;white-space:nowrap">${dt}${n.time_wib} WIB <span class="neu">(${n.time_utc} UTC)</span></td>
            <td>${esc(n.title)}${meta ? ` · <span class="neu">${meta}</span>` : ""}</td>
            <td class="r"><span class="pill pill-high">${n.impact}</span></td>
          </tr>`;
            }
          )
          .join("")}</table>`
      : `<div class="neu">${tr("noNews")}</div>`;
    $("#agendaBox").innerHTML = s.agenda
      .map((a) => `<div class="agenda-line"><span class="agenda-dt">${esc(a.date)}</span><span>${esc(a.text)}</span></div>`)
      .join("");
  }

  function renderChatStatus() {
    const s = state.data;
    const pill = $("#chatPill");
    if (!pill) return;
    if (s.chat_mode === "ai_direct") {
      pill.textContent = tr("aiDirect");
      pill.className = "pill pill-ok";
    } else if (s.chat_configured) {
      pill.textContent = tr("whActive");
      pill.className = "pill pill-ok";
    } else {
      pill.textContent = tr("demoLocal");
      pill.className = "pill pill-warn";
    }
  }

  // ------------------------------------------------------------- chat
  async function loadChat() {
    try {
      const res = await fetch("/api/chat", { cache: "no-store" });
      const { messages } = await res.json();
      const log = $("#chatLog");
      const nearBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 40;
      const shown = messages.filter((m) => m.channel === state.channel);
      log.innerHTML = shown.length
        ? shown
            .map((m) => {
              const cls = m.role === "agent" ? "bot" : "me";
              const ts = (m.at || "").slice(11, 16);
              return `<div class="msg"><span class="msg-who ${cls}">${esc(m.author)}</span><span class="msg-ts">${ts}</span><div class="msg-txt">${esc(m.text)}</div></div>`;
            })
            .join("")
        : `<div class="msg"><span class="msg-who bot">#${state.channel}</span><div class="msg-txt neu">${tr("noMsg")}</div></div>`;
      if (nearBottom) log.scrollTop = log.scrollHeight;
    } catch (_) {}
  }

  async function sendChat() {
    const inp = $("#chatInput");
    const text = inp.value.trim();
    if (!text) return;
    inp.value = "";
    try {
      await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, channel: state.channel }),
      });
    } catch (_) {}
    loadChat();
  }

  // ----------------------------------------------------------- footer
  function renderFooter() {
    const s = state.data;
    const fn = s.fundednext;
    const parts = [];
    if (fn.available) parts.push(`FN P1 ${fn.login} · ${money(fn.balance)}`);
    parts.push(`MT5 ${s.mt5.terminal_running ? "RUNNING" : "OFFLINE"}`);
    parts.push(`update ${(s.generated_at || "").slice(11, 19)}`);
    $("#footerTime").textContent = parts.join(" · ");
  }

  // ----------------------------------------------------------- events
  let currentFocus = "all";

  function focusSection(target) {
    const term = $(".terminal");
    const el = target === "all" ? null : document.getElementById("panel-" + target);
    const active = el ? target : "all";
    currentFocus = active;

    term.classList.remove("mode-chart", "mode-risk", "mode-eco", "mode-chat", "mode-ea");
    if (active !== "all") term.classList.add("mode-" + active);
    window.scrollTo(0, 0);

    $$(".fkey[data-target]").forEach((k) => {
      const on = k.dataset.target === active;
      k.classList.toggle("active", on);
      k.setAttribute("aria-pressed", on ? "true" : "false");
    });
    $$(".panel, .sub-panel, .ea-strip").forEach((p) => {
      p.classList.remove("highlight", "focus-off");
    });
    if (!el) return;
    el.classList.add("highlight");
    if (active === "chat") setTimeout(() => $("#chatInput")?.focus(), 80);
    if (active === "chart") setTimeout(() => $(".tf-btn.active")?.focus(), 80);
  }

  // ------------------------------------------------------- settings
  async function openSettings() {
    const modal = $("#settingsModal");
    if (!modal) return;
    $("#settingsMsg").textContent = "Memuat konfigurasi...";
    modal.hidden = false;
    try {
      const res = await fetch("/api/config", { cache: "no-store" });
      state.cfgDraft = await res.json();
      state.cfgDraft._new_secret = "";
      state.cfgDraft._new_ai_key = "";
      (state.cfgDraft.mcp_servers || []).forEach((s) => { s._new_token = ""; });
      $("#settingsMsg").textContent = "";
      renderSettingsTab();
    } catch (err) {
      $("#settingsMsg").textContent = "Gagal memuat config.";
    }
  }

  function closeSettings() {
    const modal = $("#settingsModal");
    if (modal) modal.hidden = true;
  }

  function renderSettingsTab() {
    const body = $("#settingsBody");
    const c = state.cfgDraft;
    if (!body || !c) return;
    $$(".stab").forEach((t) => t.classList.toggle("active", t.dataset.stab === state.cfgTab));

    if (state.cfgTab === "accounts") {
      const accts = c.accounts || [];
      body.innerHTML = `
        <div class="set-note">Tambahkan akun prop firm / MT5 lain di sini. Jika ada 2+ akun, tombol pilih akun otomatis muncul di topbar.</div>
        ${accts
          .map(
            (a, i) => `<div class="set-card" data-ai="${i}">
              <div class="set-card-hdr">
                <strong>Akun #${i + 1}: ${esc(a.label || a.id)}</strong>
                ${accts.length > 1 ? `<button type="button" class="fkey del-acct" data-ai="${i}">Hapus</button>` : ""}
              </div>
              <div class="set-grid">
                <label>Label<input data-ak="label" data-ai="${i}" value="${esc(a.label || "")}"></label>
                <label>ID (unik)<input data-ak="id" data-ai="${i}" value="${esc(a.id || "")}"></label>
                <label class="span2">Path terminal64.exe MT5<input data-ak="mt5_terminal" data-ai="${i}" value="${esc(a.mt5_terminal || "")}"></label>
                <label class="span2">File State JSON<input data-ak="state_file" data-ai="${i}" value="${esc(a.state_file || "")}"></label>
                <label>Modal Awal ($)<input type="number" step="0.01" data-ak="initial_balance" data-ai="${i}" value="${a.initial_balance ?? ""}"></label>
                <label>Target Profit ($)<input type="number" step="0.01" data-ak="profit_target" data-ai="${i}" value="${a.profit_target ?? ""}"></label>
                <label>Daily Loss ($)<input type="number" step="0.01" data-ak="daily_loss_limit" data-ai="${i}" value="${a.daily_loss_limit ?? ""}"></label>
                <label>Max Loss ($)<input type="number" step="0.01" data-ak="max_loss_limit" data-ai="${i}" value="${a.max_loss_limit ?? ""}"></label>
                <label>Sumber Data
                  <select data-ak="data_source" data-ai="${i}">
                    <option value="json" ${(a.data_source || "json") === "json" ? "selected" : ""}>File State JSON / MT5</option>
                    <option value="mcp" ${a.data_source === "mcp" ? "selected" : ""}>MCP Prop Firm</option>
                  </select>
                </label>
                <label>MCP Server ID (bila MCP)<input data-ak="mcp_server_id" data-ai="${i}" value="${esc(a.mcp_server_id || "")}" placeholder="mis. fundednext-mcp"></label>
                <label class="span2">Nama Tool MCP (default: get_account_overview)<input data-ak="mcp_tool" data-ai="${i}" value="${esc(a.mcp_tool || "")}" placeholder="get_account_overview"></label>
              </div>
            </div>`
          )
          .join("")}
        <button type="button" class="fkey" id="addAcctBtn">+ Tambah Akun Baru</button>`;
      return;
    }

    if (state.cfgTab === "market") {
      body.innerHTML = `
        <div class="set-grid">
          <label class="span2">Watchlist Pair (pisahkan koma)<input id="setWatch" value="${esc((c.watch_symbols || []).join(", "))}"></label>
          <label class="span2">Nama EA (pisahkan koma)<input id="setEas" value="${esc((c.ea_names || []).join(", "))}"></label>
          <label class="set-check span2"><input type="checkbox" id="setAutoDisc" ${c.auto_discover_symbols !== false ? "checked" : ""}> Otomatis deteksi pair dari posisi terbuka MT5</label>
          <label class="set-check span2"><input type="checkbox" id="setMergeMag" ${c.merge_magics !== false ? "checked" : ""}> Gabungkan magic number bernama sama (mis. JPY Breakout)</label>
        </div>`;
      return;
    }

    if (state.cfgTab === "news") {
      const imps = (c.news_impacts || ["HIGH"]).map((x) => String(x).toUpperCase());
      body.innerHTML = `
        <div class="set-grid">
          <label class="span2">URL Feed Kalender Ekonomi (JSON)<input id="setNewsUrl" value="${esc(c.news_feed_url || "")}"></label>
          <label>Cache Berita (detik)<input type="number" id="setNewsTtl" value="${Number(c.news_cache_seconds || 1800)}"></label>
          <label>Cache Macro DXY/US10Y (detik)<input type="number" id="setMacroTtl" value="${Number(c.macro_cache_seconds || 900)}"></label>
          <label class="set-check"><input type="checkbox" id="impHigh" ${imps.includes("HIGH") ? "checked" : ""}> Impact HIGH</label>
          <label class="set-check"><input type="checkbox" id="impMed" ${imps.includes("MEDIUM") ? "checked" : ""}> Impact MEDIUM</label>
        </div>`;
      return;
    }

    if (state.cfgTab === "chat") {
      const prov = c.chat_provider || "openbot";
      const secStatus = c.webhook_secret_set
        ? `AKTIF (sumber: ${esc(c.webhook_secret_source)})`
        : "BELUM DISET";
      const keyStatus = c.ai_api_key_set ? "TERSIMPAN (write-only)" : "KOSONG (opsional untuk Ollama)";
      body.innerHTML = `
        <div class="set-grid">
          <label class="span2">Mode Provider AI Chat
            <select id="setChatProv">
              <option value="openbot" ${prov === "openbot" ? "selected" : ""}>OpenBot Webhook (default)</option>
              <option value="openai_compat" ${prov === "openai_compat" ? "selected" : ""}>API Model Langsung (OpenAI / OpenRouter / Gemini / Ollama)</option>
            </select>
          </label>
          <label>Label Tab AI Chat<input id="setAiLabel" value="${esc(c.ai_tab_label || "AI chat")}"></label>
          <label>Status Signing Secret<input value="${secStatus}" disabled></label>
          <label class="span2">Webhook URL (OpenBot)<input id="setWhUrl" value="${esc(c.openbot_webhook_url || "")}" placeholder="https://signal.openbot.run/v1/webhooks/..."></label>
          <label class="span2">Ganti Signing Secret (kosongkan jika tidak diubah)<input type="password" id="setWhSec" value="" placeholder="Write-only — secret lama tidak pernah ditampilkan"></label>
          <label class="span2">Base URL API Model Langsung<input id="setAiBase" value="${esc(c.ai_base_url || "http://127.0.0.1:11434/v1")}" placeholder="https://openrouter.ai/api/v1 atau http://127.0.0.1:11434/v1"></label>
          <label>Nama Model<input id="setAiModel" value="${esc(c.ai_model || "")}" placeholder="llama3.1 / gpt-4o-mini"></label>
          <label>Status API Key<input value="${keyStatus}" disabled></label>
          <label class="span2">Ganti API Key Model (kosongkan jika tidak diubah)<input type="password" id="setAiKey" value="" placeholder="Write-only — API key lama tidak pernah ditampilkan"></label>
          <label class="span2">System Prompt<textarea id="setAiSys" rows="2">${esc(c.ai_system_prompt || "")}</textarea></label>
        </div>
        <div class="set-note">Secret &amp; API key bersifat write-only dan tidak pernah dikirim kembali ke browser.</div>`;
      return;
    }

    if (state.cfgTab === "mcp") {
      const list = c.mcp_servers || [];
      body.innerHTML = `
        <div class="set-note">Hubungkan server MCP Streamable HTTP milikmu atau prop firm (mis. FundedNext MCP). Token bersifat write-only.</div>
        ${list
          .map(
            (s, i) => `<div class="set-card" data-mi="${i}">
              <div class="set-card-hdr">
                <strong>MCP #${i + 1}: ${esc(s.name || s.id)}</strong>
                <div style="display:flex;gap:4px;">
                  <button type="button" class="fkey test-mcp" data-mi="${i}">Test</button>
                  <button type="button" class="fkey del-mcp" data-mi="${i}">Hapus</button>
                </div>
              </div>
              <div class="set-grid">
                <label>Nama<input data-mk="name" data-mi="${i}" value="${esc(s.name || "")}"></label>
                <label>ID (unik)<input data-mk="id" data-mi="${i}" value="${esc(s.id || "")}"></label>
                <label class="span2">URL MCP Server<input data-mk="url" data-mi="${i}" value="${esc(s.url || "")}" placeholder="https://mcp.fundednext.com"></label>
                <label>Role
                  <select data-mk="role" data-mi="${i}">
                    <option value="propfirm" ${(s.role || "propfirm") === "propfirm" ? "selected" : ""}>Prop Firm Data</option>
                    <option value="tools" ${s.role === "tools" ? "selected" : ""}>AI Tools</option>
                  </select>
                </label>
                <label>Bearer Token (${s.token_set ? "tersimpan" : "kosong"})<input type="password" data-mk="_new_token" data-mi="${i}" value="" placeholder="Write-only"></label>
                <label class="set-check span2"><input type="checkbox" data-mk="enabled" data-mi="${i}" ${s.enabled !== false ? "checked" : ""}> Aktif</label>
              </div>
              <div class="neu" id="mcpTest-${i}" style="margin-top:4px;font-size:8px;"></div>
            </div>`
          )
          .join("")}
        <button type="button" class="fkey" id="addMcpBtn">+ Tambah MCP Server</button>`;
      return;
    }

    body.innerHTML = `
      <div class="set-grid">
        <label class="span2">${tr("langLabel")}
          <select id="setLang">
            <option value="id" ${(c.language || state.lang || "id") === "id" ? "selected" : ""}>Bahasa Indonesia (ID)</option>
            <option value="en" ${(c.language || state.lang) === "en" ? "selected" : ""}>English (EN)</option>
          </select>
        </label>
        <label>${tr("brandLabel")}<input id="setBrand" value="${esc(c.brand_name || "TRADING TERMINAL")}"></label>
        <label>${tr("tagLabel")}<input id="setTag" value="${esc(c.brand_tag || "TT")}"></label>
        <label>${tr("tzLabel")}<input id="setTz" value="${esc(c.timezone || "Asia/Jakarta")}"></label>
        <label>${tr("refLabel")}<input type="number" id="setRef" value="${Number(c.refresh_seconds || 60)}"></label>
      </div>
      <div class="set-card" style="margin-top:8px;">
        <div class="set-card-hdr"><strong>${tr("localData")}</strong></div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px;">
          <button type="button" class="fkey" id="clearAiChatBtn">${tr("clearChat")}</button>
        </div>
      </div>`;
  }

  function syncDraftFromDom() {
    const c = state.cfgDraft;
    if (!c) return;
    if (state.cfgTab === "accounts") {
      $$("#settingsBody [data-ak]").forEach((el) => {
        const i = Number(el.dataset.ai);
        const k = el.dataset.ak;
        if (!c.accounts[i]) return;
        const raw = el.value.trim();
        if (["initial_balance", "profit_target", "daily_loss_limit", "max_loss_limit"].includes(k)) {
          c.accounts[i][k] = raw === "" ? null : Number(raw);
        } else {
          c.accounts[i][k] = raw;
        }
      });
    } else if (state.cfgTab === "market") {
      c.watch_symbols = $("#setWatch").value.split(",").map((x) => x.trim().toUpperCase()).filter(Boolean);
      c.ea_names = $("#setEas").value.split(",").map((x) => x.trim()).filter(Boolean);
      c.auto_discover_symbols = $("#setAutoDisc").checked;
      c.merge_magics = $("#setMergeMag").checked;
    } else if (state.cfgTab === "news") {
      c.news_feed_url = $("#setNewsUrl").value.trim();
      c.news_cache_seconds = Number($("#setNewsTtl").value || 1800);
      c.macro_cache_seconds = Number($("#setMacroTtl").value || 900);
      const imps = [];
      if ($("#impHigh").checked) imps.push("HIGH");
      if ($("#impMed").checked) imps.push("MEDIUM");
      c.news_impacts = imps.length ? imps : ["HIGH"];
    } else if (state.cfgTab === "chat") {
      c.chat_provider = $("#setChatProv").value;
      c.ai_tab_label = $("#setAiLabel").value.trim() || "AI chat";
      c.openbot_webhook_url = $("#setWhUrl").value.trim();
      c._new_secret = $("#setWhSec").value.trim();
      c.ai_base_url = $("#setAiBase").value.trim();
      c.ai_model = $("#setAiModel").value.trim();
      c._new_ai_key = $("#setAiKey").value.trim();
      c.ai_system_prompt = $("#setAiSys").value.trim();
    } else if (state.cfgTab === "mcp") {
      $$("#settingsBody [data-mk]").forEach((el) => {
        const i = Number(el.dataset.mi);
        const k = el.dataset.mk;
        if (!c.mcp_servers[i]) return;
        c.mcp_servers[i][k] = el.type === "checkbox" ? el.checked : el.value.trim();
      });
    } else if (state.cfgTab === "ui") {
      c.language = $("#setLang")?.value === "en" ? "en" : "id";
      state.lang = c.language;
      localStorage.setItem("ea_terminal_lang", state.lang);
      c.brand_name = $("#setBrand").value.trim() || "TRADING TERMINAL";
      c.brand_tag = $("#setTag").value.trim() || "TT";
      c.timezone = $("#setTz").value.trim() || "Asia/Jakarta";
      c.refresh_seconds = Math.max(10, Number($("#setRef").value || 60));
    }
  }

  async function saveSettings() {
    if (!state.cfgDraft) return;
    syncDraftFromDom();
    const payload = { ...state.cfgDraft };
    const newSec = payload._new_secret || "";
    const newKey = payload._new_ai_key || "";
    delete payload._new_secret;
    delete payload._new_ai_key;
    delete payload.webhook_secret_set;
    delete payload.webhook_secret_source;
    delete payload.ai_api_key_set;
    if (newSec) payload.openbot_webhook_secret = newSec;
    if (newKey) payload.ai_api_key = newKey;
    payload.mcp_servers = (payload.mcp_servers || []).map((s) => {
      const item = { ...s };
      if (item._new_token) item.auth_token = item._new_token;
      delete item._new_token;
      delete item.token_set;
      return item;
    });
    $("#settingsMsg").textContent = "Menyimpan...";
    try {
      const res = await fetch("/api/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const out = await res.json();
      if (out.ok) {
        state.cfgDraft = { ...out.config, _new_secret: "", _new_ai_key: "" };
        (state.cfgDraft.mcp_servers || []).forEach((s) => { s._new_token = ""; });
        $("#settingsMsg").textContent = "Tersimpan!";
        renderSettingsTab();
        loadStatus(true);
      } else {
        $("#settingsMsg").textContent = "Gagal menyimpan.";
      }
    } catch (err) {
      $("#settingsMsg").textContent = "Error jaringan.";
    }
  }

  function exportConfig() {
    if (!state.cfgDraft) return;
    syncDraftFromDom();
    const clean = { ...state.cfgDraft };
    delete clean._new_secret;
    delete clean.openbot_webhook_secret;
    delete clean.webhook_secret_set;
    delete clean.webhook_secret_source;
    const blob = new Blob([JSON.stringify(clean, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "andre-terminal-config.json";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function bind() {
    // Tambah tombol kembali '← F1 ALL' di tiap panel saat mode layar penuh
    ["panel-chart", "panel-risk", "panel-eco", "panel-chat"].forEach((id) => {
      const hdr = document.querySelector(`#${id} .panel-hdr > span:first-child`);
      if (!hdr || hdr.querySelector(".back-all")) return;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "back-all";
      btn.textContent = "← F1 ALL";
      btn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        focusSection("all");
      });
      hdr.prepend(btn);
    });
    $$(".fkey[data-target]").forEach((b) =>
      b.addEventListener("click", () => {
        const t = b.dataset.target;
        // Klik ulang tombol F2-F5 yang sedang aktif = kembali ke ALL
        focusSection(t !== "all" && currentFocus === t ? "all" : t);
      })
    );
    $("#refreshBtn")?.addEventListener("click", () => loadStatus(true));
    $("#langBtn")?.addEventListener("click", async () => {
      state.lang = state.lang === "en" ? "id" : "en";
      localStorage.setItem("ea_terminal_lang", state.lang);
      renderAll();
      loadChat();
      try {
        await fetch("/api/config", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ language: state.lang }),
        });
      } catch (_) {}
    });
    $("#settingsBtn")?.addEventListener("click", openSettings);
    $("#settingsClose")?.addEventListener("click", closeSettings);
    $("#settingsSaveBtn")?.addEventListener("click", saveSettings);
    $("#exportCfgBtn")?.addEventListener("click", exportConfig);
    $("#acctSwitch")?.addEventListener("click", (e) => {
      const b = e.target.closest(".acct-btn");
      if (!b) return;
      state.accountId = b.dataset.acct;
      loadStatus(true);
    });
    $$(".stab").forEach((t) =>
      t.addEventListener("click", () => {
        syncDraftFromDom();
        state.cfgTab = t.dataset.stab;
        renderSettingsTab();
      })
    );
    $("#settingsBody")?.addEventListener("click", async (e) => {
      if (e.target.id === "addAcctBtn") {
        syncDraftFromDom();
        state.cfgDraft.accounts.push({
          id: `acct-${Date.now().toString(36)}`,
          label: "Akun Baru",
          mt5_terminal: "",
          state_file: "",
          initial_balance: null,
          profit_target: null,
          daily_loss_limit: null,
          max_loss_limit: null,
        });
        renderSettingsTab();
      } else if (e.target.classList.contains("del-acct")) {
        syncDraftFromDom();
        const i = Number(e.target.dataset.ai);
        state.cfgDraft.accounts.splice(i, 1);
        renderSettingsTab();
      } else if (e.target.id === "addMcpBtn") {
        syncDraftFromDom();
        state.cfgDraft.mcp_servers = state.cfgDraft.mcp_servers || [];
        state.cfgDraft.mcp_servers.push({
          id: `mcp-${Date.now().toString(36)}`,
          name: "Prop Firm MCP",
          url: "",
          role: "propfirm",
          enabled: true,
          token_set: false,
          _new_token: "",
        });
        renderSettingsTab();
      } else if (e.target.classList.contains("del-mcp")) {
        syncDraftFromDom();
        state.cfgDraft.mcp_servers.splice(Number(e.target.dataset.mi), 1);
        renderSettingsTab();
      } else if (e.target.classList.contains("test-mcp")) {
        syncDraftFromDom();
        const i = Number(e.target.dataset.mi);
        const srv = state.cfgDraft.mcp_servers[i];
        const outEl = $(`#mcpTest-${i}`);
        if (outEl) outEl.textContent = "Menguji koneksi MCP...";
        try {
          const r = await fetch("/api/mcp/test", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: srv.id, url: srv.url, auth_token: srv._new_token || "" }),
          });
          const res = await r.json();
          if (outEl) {
            outEl.className = res.ok ? "up" : "down";
            outEl.textContent = res.ok
              ? `OK (${(res.tools || []).length} tool): ${(res.tools || []).slice(0, 6).join(", ")}`
              : `Gagal: ${res.error}`;
          }
        } catch (err) {
          if (outEl) { outEl.className = "down"; outEl.textContent = "Error jaringan."; }
        }
      } else if (e.target.id === "clearAiChatBtn") {
        await fetch("/api/chat/clear", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ channel: "openbot" }),
        });
        $("#settingsMsg").textContent = "Riwayat AI chat dibersihkan.";
        loadChat();
      }
    });
    $("#settingsModal")?.addEventListener("click", (e) => {
      if (e.target.id === "settingsModal") closeSettings();
    });
    document.addEventListener("keydown", (e) => {
      const keys = { F1: "all", F2: "chart", F3: "risk", F4: "eco", F5: "chat" };
      if (keys[e.key]) { e.preventDefault(); focusSection(keys[e.key]); }
      else if (e.key === "Escape") focusSection("all");
    });
    $("#cmdInput").addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      const v = e.target.value.trim().toUpperCase();
      const hit = state.data?.fundednext?.by_symbol.find((x) => x.symbol.startsWith(v) || v.startsWith(x.symbol.slice(0, 3)));
      if (hit) { state.selected = hit.symbol; renderChart(); focusSection("chart"); }
      else if (v.startsWith("RISK") || v.startsWith("FN")) focusSection("risk");
      else if (v.startsWith("EA") || v.startsWith("MT5")) focusSection("ea");
      else if (v.startsWith("NEWS") || v.startsWith("ECO")) focusSection("eco");
      else if (v.startsWith("CHAT") || v.startsWith("DISC") || v.startsWith("OB")) focusSection("chat");
      else focusSection("all");
      e.target.value = "";
    });
    $("#tfGroup").addEventListener("click", (e) => {
      const b = e.target.closest(".tf-btn");
      if (!b) return;
      state.selected = b.dataset.pair;
      renderChart();
    });
    $$(".ctab").forEach((t) =>
      t.addEventListener("click", () => {
        state.channel = t.dataset.ch;
        $$(".ctab").forEach((x) => x.classList.toggle("active", x === t));
        loadChat();
      })
    );
    $("#chatSend").addEventListener("click", sendChat);
    $("#chatInput").addEventListener("keydown", (e) => { if (e.key === "Enter") sendChat(); });
  }

  document.addEventListener("DOMContentLoaded", () => {
    bind();
    loadStatus();
    loadChat();
    setInterval(loadStatus, 60_000);
    setInterval(loadChat, 10_000);
    setInterval(() => {
      renderTicker();
      const cdEl = $("#newsCountdown");
      if (cdEl && state.data) {
        const nxt = getNextHighNews(state.data.news);
        if (nxt) {
          const c = formatCountdown(nxt.ts * 1000 - Date.now());
          cdEl.textContent = `NEXT ${c.short}`;
          cdEl.className = "pill " + (c.urgent ? "pill-high news-pulse" : c.soon ? "pill-warn" : "pill-ok");
        }
      }
    }, 1_000);
  });
})();
