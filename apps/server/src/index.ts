import express from "express";
import http from "http";
import { Server } from "socket.io";
import mongoose from "mongoose";
import cors from "cors";
import dotenv from "dotenv";
import { Cattle } from "./models/Cattle";
import cattleRoutes from "./routes/cattle";
import pc from "picocolors";
import { mapCattleToNfcRecords, mapNfcRecordsToCattle } from "../../../packages/shared/mapping";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const getTimestamp = () => pc.gray(`[${new Date().toLocaleTimeString()}]`);

app.use((req, res, next) => {
	console.log(`${getTimestamp()} ${pc.yellow("[REQ]")} ${req.method} ${req.url} | UA: ${req.headers["user-agent"]}`);
	next();
});

app.use("/api/cattle", cattleRoutes);

app.get("/api/status", (req, res) => {
	res.json({ status: "ok", server: "CattleWand 2.0", time: new Date() });
});

const server = http.createServer(app);
const io = new Server(server, {
	cors: {
		origin: "*",
		methods: ["GET", "POST"],
	},
	allowEIO3: true,
	transports: ["websocket", "polling"],
	pingInterval: 25000,
	pingTimeout: 60000,
});

// MongoDB Connection
const MONGO_URI = process.env.MONGO_URI || "mongodb://localhost:27017/cattle-management";
mongoose
	.connect(MONGO_URI)
	.then(() => console.log(`${getTimestamp()} ${pc.green("[DB]")} MongoDB Connected`))
	.catch((err) => console.error(`${getTimestamp()} ${pc.red("[ERROR]")} MongoDB Connection Error:`, err));

// State Management for NFC Writes
const writeSessions = new Map<string, { targetUid: string; data: any }>();
let wandStatus = { connected: false, lastSeen: null as Date | null };
let wandWatchdog: any = null;

io.use((socket, next) => {
	const ip = socket.handshake.address;
	const transport = socket.handshake.query.transport;
	const eio = socket.handshake.query.EIO;
	const userAgent = socket.handshake.headers["user-agent"] || "Unknown";

	console.log(
		`${getTimestamp()} ${pc.blue("[ATTEMPT]")} IP: ${ip} | EIO: ${eio} | Transport: ${transport} | UA: ${userAgent}`,
	);
	next();
});

io.on("connection", (socket) => {
	console.log(`${getTimestamp()} ${pc.cyan("[LINK]")} New connection: ${socket.id}`);

	// Immediately send current wand status to new clients
	socket.emit("hardware:status", wandStatus);

	socket.on("connect_error", (err) => {
		console.log(`${getTimestamp()} ${pc.red("[ERR]")} Connect Error (${socket.id}):`, err.message);
	});

	// --- NFC READ HANDLING ---
	socket.on("nfc:read", async (rawPayload: any) => {
		let payload = rawPayload;
		
		// Handle potential stringified JSON from hardware
		if (typeof rawPayload === 'string' && rawPayload.trim().startsWith('{')) {
			try {
				payload = JSON.parse(rawPayload);
			} catch (e) {
				console.error(`${getTimestamp()} ${pc.red("[ERR]")} Failed to parse hardware JSON:`, e);
			}
		}

		console.log(`${getTimestamp()} ${pc.blue("[SCAN]")} Tag ID: ${pc.bold(payload?.uid || "UNKNOWN")}`);

		if (!payload?.uid) {
			return console.warn(`${getTimestamp()} ${pc.yellow("[WARN]")} Received scan with missing UID`);
		}

		const cattleFromCard = mapNfcRecordsToCattle(payload.uid, payload.records || []);

		try {
			const cattle = await Cattle.findOne({ uid: payload.uid });
			
			// Broadcast to ALL clients (including frontend)
			io.emit("nfc:data", {
				found: !!cattle,
				cardData: cattleFromCard,
				dbData: cattle,
				uid: payload.uid,
			});
			
			console.log(`${getTimestamp()} ${pc.green("[DISPATCH]")} Scan result broadcasted to all clients`);
		} catch (error) {
			console.error(`${getTimestamp()} ${pc.red("[ERROR]")} Finding cattle:`, error);
			socket.emit("error", "Internal server error during NFC read");
		}
	});

	// --- NFC WRITE INITIATION ---
	socket.on("nfc:write:start", (payload: { targetUid: string; data: any }) => {
		try {
			const cleanUid = payload.targetUid?.toUpperCase().trim();
			console.log(`${getTimestamp()} ${pc.blue("[WRITE]")} Initiating for UID: ${pc.bold(cleanUid)}`);
			
			if (!cleanUid) {
				console.error(`${getTimestamp()} ${pc.red("[ERR]")} Missing target UID for write`);
				return socket.emit("nfc:write:result", { success: false, error: "MISSING_UID" });
			}

			// Scrub internal DB fields from data
			let scrubbedData = payload.data;
			if (payload.data && typeof payload.data === "object" && !Array.isArray(payload.data)) {
				const { _id, __v, createdAt, updatedAt, ...rest } = payload.data;
				scrubbedData = rest;
			}
			
			// Store session against the UID for easy retrieval by hardware feedback
			writeSessions.set(cleanUid, { targetUid: cleanUid, data: scrubbedData });

			let records: string[] = [];
			if (Array.isArray(scrubbedData)) {
				records = scrubbedData;
			} else {
				records = mapCattleToNfcRecords(scrubbedData as any);
			}

			// Ensure exactly 14 records, padded with empty strings
			const paddedRecords = [...records, ...Array(14).fill("")].slice(0, 14);
			const arduinoPayload = `${cleanUid}|${paddedRecords.join("|")}`;
			
			console.log(`${getTimestamp()} ${pc.green("[ARMED]")} Sending payload to hardware: ${pc.gray(arduinoPayload.substring(0, 20) + "...")}`);
			
			// Broadcast to everyone (Hardware + other Frontends)
			io.emit("hardware:write:mode", arduinoPayload);
			
			// Return confirmation to the specific initiator
			socket.emit("nfc:write:pending", { uid: cleanUid });
		} catch (err: any) {
			console.error(`${getTimestamp()} ${pc.red("[ERR]")} Write initiation failed:`, err.message);
			socket.emit("nfc:write:result", { success: false, error: "INIT_FAILED" });
		}
	});

	socket.on("nfc:write:cancel", () => {
		console.log(`${getTimestamp()} ${pc.yellow("[CANCEL]")} Aborting write session`);
		writeSessions.delete(socket.id);
		io.emit("hardware:write:abort", "CANCELLED");
	});

	// --- HEARTBEAT ---
	socket.on("heartbeat", () => {
		const now = new Date();
		wandStatus = { connected: true, lastSeen: now };
		io.emit("hardware:status", wandStatus);

		// Reset watchdog timer
		if (wandWatchdog) clearTimeout(wandWatchdog);
		wandWatchdog = setTimeout(() => {
			console.log(`${getTimestamp()} ${pc.red("[WATCHDOG]")} Wand heartbeat lost (30s timeout)`);
			wandStatus.connected = false;
			// Keep lastSeen so UI can show "Offline (Last seen ...)"
			io.emit("hardware:status", wandStatus);
		}, 30000); 
	});

	// --- HARDWARE FEEDBACK ---
	socket.on("hardware:write:feedback", (rawFeedback: any) => {
		let feedback: { success: boolean; uidDetected: string; error?: string };
		try {
			feedback = typeof rawFeedback === "string" ? JSON.parse(rawFeedback) : rawFeedback;
		} catch (e) {
			console.error(`${getTimestamp()} ${pc.red("[ERROR]")} Failed to parse feedback:`, rawFeedback);
			return;
		}
		const session =
			Array.from(writeSessions.values()).find((s) => s.targetUid === feedback.uidDetected) ||
			Array.from(writeSessions.values())[0];

		if (!session) return;

		if (feedback.success) {
			console.log(`${getTimestamp()} ${pc.green("[OK]")} Hardware Write success for: ${feedback.uidDetected}`);
			io.emit("nfc:write:result", { success: true, uid: feedback.uidDetected });
		} else {
			console.log(`${getTimestamp()} ${pc.yellow("[WARN]")} Hardware Write failure: ${feedback.error}`);
			io.emit("nfc:write:result", {
				success: false,
				uidDetected: feedback.uidDetected,
				error: feedback.error || "UID Mismatch",
			});
		}
	});

	socket.on("disconnect", () => {
		console.log(`${getTimestamp()} ${pc.magenta("[DROP]")} Disconnected: ${socket.id}`);
		writeSessions.delete(socket.id);
	});
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, "0.0.0.0", () => {
	console.log(`${getTimestamp()} ${pc.bold(pc.green("[READY]"))} Server running on port ${PORT}`);
});
