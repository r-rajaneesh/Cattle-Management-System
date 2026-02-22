import { io } from "socket.io-client";

const socket = io("http://localhost:3000");

const knownTags = ["04:A3:4B:C2", "D3:56:89:12"];
const unknownTag = "FF:FF:FF:FF";

socket.on("connect", () => {
	console.log("Connected to server as simulator");

	// Simulate scanning a known tag
	setTimeout(() => {
		console.log(`Simulating scan of known tag: ${knownTags[0]}`);
		socket.emit("nfc:read", knownTags[0]);
	}, 1000);

	// Simulate scanning another known tag
	setTimeout(() => {
		console.log(`Simulating scan of known tag: ${knownTags[1]}`);
		socket.emit("nfc:read", knownTags[1]);
	}, 5000);

	// Simulate scanning an unknown tag
	setTimeout(() => {
		console.log(`Simulating scan of unknown tag: ${unknownTag}`);
		socket.emit("nfc:read", unknownTag);
	}, 9000);

	// Disconnect after simulation
	setTimeout(() => {
		console.log("Simulation complete, disconnecting...");
		socket.disconnect();
		process.exit(0);
	}, 12000);
});

socket.on("cattle:data", (data) => {
	console.log("Server responded with Cattle Data:", data.name);
});

socket.on("cattle:unknown", (data) => {
	console.log("Server responded with Unknown Tag:", data.uid);
});
