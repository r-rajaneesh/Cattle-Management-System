#include <WiFi.h>
#include <SPI.h>
#include <Adafruit_PN532.h>
#include <SocketIoClient.h>

// PIN Definitions for PN532 (SPI)
#define PN532_SCK  (18)
#define PN532_MISO (19)
#define PN532_MOSI (23)
#define PN532_SS   (5)

// Network Credentials
const char* ssid = "Rajaneesh's A25";
const char* password = "zq12wxce3";

// Server Details
// char host[] = "10.102.180.210"; // YOUR SERVER IP
char host[] = "192.168.1.41"; // YOUR SERVER IP
int port = 3000;
Adafruit_PN532 nfc(PN532_SCK, PN532_MISO, PN532_MOSI, PN532_SS);
SocketIoClient socket;

// State Variables
bool writeMode = false;
String dataToWrite = "";
unsigned long lastReadTime = 0;

void setup() {
  Serial.begin(115200);
  while (!Serial) delay(10);

  Serial.println("\n--- Starting NFC System ---");

  SPI.begin();
//   SPI.setFrequency(1000000); // Set to 1 MHz

  // Power cycle PN532
  pinMode(22, OUTPUT);
  digitalWrite(22, HIGH); delay(10);
  digitalWrite(22, LOW); delay(10);
  digitalWrite(22, HIGH); delay(10);

  nfc.begin();

  uint32_t versiondata = nfc.getFirmwareVersion();
  if (!versiondata) {
    Serial.print("Didn't find PN53x board");
  } else {
    Serial.print("Found chip PN5"); Serial.println((versiondata>>24) & 0xFF, HEX);
    nfc.SAMConfig();
  }

  // WiFi Connect
  WiFi.mode(WIFI_STA);
  WiFi.begin(ssid, password);
  Serial.print("Connecting to WiFi");
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("\nWiFi connected");
  Serial.println(WiFi.localIP());

  // Socket Events
  socket.on("connect", onConnect);
  socket.on("disconnect", onDisconnect);
  socket.on("nfc:write", onWriteCommand);

  socket.begin(host, port);
}

void loop() {
  socket.loop();

  // Non-blocking poll? No, PN532 lib is blocking.
  // We use short retries to allow socket.loop() to run.
  nfc.setPassiveActivationRetries(0x02);

  uint8_t success;
  uint8_t uid[] = { 0, 0, 0, 0, 0, 0, 0 };
  uint8_t uidLength;

  success = nfc.readPassiveTargetID(PN532_MIFARE_ISO14443A, uid, &uidLength);

  if (success) {
    Serial.println("Card Detected!");

    // Format UID
    String formattedUid = "";
    for (uint8_t i = 0; i < uidLength; i++) {
        // if(i > 0) formattedUid += ":"; // Server expects clean UID without colons based on my backend regex change, or with?
        // Backend removes quotes. Let's send clean hex.
        if (uid[i] < 0x10) formattedUid += "0";
        formattedUid += String(uid[i], HEX);
    }
    formattedUid.toUpperCase();

    if (writeMode) {
        handleWrite(uid, uidLength);
    } else {
        handleRead(formattedUid, uid, uidLength);
    }

    // Debounce to prevent rapid re-reads
    delay(1000);
  }
}

void handleRead(String uidStr, uint8_t* uid, uint8_t uidLength) {
    Serial.print("Reading Card: "); Serial.println(uidStr);

    String cardData = "";
    uint8_t keyDefault[6] = { 0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF };
    uint8_t keyNDEF[6] = { 0xD3, 0xF7, 0xD3, 0xF7, 0xD3, 0xF7 };

    int blockNum = 4;
    bool stopReading = false;
    uint8_t ndefMsg[768] = {0};
    int bytesRead = 0;

    while (blockNum < 64 && !stopReading) {
        if ((blockNum + 1) % 4 == 0) {
            blockNum++;
            continue;
        }

        if (blockNum % 4 == 0 || blockNum == 4) {
            bool auth = nfc.mifareclassic_AuthenticateBlock(uid, uidLength, blockNum, 0, keyDefault);
            if (!auth) {
                uint8_t uidRetry[7]; uint8_t uidLenRetry;
                nfc.readPassiveTargetID(PN532_MIFARE_ISO14443A, uidRetry, &uidLenRetry, 100);
                auth = nfc.mifareclassic_AuthenticateBlock(uid, uidLength, blockNum, 0, keyNDEF);
            }
            if (!auth) break;
        }

        uint8_t data[16];
        if (nfc.mifareclassic_ReadDataBlock(blockNum, data)) {
            for(int i=0; i<16 && !stopReading; i++) {
                ndefMsg[bytesRead++] = data[i];
                if (data[i] == 0xFE && bytesRead > 2) stopReading = true;
            }
        } else {
            break; // Read failed
        }
        blockNum++;
    }

    if (bytesRead > 0 && ndefMsg[0] == 0x03) {
        int idx = 1;
        int ndefLen = ndefMsg[idx++];
        if (ndefLen == 0xFF) {
            ndefLen = (ndefMsg[idx] << 8) | ndefMsg[idx+1];
            idx += 2;
        }

        uint8_t recordHeader = ndefMsg[idx++];
        uint8_t typeLen = ndefMsg[idx++];

        int payloadLen = 0;
        bool isShortRecord = (recordHeader & 0x10) != 0;

        if (isShortRecord) {
            payloadLen = ndefMsg[idx++];
        } else {
            payloadLen = (ndefMsg[idx] << 24) | (ndefMsg[idx+1] << 16) | (ndefMsg[idx+2] << 8) | ndefMsg[idx+3];
            idx += 4;
        }

        uint8_t type = ndefMsg[idx++];
        if (type == 'T') {
            uint8_t statusByte = ndefMsg[idx++];
            uint8_t langLen = statusByte & 0x3F;
            idx += langLen; // skip language code

            int textLen = payloadLen - langLen - 1;
            for (int i=0; i<textLen && idx < bytesRead; i++) {
                cardData += (char)ndefMsg[idx++];
            }
        }
    } else {
        // Fallback classic string
        for(int i=0; i<bytesRead; i++) {
            if (ndefMsg[i] == 0x00 || ndefMsg[i] == 0xFE) break;
            cardData += (char)ndefMsg[i];
        }
    }

    if (cardData.length() == 0) cardData = "{}";

    cardData.replace("\\", "\\\\");
    cardData.replace("\"", "\\\"");
    cardData.replace("\n", "\\n");
    cardData.replace("\r", "\\r");

    String payload = "{\"uid\":\"" + uidStr + "\",\"data\":\"" + cardData + "\"}";

    Serial.println("Payload: " + payload);
    socket.emit("nfc:read", payload.c_str());
}

void handleWrite(uint8_t* uid, uint8_t uidLength) {
    Serial.println("Writing to Card...");
    Serial.println("Payload: " + dataToWrite);

    if (uidLength != 4) {
        Serial.println("Only Mifare Classic Supported for Write (4 byte UID)");
        return;
    }

    // We need to write 'dataToWrite' across blocks 4, 5, 6...
    // 1. Authenticate Sector 1
    uint8_t keyDefault[6] = { 0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF };
    uint8_t keyNDEF[6] = { 0xD3, 0xF7, 0xD3, 0xF7, 0xD3, 0xF7 };

    bool authSuccess = nfc.mifareclassic_AuthenticateBlock(uid, uidLength, 4, 0, keyDefault);

    if (!authSuccess) {
        Serial.println("Default Key Auth Failed. Re-detecting card to try NDEF Key...");
        uint8_t uidRetry[7];
        uint8_t uidLenRetry;
        if (nfc.readPassiveTargetID(PN532_MIFARE_ISO14443A, uidRetry, &uidLenRetry, 100)) {
            authSuccess = nfc.mifareclassic_AuthenticateBlock(uid, uidLength, 4, 0, keyNDEF);
        }
    }

    if (authSuccess) {
        Serial.println("Auth Success!");

        int textLen = dataToWrite.length();
        int payloadLen = textLen + 3; // 1 byte status + 2 bytes for 'en'

        // Max NDEF space on 1K is 716 bytes.
        if (payloadLen > 700) {
            Serial.println("Payload too large for 1K card!");
            return;
        }

        bool isShortRecord = payloadLen < 255;
        int ndefLen = isShortRecord ? (payloadLen + 4) : (payloadLen + 7);
        bool isShortTlv = ndefLen < 255;
        int tlvHeaderLen = isShortTlv ? 2 : 4;

        int totalBytes = tlvHeaderLen + ndefLen + 1; // +1 for 0xFE

        uint8_t ndefMsg[768] = {0}; // safe max for 1K
        int idx = 0;

        ndefMsg[idx++] = 0x03; // NDEF Message TLV
        if (isShortTlv) {
            ndefMsg[idx++] = (uint8_t)ndefLen;
        } else {
            ndefMsg[idx++] = 0xFF;
            ndefMsg[idx++] = (ndefLen >> 8) & 0xFF;
            ndefMsg[idx++] = ndefLen & 0xFF;
        }

        ndefMsg[idx++] = isShortRecord ? 0xD1 : 0xC1; // Record Header
        ndefMsg[idx++] = 0x01; // Type Length

        if (isShortRecord) {
            ndefMsg[idx++] = (uint8_t)payloadLen;
        } else {
            ndefMsg[idx++] = 0x00;
            ndefMsg[idx++] = 0x00;
            ndefMsg[idx++] = (payloadLen >> 8) & 0xFF;
            ndefMsg[idx++] = payloadLen & 0xFF;
        }

        ndefMsg[idx++] = 0x54; // 'T'
        ndefMsg[idx++] = 0x02; // Status byte
        ndefMsg[idx++] = 'e';
        ndefMsg[idx++] = 'n';

        for(int i = 0; i < textLen; i++) {
            ndefMsg[idx++] = dataToWrite.charAt(i);
        }

        ndefMsg[idx++] = 0xFE; // Terminator

        int blockNum = 4;
        int byteOffset = 0;

        while (byteOffset < totalBytes && blockNum < 64) {
            // Check if it's a sector trailer
            if ((blockNum + 1) % 4 == 0) {
                blockNum++;
                continue;
            }

            // Authenticate sector
            if (blockNum % 4 == 0 || blockNum == 4) {
                bool auth = nfc.mifareclassic_AuthenticateBlock(uid, uidLength, blockNum, 0, keyDefault);
                if (!auth) {
                    uint8_t uidRetry[7]; uint8_t uidLenRetry;
                    nfc.readPassiveTargetID(PN532_MIFARE_ISO14443A, uidRetry, &uidLenRetry, 100);
                    auth = nfc.mifareclassic_AuthenticateBlock(uid, uidLength, blockNum, 0, keyNDEF);
                }
                if (!auth) {
                    Serial.print("Auth failed at sector for block "); Serial.println(blockNum);
                    return;
                }
            }

            uint8_t data[16] = {0};
            for (int i = 0; i < 16; i++) {
                if (byteOffset < totalBytes) {
                    data[i] = ndefMsg[byteOffset++];
                }
            }

            if (!nfc.mifareclassic_WriteDataBlock(blockNum, data)) {
                Serial.print("Write failed at block "); Serial.println(blockNum);
                return;
            }
            Serial.print("Block "); Serial.print(blockNum); Serial.println(" Written");
            blockNum++;
        }

        Serial.println("Write Success!");
        socket.emit("nfc:write_success", "\"true\"");

        // Reset state
        writeMode = false;
        dataToWrite = "";

    } else {
        Serial.println("Auth Failed for Write (Tried Default & NDEF Keys)");
    }
}

void onConnect(const char * payload, size_t length) {
  Serial.println("Socket Connected!");
}

void onDisconnect(const char * payload, size_t length) {
  Serial.println("Socket Disconnected!");
}

void onWriteCommand(const char * payload, size_t length) {
    Serial.print("Received Write Command: ");
    Serial.println(payload);

    // Payload usually comes with quotes from Socket.io library handling?
    // e.g. "{\"n\":\"Bella\"...}"
    // We clean it if needed.
    String p = String(payload);

    // Very basic clean up of outer quotes if present
    if (p.startsWith("\"") && p.endsWith("\"")) {
        p = p.substring(1, p.length()-1);
    }
    // Unescape quotes if needed ( \" -> " )
    p.replace("\\\"", "\"");

    dataToWrite = p;
    writeMode = true;
    Serial.println("Entered WRITE MODE. Waiting for tag...");
}
