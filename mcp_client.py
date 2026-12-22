"""Klien MCP Streamable HTTP ringan (JSON-RPC 2.0) + adapter prop firm standar.

Hanya memakai library standar Python agar mudah dijalankan di PC mana pun
tanpa wajib memasang paket tambahan.
"""
from __future__ import annotations

import json
import urllib.error
import urllib.request
from typing import Any


def _rpc_post(url: str, payload: dict, token: str = "", timeout: int = 8) -> dict:
    headers = {
        "Content-Type": "application/json",
        "Accept": "application/json, text/event-stream",
        "User-Agent": "AndreTerminal/1.8",
    }
    if token:
        headers["Authorization"] = f"Bearer {token}"
    raw = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(url, data=raw, headers=headers, method="POST")
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        ctype = (resp.headers.get("Content-Type") or "").lower()
        body = resp.read().decode("utf-8", errors="replace")
    if "text/event-stream" in ctype or body.lstrip().startswith("data:"):
        for line in body.splitlines():
            s = line.strip()
            if s.startswith("data:") and s[5:].strip():
                return json.loads(s[5:].strip())
        return {"error": {"message": "SSE kosong dari server MCP"}}
    return json.loads(body) if body.strip() else {}


def list_mcp_tools(url: str, token: str = "", timeout: int = 8) -> dict:
    """Inisialisasi koneksi MCP dan ambil daftar nama tool yang tersedia."""
    if not url:
        return {"ok": False, "error": "URL MCP kosong", "tools": []}
    try:
        _rpc_post(
            url,
            {
                "jsonrpc": "2.0",
                "id": 1,
                "method": "initialize",
                "params": {
                    "protocolVersion": "2024-11-05",
                    "capabilities": {},
                    "clientInfo": {"name": "andre-terminal", "version": "1.8.0"},
                },
            },
            token=token,
            timeout=timeout,
        )
        res = _rpc_post(
            url,
            {"jsonrpc": "2.0", "id": 2, "method": "tools/list", "params": {}},
            token=token,
            timeout=timeout,
        )
        if "error" in res:
            return {"ok": False, "error": str(res["error"].get("message") or res["error"]), "tools": []}
        tools = [t.get("name") for t in (res.get("result", {}).get("tools") or []) if isinstance(t, dict) and t.get("name")]
        return {"ok": True, "tools": tools, "error": None}
    except urllib.error.HTTPError as exc:
        return {"ok": False, "error": f"HTTP {exc.code}: {exc.reason}", "tools": []}
    except Exception as exc:
        return {"ok": False, "error": f"{type(exc).__name__}: {exc}", "tools": []}


def call_mcp_tool(url: str, name: str, arguments: dict | None = None, token: str = "", timeout: int = 10) -> dict:
    """Panggil satu tool MCP dan kembalikan dict hasilnya."""
    if not url or not name:
        return {"ok": False, "error": "URL atau nama tool kosong", "data": None}
    try:
        res = _rpc_post(
            url,
            {
                "jsonrpc": "2.0",
                "id": 3,
                "method": "tools/call",
                "params": {"name": name, "arguments": arguments or {}},
            },
            token=token,
            timeout=timeout,
        )
        if "error" in res:
            return {"ok": False, "error": str(res["error"].get("message") or res["error"]), "data": None}
        result = res.get("result") or {}
        if isinstance(result, dict) and isinstance(result.get("structuredContent"), dict):
            return {"ok": True, "data": result["structuredContent"], "error": None}
        for item in (result.get("content") or []):
            if isinstance(item, dict) and item.get("type") == "text":
                txt = item.get("text") or ""
                try:
                    return {"ok": True, "data": json.loads(txt), "error": None}
                except ValueError:
                    return {"ok": True, "data": {"text": txt}, "error": None}
        return {"ok": True, "data": result, "error": None}
    except urllib.error.HTTPError as exc:
        return {"ok": False, "error": f"HTTP {exc.code}: {exc.reason}", "data": None}
    except Exception as exc:
        return {"ok": False, "error": f"{type(exc).__name__}: {exc}", "data": None}


def _pick_num(src: dict, *keys: str) -> float | None:
    for k in keys:
        if k in src and src[k] is not None:
            try:
                return float(src[k])
            except (TypeError, ValueError):
                pass
    return None


def normalize_propfirm_payload(raw: Any, account: dict) -> dict | None:
    """Adapter standar: ubah payload MCP prop firm apa pun ke format panel RISK."""
    if not isinstance(raw, dict):
        return None
    src = raw
    for wrapper in ("data", "account", "overview", "result"):
        if isinstance(src.get(wrapper), dict) and "balance" not in src:
            src = src[wrapper]
    bal = _pick_num(src, "balance", "current_balance", "closed_balance")
    if bal is None:
        return None
    init_bal = account.get("initial_balance") or _pick_num(src, "initial_balance", "starting_balance", "account_size") or bal
    equity = _pick_num(src, "equity", "current_equity") or bal
    profit = round(bal - init_bal, 2)
    p_target = account.get("profit_target") if account.get("profit_target") is not None else _pick_num(src, "profit_target", "target_amount")
    d_limit = account.get("daily_loss_limit") if account.get("daily_loss_limit") is not None else _pick_num(src, "daily_loss_limit", "max_daily_loss")
    d_buf = _pick_num(src, "daily_loss_buffer", "remaining_daily_loss", "daily_drawdown_remaining")
    m_limit = account.get("max_loss_limit") if account.get("max_loss_limit") is not None else _pick_num(src, "max_loss_limit", "max_overall_loss")
    m_buf = _pick_num(src, "max_loss_buffer", "remaining_max_loss", "max_drawdown_remaining")
    t_days = _pick_num(src, "trading_days", "days_traded")
    min_days = account.get("min_trading_days") if account.get("min_trading_days") is not None else _pick_num(src, "min_trading_days", "minimum_trading_days")
    return {
        "available": True,
        "source": "mcp",
        "account_id": account.get("id"),
        "account_label": account.get("label") or "MCP Account",
        "login": src.get("login") or src.get("account_id"),
        "plan": src.get("plan_title") or src.get("plan") or "MCP Prop Firm",
        "server": src.get("server") or "MCP",
        "initial_balance": float(init_bal),
        "balance": float(bal),
        "equity": float(equity),
        "profit": profit,
        "profit_target": p_target,
        "profit_pct": round(100 * profit / p_target, 1) if p_target else None,
        "daily_loss_limit": d_limit,
        "daily_loss_buffer": d_buf if d_buf is not None else d_limit,
        "max_loss_limit": m_limit,
        "max_loss_buffer": m_buf if m_buf is not None else m_limit,
        "trading_days": int(t_days) if t_days is not None else 0,
        "min_trading_days": int(min_days) if min_days is not None else 0,
        "win_rate": _pick_num(src, "win_rate") or 0,
        "profit_factor": _pick_num(src, "profit_factor") or 0,
        "updated_date": str(src.get("updated_date") or "MCP live"),
        "trade_count": int(_pick_num(src, "trade_count", "total_trades") or 0),
        "equity_curve": [],
        "max_closed_dd": _pick_num(src, "max_closed_dd", "max_drawdown") or 0,
        "by_symbol": [],
    }
