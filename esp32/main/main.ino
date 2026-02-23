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
String targetWriteUid = "";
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
  uint8_t uid[7] = { 0, 0, 0, 0, 0, 0, 0 };
  uint8_t uidLength;

  // Executed in loop() without delay() to prevent WDT resets
  success = nfc.readPassiveTargetID(PN532_MIFARE_ISO14443A, uid, &uidLength, 50);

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
        if (targetWriteUid != "" && formattedUid != targetWriteUid) {
            Serial.println("UID Mismatch! Expected: " + targetWriteUid + ", Got: " + formattedUid);
            socket.emit("nfc:write_error", "\"UID Mismatch\"");
            writeMode = false;
            targetWriteUid = "";
            dataToWrite = "";
        } else {
            handleWrite(uid, uidLength);
        }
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

    if (uidLength == 7) {
        uint8_t pageData[4];
        if (nfc.ntag2xx_ReadPage(4, pageData)) {
            uint8_t offset = 0;
            while(offset < 4 && pageData[offset] != 0x03) {
                offset++;
            }

            if (offset < 4) {
                uint8_t ndefLength;
                uint8_t bytesRead = 0;
                uint8_t currentPage;
                uint8_t pageOffset;

                if (offset + 1 < 4) {
                    ndefLength = pageData[offset + 1];
                    currentPage = 4;
                    pageOffset = offset + 2;
                } else {
                    uint8_t temp[4];
                    nfc.ntag2xx_ReadPage(5, temp);
                    ndefLength = temp[0];
                    currentPage = 5;
                    pageOffset = 1;
                }

                if (ndefLength > 0 && ndefLength != 0xFF) {
                    uint8_t* ndefBuffer = (uint8_t*)malloc(ndefLength);
                    if (ndefBuffer != NULL) {
                        while (bytesRead < ndefLength) {
                            uint8_t tempPage[4];
                            if (currentPage == 4) {
                                for(uint8_t i = pageOffset; i < 4 && bytesRead < ndefLength; i++) {
                                    ndefBuffer[bytesRead++] = pageData[i];
                                }
                                pageOffset = 0;
                                currentPage++;
                            } else {
                                if(nfc.ntag2xx_ReadPage(currentPage, tempPage)) {
                                    for(uint8_t i = pageOffset; i < 4 && bytesRead < ndefLength; i++) {
                                        ndefBuffer[bytesRead++] = tempPage[i];
                                    }
                                    pageOffset = 0;
                                    currentPage++;
                                } else {
                                    break;
                                }
                            }
                        }

                        if (bytesRead >= 5 && ndefBuffer[0] == 0xD1 && ndefBuffer[3] == 0x54) {
                            uint8_t payloadLength = ndefBuffer[2];
                            uint8_t statusByte = ndefBuffer[4];
                            uint8_t langLength = statusByte & 0x3F;

                            uint8_t textStart = 5 + langLength;
                            int textLength = payloadLength - langLength - 1;

                            if (textLength > 0 && textStart + textLength <= bytesRead) {
                                for(int i = 0; i < textLength; i++) {
                                    cardData += (char)ndefBuffer[textStart + i];
                                }
                            }
                        }
                        free(ndefBuffer);
                    }
                }
            }
        }
    } else if (uidLength == 4) {
        // Mifare Classic 1K logic
        uint8_t keyDefault[6] = { 0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF };
        uint8_t keyNDEF[6] = { 0xD3, 0xF7, 0xD3, 0xF7, 0xD3, 0xF7 };

        int blockNum = 4;
        uint8_t ndefMsg[768] = {0};
        int bytesRead = 0;
        int expectedTotalBytes = 768;
        bool foundNdefTlv = false;

        while (blockNum < 64 && bytesRead < expectedTotalBytes && bytesRead < 768) {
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
                for(int i=0; i<16; i++) {
                    if (bytesRead < 768) ndefMsg[bytesRead++] = data[i];
                }

                if (!foundNdefTlv && bytesRead >= 16) {
                    int tempIdx = 0;
                    while (tempIdx < bytesRead - 4) {
                        if (ndefMsg[tempIdx] == 0x00) {
                            tempIdx++;
                        } else if (ndefMsg[tempIdx] == 0x03) {
                            tempIdx++;
                            int len = ndefMsg[tempIdx++];
                            if (len == 0xFF) {
                                len = (ndefMsg[tempIdx] << 8) | ndefMsg[tempIdx+1];
                                tempIdx += 2;
                            }
                            expectedTotalBytes = tempIdx + len + 1; // +1 for 0xFE terminator
                            foundNdefTlv = true;
                            break;
                        } else if (ndefMsg[tempIdx] == 0xFE) {
                            expectedTotalBytes = tempIdx + 1;
                            foundNdefTlv = true;
                            break;
                        } else {
                            tempIdx++;
                            int len = ndefMsg[tempIdx++];
                            if (len == 0xFF) {
                                len = (ndefMsg[tempIdx] << 8) | ndefMsg[tempIdx+1];
                                tempIdx += 2;
                            }
                            tempIdx += len;
                        }
                    }
                }
            } else {
                break; // Read failed
            }
            blockNum++;
        }

        // Parse the NDEF message text
        int idx = 0;
        while (idx < bytesRead) {
            if (ndefMsg[idx] == 0x00) {
                idx++;
            } else if (ndefMsg[idx] == 0x03) {
                idx++;
                int ndefLen = ndefMsg[idx++];
                if (ndefLen == 0xFF) {
                    if (idx + 1 >= bytesRead) break;
                    ndefLen = (ndefMsg[idx] << 8) | ndefMsg[idx+1];
                    idx += 2;
                }

                if (idx >= bytesRead) break;
                uint8_t recordHeader = ndefMsg[idx++];
                uint8_t typeLen = ndefMsg[idx++];

                int payloadLen = 0;
                bool isShortRecord = (recordHeader & 0x10) != 0;
                if (isShortRecord) {
                    if (idx >= bytesRead) break;
                    payloadLen = ndefMsg[idx++];
                } else {
                    if (idx + 3 >= bytesRead) break;
                    payloadLen = (ndefMsg[idx] << 24) | (ndefMsg[idx+1] << 16) | (ndefMsg[idx+2] << 8) | ndefMsg[idx+3];
                    idx += 4;
                }

                if (idx >= bytesRead) break;
                uint8_t type = ndefMsg[idx++];
                if (type == 0x54) { // 'T'
                    if (idx >= bytesRead) break;
                    uint8_t statusByte = ndefMsg[idx++];
                    uint8_t langLen = statusByte & 0x3F;
                    idx += langLen;

                    int textLen = payloadLen - langLen - 1;
                    for (int i=0; i<textLen && idx < bytesRead; i++) {
                        cardData += (char)ndefMsg[idx++];
                    }
                }
                break; // Only parse first record for now
            } else if (ndefMsg[idx] == 0xFE) {
                break;
            } else {
                idx++;
                if (idx >= bytesRead) break;
                int len = ndefMsg[idx++];
                if (len == 0xFF) {
                    if (idx + 1 >= bytesRead) break;
                    len = (ndefMsg[idx] << 8) | ndefMsg[idx+1];
                    idx += 2;
                }
                idx += len;
            }
        }
    } else {
        Serial.println("Unsupported UID length.");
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

    if (uidLength != 4) {
        Serial.println("Only Mifare Classic Supported for Write (4 byte UID)");
        return;
    }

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

        if (payloadLen > 700) {
            Serial.println("Payload too large for 1K card!");
            return;
        }

        bool isShortRecord = payloadLen <= 255;
        int ndefLen = isShortRecord ? (payloadLen + 4) : (payloadLen + 7);
        bool isShortTlv = ndefLen < 255;
        int tlvHeaderLen = isShortTlv ? 2 : 4;

        int totalBytes = tlvHeaderLen + ndefLen + 1; // +1 for 0xFE

        uint8_t ndefMsg[768] = {0};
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
            ndefMsg[idx++] = (payloadLen >> 24) & 0xFF;
            ndefMsg[idx++] = (payloadLen >> 16) & 0xFF;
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

    // We can parse uid|payload
    int splitIdx = p.indexOf('|');
    if (splitIdx != -1) {
        targetWriteUid = p.substring(0, splitIdx);
        dataToWrite = p.substring(splitIdx + 1);
    } else {
        targetWriteUid = "";
        dataToWrite = p;
    }

    writeMode = true;
    Serial.println("Entered WRITE MODE. Waiting for exact tag " + targetWriteUid + "...");
}
