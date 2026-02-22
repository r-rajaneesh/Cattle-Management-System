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

				if (changed) {
					await cattle.save();
					console.log(`Synced DB with card data for cattle: ${cattle.name}`);
				}

				// Broadcast to all connected clients (Frontend)
				io.emit("cattle:data", cattle);
			} else {
				// We don't have this cattle in the DB.
				// If the card has valid data (e.g. at least an ID and a Name), we could auto-register it.
				// Otherwise, emit unknown as before.
				if (cardData.id && cardData.n) {
					console.log(`Auto-registering unknown cattle from card data: ${cardData.n}`);
					cattle = await createCattle({
						uid: cleanUid,
						internalId: cardData.id,
						name: cardData.n,
						status: cardData.s || "Healthy",
						age: cardData.a,
						weight: cardData.w,
						breed: cardData.b,
						dob: cardData.dob ? new Date(cardData.dob) : new Date(),
						medications: cardData.medications || [],
						healthCheckups: cardData.healthCheckups || [],
					});
					io.emit("cattle:data", cattle);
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

		// Broadcast to ESP32 (assuming it's listening on 'nfc:write')
		// We send the raw string to be written to the block(s)
		io.emit("nfc:write", data.cardData);
	});

	// Event: ESP32 confirms write success
	socket.on("nfc:write_success", (status: string) => {
		console.log("ESP32 confirmed write successful:", status);
		// Broadcast to frontend
		io.emit("nfc:write_success", status);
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

	socket.on("disconnect", () => {
		console.log(`Client disconnected: ${socket.id}`);
	});
});

io.listen(PORT);
