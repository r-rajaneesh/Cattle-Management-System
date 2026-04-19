#include <WiFi.h>
#include <SPI.h>
#include <Adafruit_PN532.h>
#include <SocketIoClient.h>
#include <HTTPClient.h>

#define PN532_SCK  (18)
#define PN532_MISO (19)
#define PN532_MOSI (23)
#define PN532_SS   (5)

char* ssid = "srec-campus";
char* password = "";

const char* host = "192.168.1.68";
int port = 5000;

Adafruit_PN532 nfc(PN532_SCK, PN532_MISO, PN532_MOSI, PN532_SS);
SocketIoClient socket;

bool wandConnected = false;
bool writeMode = false;
String targetWriteUid = "";
uint8_t ndefBuffer[256];
int ndefBufferLen = 0;
unsigned long lastReadTime = 0;
unsigned long lastHeartbeat = 0;

void onConnect(const char * payload, size_t length) {
  Serial.println("[LINK] Socket Connected Successfully!");
  wandConnected = true;
}

void onDisconnect(const char * payload, size_t length) {
  Serial.println("[DROP] Socket Connection Lost.");
  wandConnected = false;
}

void onWriteCommand(const char * payload, size_t length);
void onAbortCommand(const char * payload, size_t length);

void setup() {
  Serial.begin(115200);
  while (!Serial) delay(10);

  Serial.println("\n--- CattleWand v2 Hardware Diagnostic ---");

  pinMode(22, OUTPUT);
  digitalWrite(22, HIGH); delay(50);
  digitalWrite(22, LOW); delay(50);
  digitalWrite(22, HIGH); delay(50);

  SPI.begin();
  nfc.begin();
  if (!nfc.getFirmwareVersion()) {
    Serial.println("[ERROR] PN532 communication failed!");
  } else {
    Serial.println("[SUCCESS] PN532 initialized.");
    nfc.SAMConfig();
  }




  Serial.println("Connecting to WiFi: " + String(ssid));
  WiFi.begin(ssid, password);

  int retry = 0;
  while (WiFi.status() != WL_CONNECTED && retry < 30) {
    delay(1000);
    Serial.print(".");
    retry++;
  }

  if(WiFi.status() != WL_CONNECTED) {
    Serial.println("\n[ERROR] WiFi Failed! Restarting in 5s...");
    delay(5000);
    ESP.restart();
  }
  Serial.println("\n[SUCCESS] Connected. IP: " + WiFi.localIP().toString());


  HTTPClient http;
  String url = "http://" + String(host) + ":" + String(port) + "/api/status";
  http.begin(url);
  int httpCode = http.GET();
  if (httpCode > 0) {
    Serial.println("[SUCCESS] HTTP Path Test: Status " + String(httpCode));
    Serial.println("[INFO] Server Response: " + http.getString());
  } else {
    Serial.println("[ERROR] HTTP Path Test Failed: " + http.errorToString(httpCode));
  }
  http.end();

  socket.begin(host, port);
  socket.on("connect", onConnect);
  socket.on("disconnect", onDisconnect);
  socket.on("hardware:write:mode", onWriteCommand);
  socket.on("hardware:write:abort", onAbortCommand);

  Serial.println("[STATUS] Waiting for Handshake in loop().");
}

void loop() {
  socket.loop();

  if (wandConnected && (millis() - lastHeartbeat > 10000)) {
    socket.emit("heartbeat");
    lastHeartbeat = millis();
  }

  if (WiFi.status() != WL_CONNECTED) {
    WiFi.disconnect();
    WiFi.begin(ssid, password);
    delay(5000);
    return;
  }

  if (!wandConnected && (millis() - lastReadTime > 15000)) {
    Serial.println("[RETRY] Socket handshake stalled. Re-initiating...");
    socket.begin(host, port);
    lastReadTime = millis();
  }

  if (millis() - lastReadTime < 1000) return;

  uint8_t success;
  uint8_t uid[] = { 0, 0, 0, 0, 0, 0, 0 };
  uint8_t uidLength;

  success = nfc.readPassiveTargetID(PN532_MIFARE_ISO14443A, uid, &uidLength, 50);

  if (success) {
    String formattedUid = "";
    for (uint8_t i = 0; i < uidLength; i++) {
        if (uid[i] < 0x10) formattedUid += "0";
        formattedUid += String(uid[i], HEX);
    }
    formattedUid.toUpperCase();
    lastReadTime = millis();


    if (writeMode) {
      if (formattedUid == targetWriteUid) {
        Serial.println("[WRITE] Target UID Matched. Burning NDEF Message...");

        int dataBlocks[] = { 4, 5, 6, 8, 9, 10, 12, 13, 14, 16, 17, 18, 20, 21 };
        uint8_t keyA[6] = { 0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF };
        bool allSuccess = true;

        for (int i = 0; i < 14; i++) {
          if (!nfc.mifareclassic_AuthenticateBlock(uid, uidLength, dataBlocks[i], 0, keyA)) {
            Serial.print("[ERR] Auth failed for write block "); Serial.println(dataBlocks[i]);
            allSuccess = false;
            break;
          }

          uint8_t blockData[16];
          memset(blockData, 0, 16);

          int offset = i * 16;
          for (int j = 0; j < 16; j++) {
            if (offset + j < ndefBufferLen) {
              blockData[j] = ndefBuffer[offset + j];
            }
          }

          if (!nfc.mifareclassic_WriteDataBlock(dataBlocks[i], blockData)) {
            Serial.print("[ERR] Failed writing block "); Serial.println(dataBlocks[i]);
            allSuccess = false;
            break;
          }
        }

        if (allSuccess) {
          Serial.println("[SUCCESS] Tag fully written with NDEF records.");
          String feedback = "{\"success\":true, \"uidDetected\":\"" + formattedUid + "\"}";
          socket.emit("hardware:write:feedback", feedback.c_str());
          writeMode = false;
        } else {
          String feedback = "{\"success\":false, \"uidDetected\":\"" + formattedUid + "\", \"error\":\"BLOCK_WRITE_FAIL\"}";
          socket.emit("hardware:write:feedback", feedback.c_str());
        }
      } else {
        Serial.println("[WARN] Non-target tag detected: " + formattedUid);
        String feedback = "{\"success\":false, \"uidDetected\":\"" + formattedUid + "\", \"error\":\"UID_MISMATCH\"}";
        socket.emit("hardware:write:feedback", feedback.c_str());
      }
    }

    else {
      Serial.println("[SCAN] Detected: " + formattedUid);
      int dataBlocks[] = { 4, 5, 6, 8, 9, 10, 12, 13, 14, 16, 17, 18, 20, 21 };
      uint8_t keyA[6] = { 0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF };

      uint8_t fullReadBuffer[224];
      memset(fullReadBuffer, 0, 224);
      bool readOk = true;

      for (int i = 0; i < 14; i++) {
        if (!nfc.mifareclassic_AuthenticateBlock(uid, uidLength, dataBlocks[i], 0, keyA)) {
          readOk = false; break;
        }
        if (!nfc.mifareclassic_ReadDataBlock(dataBlocks[i], fullReadBuffer + (i * 16))) {
          readOk = false; break;
        }
      }

      if (readOk) {

        if (fullReadBuffer[0] == 0x03) {
          int totalLen = fullReadBuffer[1];
          int pos = 2;
          String payload = "{\"uid\":\"" + formattedUid + "\", \"records\":[";
          bool first = true;

          while (pos < 2 + totalLen) {
            uint8_t header = fullReadBuffer[pos++];
            uint8_t typeLen = fullReadBuffer[pos++];
            uint8_t payloadLen = fullReadBuffer[pos++];
            pos += typeLen;

            uint8_t status = fullReadBuffer[pos++];
            int langLen = status & 0x3F;
            pos += langLen;

            int textLen = payloadLen - 1 - langLen;
            String text = "";
            for (int k = 0; k < textLen; k++) {
              char c = (char)fullReadBuffer[pos++];
              if (c >= 32 && c <= 126) {
                if (c == '"' || c == '\\') text += '\\';
                text += c;
              }
            }
            if (!first) payload += ",";
            payload += "\"" + text + "\"";
            first = false;
          }
          payload += "]}";
          socket.emit("nfc:read", payload.c_str());
        } else {

           socket.emit("nfc:read", ("{\"uid\":\"" + formattedUid + "\", \"records\":[]}").c_str());
        }
      }
    }
  }
}

void onWriteCommand(const char * payload, size_t length) {
  Serial.println("[LINK] Incoming Write Payload (NDEF Encoding)...");
  String input = String(payload);

  String parts[15];
  int count = 0;
  int lastIdx = 0;
  for (int i = 0; i <= input.length() && count < 15; i++) {
    if (i == input.length() || input[i] == '|') {
      parts[count++] = input.substring(lastIdx, i);
      lastIdx = i + 1;
    }
  }

  if (count < 1) return;
  targetWriteUid = parts[0];
  targetWriteUid.toUpperCase();

  memset(ndefBuffer, 0, 256);
  int pos = 0;
  ndefBuffer[pos++] = 0x03;
  ndefBuffer[pos++] = 0;

  int msgStart = pos;
  for (int i = 1; i < count; i++) {
    String text = parts[i];
    uint8_t header = 0x11;
    if (i == 1) header |= 0x80;
    if (i == count - 1) header |= 0x40;

    ndefBuffer[pos++] = header;
    ndefBuffer[pos++] = 0x01;
    ndefBuffer[pos++] = text.length() + 3;
    ndefBuffer[pos++] = 0x54;
    ndefBuffer[pos++] = 0x02;
    ndefBuffer[pos++] = 0x65;
    ndefBuffer[pos++] = 0x6E;
    for (int j = 0; j < text.length(); j++) {
      ndefBuffer[pos++] = (uint8_t)text[j];
    }
  }
  ndefBuffer[pos++] = 0xFE;
  ndefBuffer[1] = (pos - 1) - msgStart;
  ndefBufferLen = pos;

  Serial.println("[READY] Wand armed for target: " + targetWriteUid + " with " + String(count-1) + " NDEF records.");
  writeMode = true;
}

void onAbortCommand(const char * payload, size_t length) {
  Serial.println("[CANCEL] Write Mode aborted by server.");
  writeMode = false;
  targetWriteUid = "";
}
