"""Andre Terminal - backend lokal (FastAPI).

Mini Bloomberg Terminal pribadi yang membaca data asli dari:
- fundednext_state.json  (akun FundedNext P1)
- MT5 lokal              (hanya kalau terminal64.exe sedang jalan)
- ea_heartbeat.json      (detak tiap EA)

Jalankan: python server.py   (lalu buka http://127.0.0.1:8765)
"""
from __future__ import annotations

import datetime as dt
import hashlib
import hmac
import json
import os
import subprocess
import threading
import time
import urllib.request
import uuid
from collections import defaultdict
from pathlib import Path

from fastapi import Body, FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

import mcp_client

BASE_DIR = Path(__file__).resolve().parent
WEB_DIR = BASE_DIR / "web"
DATA_DIR = BASE_DIR / "data"
CONFIG_FILE = BASE_DIR / "config.json"
HEARTBEAT_FILE = BASE_DIR / "ea_heartbeat.json"
AGENDA_FILE = BASE_DIR / "agenda.json"
NEWS_FILE = BASE_DIR / "news_samples.json"
NEWS_CACHE_FILE = DATA_DIR / "news_cache.json"
MACRO_CACHE_FILE = DATA_DIR / "macro_cache.json"
DAILY_REPORT_FILE = Path("")  # optional: set "daily_report_file" in config.json
MONITOR_REPORT_FILE = Path("")  # optional: set "monitor_report_file" in config.json
WEBHOOK_SECRET_FILE = Path("")  # optional: set "webhook_secret_file" in config.json
WEBHOOK_LOG_FILE = DATA_DIR / "webhook.log"
COMMON_HEARTBEAT_FILE = Path.home() / "AppData" / "Roaming" / "MetaQuotes" / "Terminal" / "Common" / "Files" / "ea_heartbeat.json"
CHAT_FILE = DATA_DIR / "chat.json"

DEFAULT_CONFIG = {
    "brand_name": "TRADING TERMINAL",
    "brand_tag": "TT",
    "ai_tab_label": "AI chat",
    "language": "en",
    "timezone": "Asia/Jakarta",
    "refresh_seconds": 60,
    "mt5_terminal": "",
    "fundednext_state": "",
    "daily_report_file": "",
    "monitor_report_file": "",
    "webhook_secret_file": "",
    "accounts": [],
    "watch_symbols": ["XAUUSD", "USDJPY", "EURUSD"],
    "auto_discover_symbols": True,
    "ea_names": ["Gotobi", "JPY Breakout", "EURUSD", "XAUbreakout4h"],
    "merge_magics": True,
    "news_feed_url": "https://nfs.faireconomy.media/ff_calendar_thisweek.json",
    "news_impacts": ["HIGH"],
    "news_cache_seconds": 1800,
    "macro_cache_seconds": 900,
    "openbot_webhook_url": "",
    "openbot_webhook_secret": "",
    "chat_provider": "openbot",  # "openbot" | "openai_compat"
    "ai_base_url": "http://127.0.0.1:11434/v1",
    "ai_model": "llama3.1",
    "ai_api_key": "",
    "ai_system_prompt": "Kamu asisten trading pribadi ringkas dalam bahasa Indonesia. Jawab tajam, praktis, dan selalu utamakan manajemen risiko.",
    "mcp_servers": [],
}


def _cfg_file(cfg: dict | None, key: str) -> Path | None:
    if cfg is None:
        cfg = load_config()
    raw = str(cfg.get(key) or "").strip()
    if not raw:
        return None
    p = Path(raw)
    return p if p.exists() else None

app = FastAPI(title="Andre Terminal", version="1.8.0")


@app.middleware("http")
async def no_cache_headers(request, call_next):
    response = await call_next(request)
    path = request.url.path
    if path == "/" or path.endswith((".js", ".css")) or path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
    return response

CACHE_SECONDS = 60
_cache = {"at": 0.0, "payload": None}
_cache_lock = threading.Lock()
_news_cache = {"at": 0.0, "items": None, "source": "contoh"}
_news_lock = threading.Lock()
_macro_cache = {"at": 0.0, "items": []}
_macro_lock = threading.Lock()

MONTHS_ID = ["JAN", "FEB", "MAR", "APR", "MEI", "JUN", "JUL", "AGU", "SEP", "OKT", "NOV", "DES"]
WIB_TZ = dt.timezone(dt.timedelta(hours=7))
COUNTRY_SYMBOLS = {
    "USD": ["XAUUSD", "USDJPY", "EURUSD"],
    "JPY": ["USDJPY"],
    "EUR": ["EURUSD"],
    "XAU": ["XAUUSD"],
    "CAD": ["USDCAD"],
    "GBP": ["GBPUSD"],
    "AUD": ["AUDUSD"],
    "NZD": ["NZDUSD"],
    "CHF": ["USDCHF"],
}


def load_json(path: Path, default):
    if not path.exists():
        return default
    try:
        return json.loads(path.read_text(encoding="utf-8-sig"))
    except (json.JSONDecodeError, OSError):
        return default


def load_config() -> dict:
    cfg = dict(DEFAULT_CONFIG)
    cfg.update(load_json(CONFIG_FILE, {}))
    if not isinstance(cfg.get("accounts"), list) or not cfg["accounts"]:
        cfg["accounts"] = [{
            "id": "default",
            "label": "FN P1 6K",
            "mt5_terminal": cfg.get("mt5_terminal", ""),
            "state_file": cfg.get("fundednext_state", ""),
            "initial_balance": None,
            "profit_target": None,
            "daily_loss_limit": None,
            "max_loss_limit": None,
            "min_trading_days": None,
        }]
    return cfg


def save_config(cfg: dict) -> None:
    CONFIG_FILE.write_text(json.dumps(cfg, indent=2, ensure_ascii=False), encoding="utf-8")


def public_config(cfg: dict) -> dict:
    """Kembalikan config aman ke browser (secret & token TIDAK pernah dikirim keluar)."""
    out = dict(cfg)
    out.pop("openbot_webhook_secret", None)
    out.pop("ai_api_key", None)
    out["webhook_secret_set"] = bool(get_webhook_secret(cfg))
    out["webhook_secret_source"] = (
        "config" if (cfg.get("openbot_webhook_secret") or "").strip()
        else ("vault" if _cfg_file(cfg, "webhook_secret_file") else "none")
    )
    out["ai_api_key_set"] = bool((cfg.get("ai_api_key") or "").strip())
    safe_mcps = []
    for s in (cfg.get("mcp_servers") or []):
        if not isinstance(s, dict):
            continue
        item = {k: v for k, v in s.items() if k != "auth_token"}
        item["token_set"] = bool((s.get("auth_token") or "").strip())
        safe_mcps.append(item)
    out["mcp_servers"] = safe_mcps
    return out


def find_mcp_server(cfg: dict, server_id: str | None) -> dict | None:
    if not server_id:
        return None
    for s in (cfg.get("mcp_servers") or []):
        if isinstance(s, dict) and s.get("id") == server_id:
            return s
    return None


def select_account(cfg: dict, account_id: str | None) -> dict:
    accounts = cfg.get("accounts") or []
    if not accounts:
        return {
            "id": "default",
            "label": "DEFAULT",
            "mt5_terminal": cfg.get("mt5_terminal", ""),
            "state_file": cfg.get("fundednext_state", ""),
        }
    if account_id:
        for a in accounts:
            if a.get("id") == account_id:
                return a
    return accounts[0]


def now_local() -> dt.datetime:
    return dt.datetime.now().astimezone()


# ---------------------------------------------------------------- MT5 ----

def mt5_running() -> bool:
    try:
        out = subprocess.run(
            ["tasklist", "/FI", "IMAGENAME eq terminal64.exe"],
            capture_output=True, text=True, timeout=10,
        ).stdout
        return "terminal64.exe" in out
    except OSError:
        return False


def ema(values: list, period: int) -> float:
    k = 2 / (period + 1)
    e = values[0]
    for v in values[1:]:
        e = v * k + e * (1 - k)
    return e


def mt5_stats(cfg: dict, account: dict | None = None) -> dict:
    acct = account or select_account(cfg, None)
    term_path = acct.get("mt5_terminal") or cfg.get("mt5_terminal") or ""
    res = {
        "terminal_running": mt5_running(),
        "connected": False,
        "account": None,
        "ticks": {},
        "market": {},
        "strategies": [],
        "positions": [],
        "floating_pnl": 0.0,
        "error": None,
    }
    if not res["terminal_running"]:
        res["error"] = "terminal MT5 tidak jalan"
        return res
    try:
        import MetaTrader5 as mt5
    except Exception as exc:  # modul belum terpasang
        res["error"] = f"modul MetaTrader5 tidak tersedia: {exc}"
        return res

    if not mt5.initialize(path=term_path):
        res["error"] = f"initialize gagal: {mt5.last_error()}"
        return res
    try:
        acc = mt5.account_info()
        if acc:
            res["connected"] = True
            res["account"] = {
                "login": acc.login,
                "server": acc.server,
                "balance": acc.balance,
                "equity": acc.equity,
                "margin_free": acc.margin_free,
                "currency": acc.currency,
            }
        watch = list(cfg.get("watch_symbols", []))
        if cfg.get("auto_discover_symbols", True):
            for p in (mt5.positions_get() or []):
                if p.symbol and p.symbol not in watch:
                    watch.append(p.symbol)
        for sym in watch:
            tick = mt5.symbol_info_tick(sym)
            if tick:
                res["ticks"][sym] = {
                    "bid": tick.bid,
                    "ask": tick.ask,
                    "time": dt.datetime.fromtimestamp(tick.time).isoformat(timespec="seconds"),
                }
            rates = mt5.copy_rates_from_pos(sym, mt5.TIMEFRAME_M15, 0, 60)
            if rates is not None and len(rates) >= 50:
                closes = [float(r["close"]) for r in rates]
                candles = [
                    {"t": int(r["time"]), "o": float(r["open"]), "h": float(r["high"]),
                     "l": float(r["low"]), "c": float(r["close"])}
                    for r in rates[-40:]
                ]
                e20, e50 = ema(closes, 20), ema(closes, 50)
                res["market"][sym] = {
                    "bias": "BULL" if e20 >= e50 else "BEAR",
                    "ema20": round(e20, 5),
                    "ema50": round(e50, 5),
                    "candles": candles,
                    "tf": "M15",
                }

        deals = mt5.history_deals_get(dt.datetime(2020, 1, 1), dt.datetime.now() + dt.timedelta(days=1)) or []
        positions = defaultdict(list)
        for d in deals:
            if d.entry in (mt5.DEAL_ENTRY_IN, mt5.DEAL_ENTRY_OUT, mt5.DEAL_ENTRY_INOUT):
                positions[d.position_id].append(d)

        groups = defaultdict(list)
        for legs in positions.values():
            if not any(x.entry == mt5.DEAL_ENTRY_OUT for x in legs):
                continue
            legs.sort(key=lambda x: x.time)
            first = legs[0]
            net = sum(x.profit + x.commission + x.swap for x in legs)
            groups[(first.magic, first.symbol)].append(net)

        names = cfg.get("ea_names", [])
        strategies = []
        for (magic, symbol), pnls in groups.items():
            wins = [p for p in pnls if p > 0]
            losses = [p for p in pnls if p < 0]
            gross_win = sum(wins)
            gross_loss = -sum(losses)
            strategies.append({
                "name": names[magic] if isinstance(names, list) and 0 <= magic < len(names) else f"Magic {magic}",
                "magic": magic,
                "symbol": symbol,
                "trades": len(pnls),
                "win_rate": round(100 * len(wins) / len(pnls), 1) if pnls else 0,
                "net_profit": round(sum(pnls), 2),
                "profit_factor": round(gross_win / gross_loss, 2) if gross_loss else None,
            })
        res["strategies"] = sorted(strategies, key=lambda s: -s["net_profit"])

        open_pos = mt5.positions_get() or []
        pos_list = []
        floating_total = 0.0
        for p in open_pos:
            pnl = float(p.profit or 0) + float(getattr(p, "swap", 0) or 0)
            floating_total += pnl
            pos_list.append({
                "ticket": p.ticket,
                "symbol": p.symbol,
                "side": "BUY" if p.type == mt5.POSITION_TYPE_BUY else "SELL",
                "volume": float(p.volume),
                "open_price": float(p.price_open),
                "current_price": float(p.price_current),
                "sl": float(p.sl or 0),
                "tp": float(p.tp or 0),
                "profit": round(pnl, 2),
            })
        res["positions"] = pos_list
        res["floating_pnl"] = round(floating_total, 2)
    finally:
        mt5.shutdown()
    return res


def cached_mt5(cfg: dict, account: dict | None = None, force: bool = False) -> dict:
    acct = account or select_account(cfg, None)
    aid = acct.get("id") or "default"
    now = time.monotonic()
    with _cache_lock:
        entry = _cache.get(aid)
        if not force and isinstance(entry, dict) and entry.get("payload") is not None and now - entry["at"] < CACHE_SECONDS:
            return entry["payload"]
    payload = mt5_stats(cfg, acct)
    with _cache_lock:
        _cache[aid] = {"at": now, "payload": payload}
    return payload


# ------------------------------------------------------------ macro ----

def macro_items(cfg: dict, force: bool = False) -> list:
    import urllib.parse

    now_mono = time.monotonic()
    ttl = int(cfg.get("macro_cache_seconds") or 900)
    with _macro_lock:
        if not force and _macro_cache["items"] and now_mono - _macro_cache["at"] < ttl:
            return _macro_cache["items"]

    symbols = [("DXY", "DX-Y.NYB", ""), ("US10Y", "^TNX", "%")]
    out = []
    for label, ticker, unit in symbols:
        url = f"https://query1.finance.yahoo.com/v8/finance/chart/{urllib.parse.quote(ticker)}?range=5d&interval=1h"
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 AndreTerminal/1.2"})
            with urllib.request.urlopen(req, timeout=6) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            res = data["chart"]["result"][0]
            meta = res["meta"]
            closes = [round(float(c), 3) for c in res["indicators"]["quote"][0]["close"] if c is not None]
            price = float(meta.get("regularMarketPrice") or (closes[-1] if closes else 0))
            prev = float(meta.get("chartPreviousClose") or price)
            chg_pct = round(100 * (price - prev) / prev, 2) if prev else 0.0
            out.append({
                "label": label,
                "price": round(price, 3),
                "unit": unit,
                "chg_pct": chg_pct,
                "spark": closes[-28:],
                "source": "live",
            })
        except Exception:
            pass

    if out:
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        MACRO_CACHE_FILE.write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
    else:
        cached = load_json(MACRO_CACHE_FILE, [])
        if isinstance(cached, list):
            for it in cached:
                it["source"] = "cache"
            out = cached

    with _macro_lock:
        _macro_cache["at"] = now_mono
        _macro_cache["items"] = out
    return out


# ------------------------------------------- monitor & daily report ----

def _merge_monitor_rows(rows: list[dict]) -> list[dict]:
    """Gabungkan baris strategi dengan nama dasar yang sama (mis. JPY Breakout (magic ...))."""
    severity = {"HIJAU": 0, "KUNING": 1, "MERAH": 2}
    groups: dict[str, list[dict]] = {}
    for r in rows:
        base = r["name"].split(" (magic ")[0].strip()
        groups.setdefault(base, []).append(r)

    merged = []
    for base, items in groups.items():
        if len(items) == 1:
            merged.append(items[0])
            continue
        total_trades = 0
        w_pf = 0.0
        w_pf20 = 0.0
        total_net10 = 0.0
        worst_status = "HIJAU"
        for it in items:
            try:
                tr = int(str(it["trades"]).strip())
            except ValueError:
                tr = 0
            try:
                pf_val = float(str(it["pf"]).replace(",", "."))
            except ValueError:
                pf_val = 0.0
            try:
                pf20_val = float(str(it["pf20"]).replace(",", "."))
            except ValueError:
                pf20_val = pf_val
            net_clean = "".join(ch for ch in str(it["net10"]) if ch.isdigit() or ch in ".-")
            try:
                net_val = float(net_clean) if net_clean else 0.0
            except ValueError:
                net_val = 0.0
            total_trades += tr
            w_pf += pf_val * max(tr, 1)
            w_pf20 += pf20_val * max(tr, 1)
            total_net10 += net_val
            st = str(it.get("status") or "HIJAU").upper()
            if severity.get(st, 0) > severity.get(worst_status, 0):
                worst_status = st

        denom = sum(max(int(str(x["trades"]).strip()) if str(x["trades"]).strip().isdigit() else 0, 1) for x in items)
        merged.append({
            "name": base,
            "symbol": items[0]["symbol"],
            "trades": str(total_trades),
            "pf": f"{w_pf / denom:.2f}" if denom else "-",
            "pf20": f"{w_pf20 / denom:.2f}" if denom else "-",
            "net10": f"${total_net10:.2f}",
            "idle": items[0].get("idle", "-"),
            "status": worst_status,
            "merged_count": len(items),
        })
    return merged


def pair_biases_from_report(cfg: dict | None = None) -> list[dict]:
    """Ambil arah teknikal per pair dari daily-report (last_report.md) sebagai fallback saat MT5 mati."""
    report_file = _cfg_file(cfg, "daily_report_file")
    if not report_file:
        return []
    try:
        text = report_file.read_text(encoding="utf-8-sig")
    except OSError:
        return []

    in_sec = False
    out = []
    for line in text.splitlines():
        s = line.strip()
        if "Arah Teknikal" in s:
            in_sec = True
            continue
        if in_sec:
            if s.startswith("**") and ("Agenda" in s or "Pengingat" in s or "5." in s):
                break
            if s.startswith("- **") and ":**" in s:
                left, right = s[4:].split(":**", 1)
                sym = left.strip().upper()
                val = right.strip().upper()
                if "BULL" in val:
                    bias = "BULLISH"
                elif "BEAR" in val:
                    bias = "BEARISH"
                else:
                    bias = val
                out.append({"symbol": sym, "bias": bias, "source": "daily-report"})
    return out


def strategy_monitor(cfg: dict | None = None) -> dict:
    monitor_file = _cfg_file(cfg, "monitor_report_file")
    if not monitor_file:
        return {"available": False, "overall": None, "updated": None, "rows": []}
    try:
        text = monitor_file.read_text(encoding="utf-8-sig")
    except OSError:
        return {"available": False, "overall": None, "updated": None, "rows": []}

    overall = None
    updated = None
    rows = []
    for line in text.splitlines():
        s = line.strip()
        if s.startswith("**Status:"):
            parts = s.split("|")
            overall = parts[0].replace("**Status:", "").replace("**", "").strip()
            if len(parts) > 1:
                updated = parts[1].strip()
        elif s.startswith("|") and not s.startswith("| :---") and not s.startswith("| Strategi"):
            cols = [c.strip() for c in s.strip("|").split("|")]
            if len(cols) >= 8:
                rows.append({
                    "name": cols[0],
                    "symbol": cols[1],
                    "trades": cols[2],
                    "pf": cols[3],
                    "pf20": cols[4],
                    "net10": cols[5],
                    "idle": cols[6],
                    "status": cols[7],
                })
    do_merge = True if cfg is None else bool(cfg.get("merge_magics", True))
    final_rows = _merge_monitor_rows(rows) if do_merge else rows
    return {"available": bool(final_rows), "overall": overall, "updated": updated, "rows": final_rows}


def daily_report_messages(cfg: dict | None = None) -> list:
    report_file = _cfg_file(cfg, "daily_report_file")
    if not report_file:
        return []
    try:
        text = report_file.read_text(encoding="utf-8-sig").strip()
    except OSError:
        return []
    if not text:
        return []
    ts = dt.datetime.fromtimestamp(report_file.stat().st_mtime).astimezone().isoformat(timespec="seconds")
    return [{
        "id": "daily-report-latest",
        "channel": "daily-report",
        "author": "Daily Report",
        "role": "agent",
        "text": text,
        "at": ts,
    }]


# ------------------------------------------------------- FundedNext ----

def fundednext(cfg: dict, account: dict | None = None) -> dict:
    acct = account or select_account(cfg, None)
    if acct.get("data_source") == "mcp" and acct.get("mcp_server_id"):
        srv = find_mcp_server(cfg, acct.get("mcp_server_id"))
        tool_name = (acct.get("mcp_tool") or "get_account_overview").strip()
        if srv and srv.get("url") and srv.get("enabled", True):
            args = acct.get("mcp_args") if isinstance(acct.get("mcp_args"), dict) else {}
            res = mcp_client.call_mcp_tool(
                srv["url"],
                tool_name,
                args,
                token=(srv.get("auth_token") or "").strip(),
                timeout=8,
            )
            if res.get("ok"):
                norm = mcp_client.normalize_propfirm_payload(res.get("data"), acct)
                if norm:
                    return norm
    raw_path = (acct.get("state_file") or cfg.get("fundednext_state") or "").strip()
    if not raw_path:
        return {"available": False, "error": "file state akun belum diisi di Settings"}
    path = Path(raw_path)
    if not path.exists():
        return {"available": False, "error": f"file tidak ditemukan: {path}"}
    try:
        st = json.loads(path.read_text(encoding="utf-8-sig"))
    except (json.JSONDecodeError, OSError) as exc:
        return {"available": False, "error": f"gagal baca: {exc}"}

    trades = st.get("trades", [])
    init_bal = float(acct.get("initial_balance") or st.get("initial_balance") or 0)
    profit = round(st.get("balance", 0) - init_bal, 2)

    # Kurva ekuitas kronologis dari trade tertutup
    chron = sorted(trades, key=lambda t: str(t.get("Close Time") or ""))
    running = init_bal
    peak = init_bal
    max_dd = 0.0
    equity_curve = [{"t": "START", "v": round(init_bal, 2)}]
    for t in chron:
        net = float(t.get("Profit") or 0) + float(t.get("Commission") or 0) + float(t.get("Swap") or 0)
        running += net
        if running > peak:
            peak = running
        dd = peak - running
        if dd > max_dd:
            max_dd = dd
        equity_curve.append({
            "t": str(t.get("Close Time") or "")[:10],
            "v": round(running, 2),
        })

    by_symbol = defaultdict(lambda: {"trades": 0, "wins": 0, "net": 0.0, "last_price": None,
                                     "last_time": None, "last_side": None})
    for t in trades:
        bucket = by_symbol[t.get("Symbol", "?")]
        bucket["trades"] += 1
        net = (t.get("Profit") or 0) + (t.get("Commission") or 0) + (t.get("Swap") or 0)
        bucket["net"] += net
        if net > 0:
            bucket["wins"] += 1
        close_time = str(t.get("Close Time") or "")
        if bucket["last_time"] is None or close_time > str(bucket["last_time"]):
            bucket["last_time"] = close_time
            bucket["last_price"] = t.get("Close Price")
            bucket["last_side"] = t.get("Type")

    symbols = []
    for sym, b in sorted(by_symbol.items(), key=lambda kv: -kv[1]["net"]):
        symbols.append({
            "symbol": sym,
            "trades": b["trades"],
            "wins": b["wins"],
            "win_rate": round(100 * b["wins"] / b["trades"], 1) if b["trades"] else 0,
            "net": round(b["net"], 2),
            "last_price": b["last_price"],
            "last_time": b["last_time"],
            "last_side": b["last_side"],
        })

    p_target = acct.get("profit_target") if acct.get("profit_target") is not None else st.get("profit_target")
    d_limit = acct.get("daily_loss_limit") if acct.get("daily_loss_limit") is not None else st.get("daily_loss_limit")
    m_limit = acct.get("max_loss_limit") if acct.get("max_loss_limit") is not None else st.get("max_loss_limit")
    min_days = acct.get("min_trading_days") if acct.get("min_trading_days") is not None else st.get("min_trading_days")

    return {
        "available": True,
        "account_id": acct.get("id"),
        "account_label": acct.get("label") or st.get("plan_title"),
        "login": st.get("login"),
        "plan": st.get("plan_title"),
        "server": st.get("server"),
        "initial_balance": init_bal,
        "balance": st.get("balance"),
        "equity": st.get("equity"),
        "profit": profit,
        "profit_target": p_target,
        "profit_pct": round(100 * profit / p_target, 1) if p_target else None,
        "daily_loss_limit": d_limit,
        "daily_loss_buffer": st.get("daily_loss_buffer"),
        "max_loss_limit": m_limit,
        "max_loss_buffer": st.get("max_loss_buffer"),
        "trading_days": st.get("trading_days"),
        "min_trading_days": min_days,
        "win_rate": st.get("win_rate"),
        "profit_factor": st.get("profit_factor"),
        "updated_date": st.get("updated_date"),
        "trade_count": len(trades),
        "equity_curve": equity_curve,
        "max_closed_dd": round(max_dd, 2),
        "by_symbol": symbols,
    }


# --------------------------------------------------------------- EA ----

def ea_status(cfg: dict) -> dict:
    beats = dict(load_json(HEARTBEAT_FILE, {}))
    common_dir = COMMON_HEARTBEAT_FILE.parent
    if common_dir.exists():
        for p in common_dir.glob("ea_heartbeat*.json"):
            data = load_json(p, {})
            if isinstance(data, dict):
                for name, info in data.items():
                    old = beats.get(name)
                    old_ts = old.get("last_beat") if isinstance(old, dict) else (old if isinstance(old, str) else "")
                    new_ts = info.get("last_beat") if isinstance(info, dict) else (info if isinstance(info, str) else "")
                    if new_ts and (not old_ts or new_ts >= old_ts):
                        beats[name] = info
    now = now_local()
    configured = cfg.get("ea_names", [])
    if isinstance(configured, dict):
        configured = list(configured.values())
    out = []
    for name in sorted(set(configured) | set(beats)):
        info = beats.get(name)
        ts, state = None, None
        if isinstance(info, dict):
            ts, state = info.get("last_beat"), info.get("status")
        elif isinstance(info, str):
            ts = info
        age = None
        if ts:
            try:
                t = dt.datetime.fromisoformat(ts)
                if t.tzinfo is None:
                    t = t.astimezone()
                age = (now - t).total_seconds()
            except ValueError:
                pass
        if state == "PAUSED":
            status = "PAUSED"
        elif age is not None and age <= 120:
            status = "ON"
        else:
            status = "OFFLINE"
        out.append({
            "name": name,
            "status": status,
            "last_beat": ts,
            "age_seconds": round(age) if age is not None else None,
        })
    return {"has_heartbeat": HEARTBEAT_FILE.exists(), "eas": out}


# ------------------------------------------------------------- news ----

def _parse_ff_event(raw: dict, today_wib: dt.date, allowed_impacts: set[str] | None = None) -> dict | None:
    title = (raw.get("title") or "").strip()
    impact = (raw.get("impact") or "").strip().upper()
    date_str = raw.get("date") or ""
    allowed = allowed_impacts or {"HIGH"}
    if not title or impact not in allowed or not date_str:
        return None
    try:
        parsed = dt.datetime.fromisoformat(date_str)
    except ValueError:
        return None
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=dt.timezone.utc)
    wib = parsed.astimezone(WIB_TZ)
    utc = parsed.astimezone(dt.timezone.utc)
    country = (raw.get("country") or "").upper()
    return {
        "date_label": f"{wib.day:02d} {MONTHS_ID[wib.month - 1]}",
        "time_wib": wib.strftime("%H:%M"),
        "time_utc": utc.strftime("%H:%M"),
        "ts": int(utc.timestamp()),
        "is_today": wib.date() == today_wib,
        "country": country,
        "title": title,
        "impact": impact,
        "symbols": COUNTRY_SYMBOLS.get(country, [country] if country else []),
        "forecast": (raw.get("forecast") or "").strip(),
        "previous": (raw.get("previous") or "").strip(),
        "source": "live",
    }


def _select_display_news(events: list[dict], source: str) -> list[dict]:
    now_ts = int(dt.datetime.now(dt.timezone.utc).timestamp())
    today = [e for e in events if e.get("is_today")]
    if today:
        chosen = sorted(today, key=lambda x: x.get("ts", 0))[:4]
    else:
        upcoming = [e for e in events if e.get("ts", 0) >= now_ts - 3600]
        chosen = sorted(upcoming or events, key=lambda x: x.get("ts", 0))[:4]
    for it in chosen:
        it["source"] = source
    return chosen


def news_items(cfg: dict, force: bool = False) -> tuple[list, str]:
    now_mono = time.monotonic()
    ttl = int(cfg.get("news_cache_seconds") or 1800)
    with _news_lock:
        if not force and _news_cache["items"] is not None and now_mono - _news_cache["at"] < ttl:
            return _news_cache["items"], _news_cache["source"]

    today_wib = dt.datetime.now(WIB_TZ).date()
    url = cfg.get("news_feed_url") or DEFAULT_CONFIG["news_feed_url"]
    raw_list = None
    source = "contoh"
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "AndreTerminal/1.1"})
        with urllib.request.urlopen(req, timeout=8) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        if isinstance(data, list):
            raw_list = data
            source = "live"
            DATA_DIR.mkdir(parents=True, exist_ok=True)
            NEWS_CACHE_FILE.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    except Exception:
        cached = load_json(NEWS_CACHE_FILE, None)
        if isinstance(cached, list):
            raw_list = cached
            source = "cache"

    if raw_list is not None:
        allowed = {str(x).upper() for x in (cfg.get("news_impacts") or ["HIGH"])}
        parsed = [e for r in raw_list if (e := _parse_ff_event(r, today_wib, allowed)) is not None]
        chosen = _select_display_news(parsed, source)
    else:
        chosen = load_json(NEWS_FILE, [])
        for it in chosen:
            it["source"] = "contoh"
        source = "contoh"

    with _news_lock:
        _news_cache["at"] = now_mono
        _news_cache["items"] = chosen
        _news_cache["source"] = source
    return chosen, source


def agenda_items() -> list:
    return load_json(AGENDA_FILE, [])


# ------------------------------------------------------------- chat ----

def read_chat() -> list:
    return load_json(CHAT_FILE, [])


def append_chat(entry: dict) -> dict:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    messages = read_chat()
    messages.append(entry)
    CHAT_FILE.write_text(json.dumps(messages[-500:], indent=2, ensure_ascii=False), encoding="utf-8")
    return entry


def get_webhook_secret(cfg: dict) -> str:
    sec = (cfg.get("openbot_webhook_secret") or "").strip()
    if sec:
        return sec
    secret_file = _cfg_file(cfg, "webhook_secret_file")
    if secret_file:
        try:
            return secret_file.read_text(encoding="utf-8-sig").strip()
        except OSError:
            return ""
    return ""


def _log_webhook(msg: str) -> None:
    try:
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        line = f"{now_local().isoformat(timespec='seconds')} {msg}\n"
        with WEBHOOK_LOG_FILE.open("a", encoding="utf-8") as f:
            f.write(line)
    except OSError:
        pass


def forward_webhook(entry: dict) -> str:
    cfg = load_config()
    url = (cfg.get("openbot_webhook_url") or "").strip()
    secret = get_webhook_secret(cfg)
    if (entry.get("channel") or "openbot") != "openbot":
        return "skipped"
    if not url or not secret:
        _log_webhook("skip: url atau secret belum tersedia")
        return "missing_secret"

    def _post() -> None:
        body_obj = {
            "type": "andre_terminal_chat",
            "occurredAt": entry.get("at") or now_local().isoformat(timespec="seconds"),
            "data": entry,
        }
        raw_bytes = json.dumps(body_obj, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        ts = str(int(time.time()))
        delivery_id = f"at-{entry.get('id') or uuid.uuid4().hex[:12]}"
        signing_input = f"{ts}.{delivery_id}.".encode("utf-8") + raw_bytes
        sig = "sha256=" + hmac.new(secret.encode("utf-8"), signing_input, hashlib.sha256).hexdigest()
        req = urllib.request.Request(
            url,
            data=raw_bytes,
            headers={
                "Content-Type": "application/json",
                "x-openbot-timestamp": ts,
                "x-openbot-delivery-id": delivery_id,
                "x-openbot-signature": sig,
            },
        )
        try:
            with urllib.request.urlopen(req, timeout=10) as resp:
                _log_webhook(f"ok {resp.status} id={delivery_id}")
        except Exception as exc:
            _log_webhook(f"err {type(exc).__name__}: {exc} id={delivery_id}")

    threading.Thread(target=_post, daemon=True).start()
    return "sent"


# ----------------------------------------------------------- routes ----

def _build_ai_context(cfg: dict) -> str:
    fn = fundednext(cfg)
    mon = strategy_monitor(cfg)
    news, nsrc = news_items(cfg)
    lines = []
    if fn.get("available"):
        lines.append(
            f"Akun {fn.get('account_label')} ({fn.get('login')}): "
            f"Balance ${fn.get('balance')}, Profit ${fn.get('profit')} ({fn.get('profit_pct')}% dari target ${fn.get('profit_target')}), "
            f"Daily Buffer ${fn.get('daily_loss_buffer')}, Max Buffer ${fn.get('max_loss_buffer')}, Days {fn.get('trading_days')}/{fn.get('min_trading_days')}."
        )
    if mon.get("available"):
        lines.append(f"Monitor Strategi: {mon.get('overall')} ({len(mon.get('rows', []))} strategi).")
    if news:
        top = "; ".join(f"{n.get('date_label','')} {n.get('time_wib','')} WIB {n.get('country','')} {n.get('title','')}" for n in news[:3])
        lines.append(f"News HIGH ({nsrc}): {top}")
    return "\n".join(lines)


def forward_openai_compat(entry: dict) -> str:
    cfg = load_config()
    base = (cfg.get("ai_base_url") or "").strip().rstrip("/")
    model = (cfg.get("ai_model") or "").strip()
    api_key = (cfg.get("ai_api_key") or "").strip()
    if not base or not model:
        return "missing_ai_config"

    def _call() -> None:
        sys_prompt = (cfg.get("ai_system_prompt") or "").strip()
        ctx = _build_ai_context(cfg)
        full_sys = f"{sys_prompt}\n\nKonteks live terminal:\n{ctx}" if ctx else sys_prompt
        body = json.dumps({
            "model": model,
            "messages": [
                {"role": "system", "content": full_sys},
                {"role": "user", "content": entry.get("text") or ""},
            ],
            "temperature": 0.4,
        }).encode("utf-8")
        headers = {"Content-Type": "application/json"}
        if api_key:
            headers["Authorization"] = f"Bearer {api_key}"
        req = urllib.request.Request(f"{base}/chat/completions", data=body, headers=headers, method="POST")
        try:
            with urllib.request.urlopen(req, timeout=45) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            reply_txt = (data.get("choices") or [{}])[0].get("message", {}).get("content", "").strip()
            if reply_txt:
                append_chat({
                    "id": uuid.uuid4().hex[:10],
                    "channel": entry.get("channel") or "openbot",
                    "author": model,
                    "role": "agent",
                    "text": reply_txt,
                    "at": now_local().isoformat(timespec="seconds"),
                })
        except Exception as exc:
            append_chat({
                "id": uuid.uuid4().hex[:10],
                "channel": entry.get("channel") or "openbot",
                "author": "System",
                "role": "agent",
                "text": f"Gagal memanggil AI direct ({type(exc).__name__}): {exc}",
                "at": now_local().isoformat(timespec="seconds"),
            })

    threading.Thread(target=_call, daemon=True).start()
    return "sent_ai"


@app.get("/api/config")
def config_get() -> dict:
    return public_config(load_config())


@app.post("/api/config")
def config_save(payload: dict = Body(...)) -> dict:
    cfg = load_config()
    allowed_keys = [
        "brand_name", "brand_tag", "ai_tab_label", "language", "timezone", "refresh_seconds",
        "watch_symbols", "auto_discover_symbols", "ea_names", "merge_magics",
        "news_feed_url", "news_impacts", "news_cache_seconds", "macro_cache_seconds",
        "openbot_webhook_url", "accounts",
        "chat_provider", "ai_base_url", "ai_model", "ai_system_prompt",
    ]
    for k in allowed_keys:
        if k in payload:
            cfg[k] = payload[k]
    # Pertahankan field legacy dari akun pertama agar skrip lain tetap kompatibel
    if isinstance(cfg.get("accounts"), list) and cfg["accounts"]:
        first = cfg["accounts"][0]
        if first.get("mt5_terminal"):
            cfg["mt5_terminal"] = first["mt5_terminal"]
        if first.get("state_file"):
            cfg["fundednext_state"] = first["state_file"]
    # Write-only secrets: hanya diperbarui jika user mengisi nilai baru tidak kosong
    new_sec = (payload.get("openbot_webhook_secret") or "").strip()
    if new_sec:
        cfg["openbot_webhook_secret"] = new_sec
    new_key = (payload.get("ai_api_key") or "").strip()
    if new_key:
        cfg["ai_api_key"] = new_key
    # Merge MCP servers sambil menjaga auth_token lama bila kosong
    if isinstance(payload.get("mcp_servers"), list):
        old_tokens = {
            s.get("id"): (s.get("auth_token") or "").strip()
            for s in (cfg.get("mcp_servers") or [])
            if isinstance(s, dict) and s.get("id")
        }
        new_mcps = []
        for s in payload["mcp_servers"]:
            if not isinstance(s, dict):
                continue
            sid = (s.get("id") or f"mcp-{uuid.uuid4().hex[:6]}").strip()
            tok = (s.get("auth_token") or "").strip() or old_tokens.get(sid, "")
            new_mcps.append({
                "id": sid,
                "name": (s.get("name") or sid).strip(),
                "url": (s.get("url") or "").strip(),
                "role": (s.get("role") or "propfirm").strip(),
                "enabled": bool(s.get("enabled", True)),
                "auth_token": tok,
            })
        cfg["mcp_servers"] = new_mcps
    save_config(cfg)
    with _news_lock:
        _news_cache["at"] = 0.0
        _news_cache["items"] = None
    with _macro_lock:
        _macro_cache["at"] = 0.0
    return {"ok": True, "config": public_config(cfg)}


@app.post("/api/mcp/test")
def mcp_test(payload: dict = Body(...)) -> dict:
    cfg = load_config()
    sid = (payload.get("id") or "").strip()
    url = (payload.get("url") or "").strip()
    tok = (payload.get("auth_token") or "").strip()
    if sid:
        existing = find_mcp_server(cfg, sid)
        if existing:
            url = url or (existing.get("url") or "").strip()
            tok = tok or (existing.get("auth_token") or "").strip()
    return mcp_client.list_mcp_tools(url, token=tok, timeout=8)


@app.post("/api/chat/clear")
def chat_clear(payload: dict = Body(default={})) -> dict:
    ch = (payload or {}).get("channel")
    if ch:
        kept = [m for m in read_chat() if m.get("channel") != ch]
    else:
        kept = []
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    CHAT_FILE.write_text(json.dumps(kept, indent=2, ensure_ascii=False), encoding="utf-8")
    return {"ok": True, "remaining": len(kept)}


@app.get("/api/status")
def status(force: int = 0, account: str = "") -> dict:
    cfg = load_config()
    do_force = bool(force)
    acct = select_account(cfg, account or None)
    fn = fundednext(cfg, acct)
    mt5 = cached_mt5(cfg, acct, force=do_force)
    news, news_source = news_items(cfg, force=do_force)
    macro = macro_items(cfg, force=do_force)
    monitor = strategy_monitor(cfg)
    biases = []
    if mt5.get("market"):
        for sym, m in mt5["market"].items():
            biases.append({
                "symbol": sym,
                "bias": "BULLISH" if m.get("bias") == "BULL" else "BEARISH",
                "source": "mt5",
            })
    else:
        biases = pair_biases_from_report()
    provider = (cfg.get("chat_provider") or "openbot").strip()
    if provider == "openai_compat":
        chat_configured = bool((cfg.get("ai_base_url") or "").strip() and (cfg.get("ai_model") or "").strip())
        chat_mode = "ai_direct" if chat_configured else "demo"
    else:
        chat_configured = bool((cfg.get("openbot_webhook_url") or "").strip() and get_webhook_secret(cfg))
        chat_mode = "webhook" if chat_configured else "demo"
    return {
        "generated_at": now_local().isoformat(timespec="seconds"),
        "app": {
            "brand_name": cfg.get("brand_name") or "ANDRE TERMINAL",
            "brand_tag": cfg.get("brand_tag") or "AF",
            "ai_tab_label": cfg.get("ai_tab_label") or "AI chat",
            "language": (cfg.get("language") or "id").lower() if (cfg.get("language") or "id").lower() in ("id", "en") else "id",
            "timezone": cfg.get("timezone") or "Asia/Jakarta",
            "refresh_seconds": int(cfg.get("refresh_seconds") or 60),
        },
        "accounts": [{"id": a.get("id"), "label": a.get("label")} for a in (cfg.get("accounts") or [])],
        "active_account": acct.get("id"),
        "fundednext": fn,
        "mt5": mt5,
        "ea": ea_status(cfg),
        "news": news,
        "news_source": news_source,
        "macro": macro,
        "monitor": monitor,
        "biases": biases,
        "agenda": agenda_items(),
        "chat_configured": chat_configured,
        "chat_mode": chat_mode,
        "chat_provider": provider,
    }


@app.get("/api/chat")
def chat_list() -> dict:
    msgs = read_chat()
    if not any(m.get("channel") == "daily-report" for m in msgs):
        msgs = daily_report_messages() + msgs
    else:
        dr = daily_report_messages()
        msgs = dr + msgs
    return {"messages": msgs}


@app.post("/api/chat")
def chat_send(payload: dict = Body(...)) -> dict:
    text = (payload.get("text") or "").strip()
    if not text:
        return {"ok": False, "error": "pesan kosong"}
    entry = {
        "id": uuid.uuid4().hex[:10],
        "channel": payload.get("channel") or "openbot",
        "author": payload.get("author") or "Andre",
        "role": "user",
        "text": text,
        "at": now_local().isoformat(timespec="seconds"),
    }
    append_chat(entry)
    cfg = load_config()
    provider = (cfg.get("chat_provider") or "openbot").strip()
    if (entry.get("channel") or "openbot") == "openbot" and provider == "openai_compat":
        wh_state = forward_openai_compat(entry)
        if wh_state == "missing_ai_config":
            append_chat({
                "id": uuid.uuid4().hex[:10],
                "channel": "openbot",
                "author": "System",
                "role": "agent",
                "text": "Mode AI Direct dipilih, tetapi Base URL atau Model belum diisi di Settings → AI Chat.",
                "at": now_local().isoformat(timespec="seconds"),
            })
    else:
        wh_state = forward_webhook(entry)
        if wh_state == "missing_secret":
            append_chat({
                "id": uuid.uuid4().hex[:10],
                "channel": "openbot",
                "author": "System",
                "role": "agent",
                "text": "Webhook secret belum ada, jadi pesan belum terkirim ke OpenBot. Buat/aktifkan secret untuk routine 'Andre Terminal Chat' di OpenBot (atau isi openbot_webhook_secret di config.json), lalu kirim ulang.",
                "at": now_local().isoformat(timespec="seconds"),
            })
    return {"ok": True, "message": entry, "webhook": wh_state}


@app.post("/api/chat/reply")
def chat_reply(payload: dict = Body(...)) -> dict:
    """Dipakai agent/routine/webhook untuk menulis balasan ke terminal."""
    text = (payload.get("text") or "").strip()
    if not text:
        return {"ok": False, "error": "pesan kosong"}
    entry = {
        "id": uuid.uuid4().hex[:10],
        "channel": payload.get("channel") or "openbot",
        "author": payload.get("author") or "Karina",
        "role": "agent",
        "text": text,
        "at": now_local().isoformat(timespec="seconds"),
    }
    append_chat(entry)
    return {"ok": True, "message": entry}


app.mount("/static", StaticFiles(directory=WEB_DIR), name="static")


@app.get("/")
def index() -> FileResponse:
    return FileResponse(WEB_DIR / "index.html")


@app.get("/api/ping")
def ping() -> dict:
    return {"ok": True, "time": now_local().isoformat(timespec="seconds")}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        app,
        host=os.environ.get("HOST", "127.0.0.1"),
        port=int(os.environ.get("PORT", "8765")),
    )
