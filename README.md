# EA Terminal

A lightweight, local mini Bloomberg-style trading dashboard built with **FastAPI + vanilla HTML/JS**. Runs in a browser tab or **Chrome App** window, with support for multiple prop firm accounts, local MetaTrader 5 (MT5), live economic news, hybrid AI chat (**OpenAI-compatible / Ollama / OpenBot Webhook**), and **MCP Servers**.

## Key Features
- **Multi-Account & Risk Monitor:** track balance, equity, daily/max drawdown buffers, profit target progress, and equity curve.
- **Market, Bias & EA Strategies:** optional live ticks and candles from local MT5, EA heartbeat tracking (`mql5/AndreTerminalHeartbeat.mqh`), and toggleable magic-number merging.
- **Economic Calendar & Macro:** live Forex Factory JSON feed (cached locally) with `news_samples.json` fallback.
- **Hybrid AI Chat:** switch directly in `⚙ SETTINGS` between a **Direct Model API** (OpenAI, OpenRouter, Gemini OpenAI-compat, or local Ollama) and an **OpenBot Webhook**.
- **Prop Firm MCP Adapter:** connect Streamable HTTP MCP servers under `⚙ SETTINGS → MCP Servers` to pull account data directly.
- **Bilingual UI (`EN` / `ID`):** defaults to **English**, with an instant topbar toggle (`EN` / `ID`) and a selector in **`⚙ SETTINGS → Display & Reset`** to switch between English and Bahasa Indonesia.
- **Write-Only Secrets:** all API keys, MCP tokens, and webhook secrets are write-only and are never sent back to the browser.

## Getting Started (Windows / Mini PC / VPS)

1. **Install dependencies:**
   ```bash
   pip install -r requirements.txt
   ```
   *(Optional on Windows for live local MT5 data: `pip install MetaTrader5`.)*

2. **Create your config:**
   ```bash
   copy config.example.json config.json
   ```
   Configure your accounts, watchlist, AI provider, or MCP servers from inside **`⚙ SETTINGS`** (no code editing required).

3. **Run as a Chrome App (Windows):**
   Double-click **`start-app.bat`** to start the local server in the background and open a standalone Chrome App window (`--app=http://127.0.0.1:8765`).

   Or run manually:
   ```bash
   python server.py
   ```
   Then open `http://127.0.0.1:8765`.

## Accessing From Other Devices (Phone / Laptop / VPS)
By default the server binds to `127.0.0.1:8765` (local only). To allow access from another device:
- Set the `HOST=0.0.0.0` environment variable (and optionally `PORT=8765`).
- **Do not** expose port `8765` directly to the public internet, as this app does not include a built-in login screen. Use **Tailscale** or **Cloudflare Tunnel** (with authentication).

## Repository Security Notes
`config.json`, `data/`, `ea_heartbeat.json`, and all `*.log` files are listed in `.gitignore` so personal credentials and account data are never committed.

## Support
If you find EA Terminal useful and would like to support future updates, you can leave a tip on Ko-fi:

[![Support me on Ko-fi](https://img.shields.io/badge/Ko--fi-Support%20this%20project-FF5E5B?logo=ko-fi&logoColor=white)](https://ko-fi.com/athenathefirst)

## Disclosure
This is a **personal project created with AI assistance**, published publicly so anyone with similar trading or MT5 monitoring needs can use or adapt it for their own setup.
