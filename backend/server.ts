import { Server } from "socket.io";
import { createCattle, getCattleByUid } from "./database";

const PORT = 3000;
const CORS_ORIGIN = "*"; // Allow all for development

const io = new Server({
	cors: {
		origin: CORS_ORIGIN,
	},
	allowEIO3: true, // IMPORTANT: Enable support for older clients (like ESP32 libs)
});

import { connectDB } from "./database";

import { Cattle } from "./models/Cattle";

connectDB();
console.log(`Socket.io server starting on port ${PORT}...`);

io.on("connection", async (socket) => {
	console.log(`Client connected: ${socket.id}`);

	try {
		const history = await Cattle.find().sort({ lastSeen: -1 }).limit(50);
		socket.emit("cattle:history", history);
	} catch (e) {
		console.error("Failed to send initial history:", e);
	}

	// Event: NFC Reader (ESP32) sends a UID
	socket.on("nfc:read", async (rawPayload: any) => {
		try {
			// Handle the new payload format from ESP32 which sends a JSON string:
			// {"uid":"...","data":{...}}
			// Some older esp32 versions might send just the UID string, let's gracefully handle both.
			let payloadObj;

			if (typeof rawPayload === "string") {
				try {
					payloadObj = JSON.parse(rawPayload);
				} catch (e) {
					// Fallback to old behavior if it's just a raw uid string
					payloadObj = { uid: rawPayload.replace(/"/g, ""), data: {} };
				}
			} else if (typeof rawPayload === "object" && rawPayload !== null) {
				// Handled gracefully if socket.io parsed it automatically or it was sent as an object
				payloadObj = rawPayload;
			} else {
				console.error("Invalid payload type for nfc:read:", typeof rawPayload);
				return;
			}

			if (!payloadObj || !payloadObj.uid) {
				console.error("Invalid payload received for nfc:read: missing uid");
				return;
			}

			const cleanUid = String(payloadObj.uid).replace(/"/g, "");
			let cardData = payloadObj.data || {};

			// If the cardData came across as the NDEF Text String, let's parse it into an object: `ID:C001,Name:Bella`
			if (typeof cardData === "string") {
				const parsedData: any = {};
				const idMatch = cardData.match(/ID:([^,]*)/);
				const nameMatch = cardData.match(/Name:([^,]*)/);
				const dobMatch = cardData.match(/DOB:([^,]*)/);
				const statusMatch = cardData.match(/Status:([^,]*)/);
				const ageMatch = cardData.match(/Age:([^,]*)/);
				const weightMatch = cardData.match(/Weight:([^,]*)/);
				const breedMatch = cardData.match(/Breed:([^,]*)/);
				const medsMatch = cardData.match(/Meds:([^,]*)/);
				const checksMatch = cardData.match(/Checks:(.*)/);

				if (idMatch && idMatch[1]) parsedData.id = idMatch[1].trim();
				if (nameMatch && nameMatch[1]) parsedData.n = nameMatch[1].trim();
				if (dobMatch && dobMatch[1]) parsedData.dob = dobMatch[1].trim();
				if (statusMatch && statusMatch[1]) parsedData.s = statusMatch[1].trim();
				if (ageMatch && ageMatch[1] && ageMatch[1] !== "undefined") parsedData.a = Number(ageMatch[1].trim());
				if (weightMatch && weightMatch[1] && weightMatch[1] !== "undefined")
					parsedData.w = Number(weightMatch[1].trim());
				if (breedMatch && breedMatch[1]) parsedData.b = breedMatch[1].trim();

				if (medsMatch && medsMatch[1] && medsMatch[1].trim() !== "") {
					parsedData.medications = medsMatch[1]
						.split("|")
						.map((m) => {
							const match = m.match(/(.*?)\((.*)\)/);
							return match ? { name: match[1], date: match[2], notes: "From Card" } : null;
						})
						.filter(Boolean);
				}
				if (checksMatch && checksMatch[1] && checksMatch[1].trim() !== "") {
					parsedData.healthCheckups = checksMatch[1]
						.split("|")
						.map((c) => {
							const parts = c.split(":");
							return parts.length >= 2 ?
									{ date: parts[0], result: parts[1], vetName: "Unknown", notes: "From Card" }
								:	null;
						})
						.filter(Boolean);
				}

				cardData = parsedData; // Assign this parsed object over so the sync script works seamlessly
			}

			console.log(`Received NFC UID: ${cleanUid}`);
			console.log(`Card Data:`, cardData);

			let cattle = await getCattleByUid(cleanUid);

			if (cattle) {
				console.log(`Identified Cattle: ${cattle.name}`);

				// Sync MongoDB fields from Card Data if present
				let changed = false;
				if (cardData.id && cattle.internalId !== cardData.id) {
					cattle.internalId = cardData.id;
					changed = true;
				}
				if (cardData.n && cattle.name !== cardData.n) {
					cattle.name = cardData.n;
					changed = true;
				}
				if (cardData.s && cattle.status !== cardData.s) {
					cattle.status = cardData.s;
					changed = true;
				}
				if (cardData.a && cattle.age !== cardData.a) {
					cattle.age = cardData.a;
					changed = true;
				}
				if (cardData.w && cattle.weight !== cardData.w) {
					cattle.weight = cardData.w;
					changed = true;
				}
				if (cardData.b && cattle.breed !== cardData.b) {
					cattle.breed = cardData.b;
					changed = true;
				}
				if (cardData.dob && new Date(cattle.dob).getTime() !== new Date(cardData.dob).getTime()) {
					cattle.dob = new Date(cardData.dob);
					changed = true;
				}
				if (cardData.medications && JSON.stringify(cattle.medications) !== JSON.stringify(cardData.medications)) {
					cattle.medications = cardData.medications;
					changed = true;
				}
				if (
					cardData.healthCheckups &&
					JSON.stringify(cattle.healthCheckups) !== JSON.stringify(cardData.healthCheckups)
				) {
					cattle.healthCheckups = cardData.healthCheckups;
					changed = true;
				}

				if (Object.keys(cardData).length === 0) {
					if (cattle.internalId || cattle.name || cattle.breed || cattle.weight || cattle.age) {
						changed = true;
					}
				}

				if (changed) {
					console.log(`Data conflict detected for cattle: ${cattle.name}`);
					// Instead of auto-saving, we emit a conflict event to ask the user
					// We don't save the modified 'cattle' object to DB yet.

					// Send the original DB state, not the newly modified 'cattle' object
					const originalDbCattle = await getCattleByUid(cleanUid);

					io.emit("cattle:conflict", {
						uid: cleanUid,
						mongoData: originalDbCattle,
						cardData: cardData,
					});
				} else {
					// If no changes, or just identical data, broadcast as normal
					io.emit("cattle:data", cattle);
				}
			} else {
				// We don't have this cattle in the DB.
				if (cardData.id && cardData.n) {
					console.log(`Unknown tag with data found: ${cardData.n}. Prompting user to import or erase.`);
					io.emit("cattle:unknown_with_data", {
						uid: cleanUid,
						cardData: cardData,
					});
				} else {
					console.log("Unknown Tag (no usable data on card)");
					io.emit("cattle:unknown", { uid: cleanUid });
				}
			}
		} catch (error) {
			console.error("Error processing nfc:read event:", error);
		}
	});

	// Event: Frontend requests to register a new cattle
	socket.on("cattle:register", async (data: any) => {
		console.log("Registering new cattle:", data);
		try {
			const { uid, ...rest } = data;
			// Check if exists
			let cattle = await getCattleByUid(uid);
			if (cattle) {
				// Update existing
				Object.assign(cattle, rest);
				await cattle.save();
				console.log("Updated cattle:", cattle.name);
			} else {
				// Create new
				cattle = await createCattle(data);
				console.log("Created cattle:", cattle.name);
			}
			io.emit("cattle:updated", cattle); // Notify all clients
		} catch (err) {
			console.error("Registration error:", err);
			socket.emit("error", { message: "Failed to register cattle" });
		}
	});

	// Event: Frontend requests to Write Data to Card
	// This forwards the command to the ESP32
	socket.on("nfc:write_request", (data: { uid: string; cardData: string }) => {
		console.log(`Request to write to card: ${data.uid}`);
		console.log(`Data payload: ${data.cardData}`);

		// Broadcast to ESP32: we now send the UID and payload separated by a pipe
		io.emit("nfc:write", `${data.uid}|${data.cardData}`);
	});

	// Event: ESP32 confirms write success
	socket.on("nfc:write_success", (status: string) => {
		console.log("ESP32 confirmed write successful:", status);
		io.emit("nfc:write_success", status);
	});

	// Event: ESP32 reports a write error (e.g., UID mismatch)
	socket.on("nfc:write_error", (errorMsg: string) => {
		console.log("ESP32 reported write error:", errorMsg);
		io.emit("nfc:write_error", errorMsg);
	});

	// Event: Frontend requests to delete a cattle record
	socket.on("cattle:delete", async (uid: string) => {
		console.log("Deleting cattle with UID:", uid);
		try {
			await Cattle.findOneAndDelete({ uid });
			console.log(`Successfully deleted ${uid} from DB.`);
			io.emit("cattle:deleted", { uid });
		} catch (error) {
			console.error("Deletion error:", error);
		}
	});

	// Event: Frontend resolves a data conflict
	socket.on("cattle:resolve_conflict", async (data: { uid: string; resolution: "mongo" | "card"; mergedData: any }) => {
		try {
			console.log(`Resolving conflict for ${data.uid} with preference: ${data.resolution}`);
			let cattle = await getCattleByUid(data.uid);
			if (cattle && data.mergedData) {
				// Update DB with the resolved truth
				Object.assign(cattle, data.mergedData);
				await cattle.save();
				io.emit("cattle:updated", cattle);
				io.emit("cattle:data", cattle); // To trigger UI updates / scan view
			}
		} catch (error) {
			console.error("Conflict resolution error:", error);
		}
	});

	socket.on("disconnect", () => {
		console.log(`Client disconnected: ${socket.id}`);
	});
});

io.listen(PORT);
