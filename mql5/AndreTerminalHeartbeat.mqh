//+------------------------------------------------------------------+
//| AndreTerminalHeartbeat.mqh                                       |
//| Snippet ringan untuk mengirim detak status EA ke Andre Terminal  |
//| (menulis ke MQL5\Files\Common -> Common\Files\ea_heartbeat.json) |
//+------------------------------------------------------------------+
#property strict

// Panggil dari OnInit() / OnTimer() (misal EventSetTimer(30))
// Contoh: AT_SendHeartbeat("Gotobi", "ON");
//         AT_SendHeartbeat("EURUSD", "PAUSED");

void AT_SendHeartbeat(const string ea_name, const string status="ON")
{
   static datetime last_write = 0;
   datetime now_local = TimeLocal();
   if(last_write != 0 && (now_local - last_write) < 30)
      return;
   last_write = now_local;

   // Format ISO sederhana waktu lokal PC
   MqlDateTime dt;
   TimeToStruct(now_local, dt);
   string ts = StringFormat("%04d-%02d-%02dT%02d:%02d:%02d",
                            dt.year, dt.mon, dt.day, dt.hour, dt.min, dt.sec);

   // File terpisah per EA di folder Common agar tidak saling menimpa
   string safe = ea_name;
   StringReplace(safe, " ", "_");
   string fname = "ea_heartbeat_" + safe + ".json";
   int h = FileOpen(fname, FILE_WRITE | FILE_TXT | FILE_COMMON | FILE_ANSI);
   if(h == INVALID_HANDLE)
      return;
   string body = StringFormat("{\"%s\":{\"last_beat\":\"%s\",\"status\":\"%s\"}}",
                              ea_name, ts, status);
   FileWriteString(h, body);
   FileClose(h);
}
