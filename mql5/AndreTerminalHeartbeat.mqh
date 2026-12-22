//+------------------------------------------------------------------+
//| AndreTerminalHeartbeat.mqh                                       |
//| Lightweight snippet to send EA heartbeat status to EA Terminal   |
//| (writes to MQL5\Files\Common -> Common\Files\ea_heartbeat_*.json)|
//+------------------------------------------------------------------+
#property strict

// Call from OnInit() / OnTimer() (e.g., EventSetTimer(30))
// Example: AT_SendHeartbeat("Strategy A", "ON");
//          AT_SendHeartbeat("Strategy B", "PAUSED");

void AT_SendHeartbeat(const string ea_name, const string status="ON")
{
   static datetime last_write = 0;
   datetime now_local = TimeLocal();
   if(last_write != 0 && (now_local - last_write) < 30)
      return;
   last_write = now_local;

   // Simple ISO timestamp using local PC time
   MqlDateTime dt;
   TimeToStruct(now_local, dt);
   string ts = StringFormat("%04d-%02d-%02dT%02d:%02d:%02d",
                            dt.year, dt.mon, dt.day, dt.hour, dt.min, dt.sec);

   // Separate file per EA in Common\Files to avoid overwriting each other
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
