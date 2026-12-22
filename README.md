# EA Terminal (Trading Terminal Dashboard)

Dashboard trading lokal bergaya mini Bloomberg Terminal berbasis **FastAPI + HTML/JS polos** — ringan, jalan di Chrome tab atau mode **Chrome App**, dan mendukung multi-akun prop firm, MT5 lokal, kalender ekonomi live, AI chat hibrid (**OpenAI-compatible / Ollama / OpenBot Webhook**), serta **MCP Server** prop firm.

## Fitur Utama
- **Multi-Akun & Risk Monitor:** pantau saldo, equity, daily/max drawdown buffer, target profit, dan equity curve.
- **Market, Bias & Strategi EA:** tick & candle live dari MT5 lokal (opsional), heartbeat EA (`mql5/AndreTerminalHeartbeat.mqh`), dan gabung/pisah magic number.
- **Kalender Ekonomi & Macro:** feed live Forex Factory (cache lokal) + fallback `news_samples.json`.
- **AI Chat Hibrid:** pilih dari menu `⚙ SETTINGS` antara **API Model Langsung** (OpenAI, OpenRouter, Gemini OpenAI-compat, atau Ollama lokal) maupun **OpenBot Webhook**.
- **MCP Prop Firm Adapter:** sambungkan server MCP Streamable HTTP dari menu `⚙ SETTINGS → MCP Servers` untuk menarik data akun langsung.
- **Multi-Bahasa (`ID` / `EN`):** ganti bahasa antara Bahasa Indonesia dan English langsung dari tombol **`ID`/`EN`** di topbar atau di **`⚙ SETTINGS`** (default publik: `en`).
- **Keamanan Secret:** semua API key, token MCP, dan webhook secret bersifat *write-only* (tidak pernah dikirim balik ke browser).

## Cara Jalankan (Windows / Mini PC / VPS)

1. **Install dependency:**
   ```bash
   pip install -r requirements.txt
   ```
   *(Opsional di Windows untuk koneksi MT5 lokal live: `pip install MetaTrader5`.)*

2. **Siapkan konfigurasi:**
   ```bash
   copy config.example.json config.json
   ```
   Isi akun, watchlist, AI provider, atau MCP server lewat menu **`⚙ SETTINGS`** di dalam terminal (tidak perlu edit kode).

3. **Jalankan sebagai Chrome App (Windows):**
   Klik dua kali **`start-app.bat`** — otomatis menyalakan server lokal di background dan membuka jendela Chrome App (`--app=http://127.0.0.1:8765`).

   Atau jalankan manual:
   ```bash
   python server.py
   ```
   Lalu buka `http://127.0.0.1:8765`.

## Akses dari Perangkat Lain (HP / Laptop / VPS)
Default server hanya mendengarkan di `127.0.0.1:8765` (lokal saja). Jika ingin diakses dari perangkat lain:
- Set environment variable `HOST=0.0.0.0` (dan opsional `PORT=8765`).
- **Jangan** buka port `8765` langsung ke internet publik karena aplikasi ini belum memiliki halaman login bawaan. Gunakan **Tailscale** atau **Cloudflare Tunnel** (dengan autentikasi).

## Catatan Keamanan Repo
`config.json`, folder `data/`, `ea_heartbeat.json`, dan seluruh file `*.log` sudah masuk `.gitignore` agar kredensial dan data akun pribadi tidak pernah ikut ter-commit.
