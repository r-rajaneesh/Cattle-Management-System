import { AnimatePresence } from "framer-motion";
import { History, ScanLine, Wifi, WifiOff } from "lucide-react";
import { useEffect, useState } from "react";
import { io } from "socket.io-client";
import { CattleCard } from "./components/CattleCard";
import { CattleDetail } from "./components/CattleDetail";
import { ConfirmModal } from "./components/ConfirmModal";
import { ConflictModal } from "./components/ConflictModal";
import { RegisterModal } from "./components/RegisterModal";
import { Sidebar } from "./components/Sidebar";
import { ToastContainer, ToastType } from "./components/Toast";
import { Cattle } from "./types";

// Connect to the backend
const socket = io("http://localhost:3000");

function App() {
	const [isConnected, setIsConnected] = useState(socket.connected);
	const [activeTab, setActiveTab] = useState("dashboard");
	const [currentCattle, setCurrentCattle] = useState<Cattle | null>(null);
	const [scannedUid, setScannedUid] = useState<string | null>(null);
	const [cattleList, setCattleList] = useState<Cattle[]>([]); // In a real app, fetch from API
	const [detailOpen, setDetailOpen] = useState(false);
	const [registerOpen, setRegisterOpen] = useState(false);
	const [editModalData, setEditModalData] = useState<Cattle | null>(null);
	const [isWriting, setIsWriting] = useState(false);
	const [writeOnlyMode, setWriteOnlyMode] = useState(false);
	const [toast, setToast] = useState<{ message: string; type: ToastType } | null>(null);
	const [conflictData, setConflictData] = useState<{ uid: string; mongoData: Cattle; cardData: any } | null>(null);
	const [confirmModalData, setConfirmModalData] = useState<{
		title: string;
		message: string;
		confirmText?: string;
		cancelText?: string;
		onConfirm: () => void;
		onCancel: () => void;
		type?: "danger" | "info";
	} | null>(null);

	const showToast = (message: string, type: ToastType = "info") => {
		setToast({ message, type });
	};

	useEffect(() => {
		socket.on("connect", () => setIsConnected(true));
		socket.on("disconnect", () => setIsConnected(false));

		socket.on("cattle:history", (history: Cattle[]) => {
			console.log("Loaded history:", history);
			setCattleList(history);
		});

		socket.on("cattle:data", (data: Cattle) => {
			console.log("Scanned:", data);
			setCurrentCattle(data);
			setScannedUid(data.uid);
			// Add to local history list if not present
			setCattleList((prev) => {
				if (prev.find((c) => c.uid === data.uid)) return prev;
				return [data, ...prev];
			});
			// Automatically open detail view on scan if dashboard is active?
			// Maybe just show the card.
		});

		socket.on("cattle:conflict", (data) => {
			console.log("Conflict detected:", data);
			setConflictData(data);
		});

		socket.on("cattle:unknown", (data: { uid: string }) => {
			console.log("Unknown Tag:", data.uid);
			setScannedUid(data.uid);
			setCurrentCattle(null);

			setConfirmModalData({
				title: "Unknown Tag Detected",
				message: `Unknown Tag ${data.uid} detected. Would you like to register it?`,
				confirmText: "Register",
				onConfirm: () => {
					setRegisterOpen(true);
					setConfirmModalData(null);
				},
				onCancel: () => setConfirmModalData(null),
				type: "info",
			});
		});

		socket.on("cattle:unknown_with_data", (data: { uid: string; cardData: any }) => {
			console.log("Unknown Tag with foreign data:", data.uid);
			setScannedUid(data.uid);
			setCurrentCattle(null);

			setConfirmModalData({
				title: "Unknown Tag Contains Data",
				message: `Tag ${data.uid} is not in your database, but it contains cattle data (ID: ${data.cardData.id}, Name: ${data.cardData.n}). Would you like to import this profile into your database, or erase the card to use it for something else?`,
				confirmText: "Import Data",
				cancelText: "Erase Card",
				onConfirm: () => {
					// Register into the DB
					socket.emit("cattle:register", {
						uid: data.uid,
						internalId: data.cardData.id,
						name: data.cardData.n,
						status: data.cardData.s || "Healthy",
						age: data.cardData.a || 0,
						weight: data.cardData.w || 0,
						breed: data.cardData.b || "",
						dob: data.cardData.dob ? new Date(data.cardData.dob) : new Date(),
						medications: data.cardData.medications || [],
						healthCheckups: data.cardData.healthCheckups || [],
					});
					setConfirmModalData(null);
					showToast("Data imported successfully!", "success");
				},
				onCancel: () => {
					// Erase the tag by triggering a write of empty data
					setIsWriting(true);
					setWriteOnlyMode(true);
					setRegisterOpen(true);
					socket.emit("nfc:write_request", { uid: data.uid, cardData: "" });
					setConfirmModalData(null);
				},
				type: "info",
			});
		});

		socket.on("nfc:write_success", () => {
			showToast("Successfully wrote to NFC Card!", "success");
			setIsWriting(false);
			setRegisterOpen(false);
			setWriteOnlyMode(false);
			setEditModalData(null);
		});

		socket.on("nfc:write_error", (errorMsg: string) => {
			if (errorMsg === "UID Mismatch") {
				setConfirmModalData({
					title: "Wrong Card Detected",
					message:
						"The tapped card's UID does not match the cattle you initiated the write process for. Please scan the correct card.",
					confirmText: "Okay",
					onConfirm: () => setConfirmModalData(null),
					onCancel: () => setConfirmModalData(null),
					type: "danger",
				});
			} else {
				showToast(`Write Failed: ${errorMsg}`, "error");
			}
			setIsWriting(false);
			setRegisterOpen(false);
			setWriteOnlyMode(false);
		});

		socket.on("cattle:deleted", (data: { uid: string }) => {
			showToast("Cattle record deleted.", "success");
			setCattleList((prev) => prev.filter((c) => c.uid !== data.uid));
			if (currentCattle?.uid === data.uid) {
				setDetailOpen(false);
				setCurrentCattle(null);
			}
		});

		socket.on("cattle:updated", (data: Cattle) => {
			// Update list
			setCattleList((prev) => {
				const idx = prev.findIndex((c) => c.uid === data.uid);
				if (idx >= 0) {
					const newList = [...prev];
					newList[idx] = data;
					return newList;
				}
				return [data, ...prev];
			});
		});

		return () => {
			socket.off("connect");
			socket.off("disconnect");
			socket.off("cattle:data");
			socket.off("cattle:unknown");
			socket.off("cattle:unknown_with_data");
			socket.off("nfc:write_success");
			socket.off("nfc:write_error");
			socket.off("cattle:updated");
			socket.off("cattle:deleted");
			socket.off("cattle:conflict");
		};
	}, [currentCattle]);

	const handleRegister = (data: Partial<Cattle>) => {
		if (!scannedUid && !data.uid) {
			showToast("No card scanned! Please scan a card first.", "error");
			return;
		}
		const finalUid = scannedUid || "UNKNOWN_UID"; // Should ideally force scan

		const cattleData = { ...data, uid: finalUid };

		// 1. Save to Backend
		socket.emit("cattle:register", cattleData);

		// Compact data for card using a simple text format suitable for NDEF Text Record
		const parts = [
			`ID:${data.internalId || ""}`,
			`Name:${data.name || ""}`,
			`Age:${data.age || ""}`,
			`Breed:${data.breed || ""}`,
			`Weight:${data.weight || ""}`,
			`Status:${data.status || ""}`,
		];

		const medsStr = (data.medications || []).map((m: any) => `${m.name}(${m.date})`).join("|");
		if (medsStr) parts.push(`Meds:${medsStr}`);

		const checksStr = (data.healthCheckups || []).map((c: any) => `${c.date}:${c.result}`).join("|");
		if (checksStr) parts.push(`Checks:${checksStr}`);

		const cardPayload = parts.join(",");

		setIsWriting(true);
		setWriteOnlyMode(false);
		socket.emit("nfc:write_request", { uid: finalUid, cardData: cardPayload });
	};

	const handleConflictResolution = (resolution: "mongo" | "card") => {
		if (!conflictData) return;

		let mergedData: any = {};
		if (resolution === "mongo") {
			mergedData = conflictData.mongoData;
			// Write DB data to NFC card
			const data = conflictData.mongoData;
			const parts = [
				`ID:${data.internalId || ""}`,
				`Name:${data.name || ""}`,
				`Age:${data.age || ""}`,
				`Breed:${data.breed || ""}`,
				`Weight:${data.weight || ""}`,
				`Status:${data.status || ""}`,
			];

			const medsStr = (data.medications || []).map((m: any) => `${m.name}(${m.date})`).join("|");
			if (medsStr) parts.push(`Meds:${medsStr}`);

			const checksStr = (data.healthCheckups || []).map((c: any) => `${c.date}:${c.result}`).join("|");
			if (checksStr) parts.push(`Checks:${checksStr}`);

			const cardPayload = parts.join(",");

			// Show the "Writing..." UI
			setIsWriting(true);
			setWriteOnlyMode(true);
			setRegisterOpen(true);
			// We can reuse the register modal to show the spinning "Writing" state
			// because it inherently renders UI instructions when isWriting=true

			socket.emit("nfc:write_request", { uid: conflictData.uid, cardData: cardPayload });
		} else {
			// Card resolution -> update DB
			mergedData = {
				internalId: conflictData.cardData.id,
				name: conflictData.cardData.n,
				age: conflictData.cardData.a,
				weight: conflictData.cardData.w,
				breed: conflictData.cardData.b,
				status: conflictData.cardData.s,
				medications: conflictData.cardData.medications,
				healthCheckups: conflictData.cardData.healthCheckups,
			};
		}

		socket.emit("cattle:resolve_conflict", { uid: conflictData.uid, resolution, mergedData });
		setConflictData(null);
	};

	return (
		<div className="flex h-screen bg-cream font-sans text-forest">
			<Sidebar
				activeTab={activeTab}
				setActiveTab={(tab) => {
					if (tab === "register") {
						setEditModalData(null);
						setWriteOnlyMode(false);
						setRegisterOpen(true);
					} else {
						setActiveTab(tab);
					}
				}}
			/>

			<main className="flex-1 flex flex-col overflow-hidden">
				{/* Header */}
				<header className="h-16 bg-white border-b border-beige flex items-center justify-between px-8">
					<h2 className="text-xl font-bold capitalize text-forest">{activeTab}</h2>
					<div
						className={`flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold ${isConnected ? "bg-sage/20 text-forest" : "bg-red-100 text-red-700"}`}>
						{isConnected ?
							<Wifi size={14} />
						:	<WifiOff size={14} />}
						{isConnected ? "Connected to Server" : "Disconnected"}
					</div>
				</header>

				{/* Content */}
				<div className="flex-1 overflow-y-auto p-8">
					{activeTab === "dashboard" && (
						<div className="max-w-4xl mx-auto">
							{/* Hero Scan Status */}
							<div className="bg-forest rounded-xl p-8 text-cream shadow-xl mb-10 flex items-center justify-between">
								<div>
									<h1 className="text-4xl font-bold mb-2">Ready to Scan</h1>
									<p className="opacity-90">Bring an NFC tag close to the reader to view details.</p>
									{scannedUid && (
										<div className="mt-4 bg-white/10 backdrop-blur-md inline-block px-4 py-2 rounded-lg font-mono text-sm text-beige">
											Last UID: {scannedUid}
										</div>
									)}
								</div>
								<div className="w-24 h-24 bg-sage/30 rounded-xl flex items-center justify-center animate-pulse text-sage">
									<ScanLine size={48} />
								</div>
							</div>

							{/* Current Scanned Cattle */}
							{currentCattle && (
								<div>
									<div className="flex items-center justify-between mb-4">
										<h3 className="text-xl font-bold flex items-center gap-2 text-forest">
											<ScanLine className="text-sage" />
											Recently Scanned
										</h3>
										<button
											onClick={() => setDetailOpen(true)}
											className="text-sm font-medium text-sage hover:text-forest transition-colors">
											View Full Details
										</button>
									</div>
									<CattleCard
										cattle={currentCattle}
										onClick={() => setDetailOpen(true)}
									/>
								</div>
							)}
						</div>
					)}

					{activeTab === "history" && (
						<div className="max-w-6xl mx-auto">
							<div className="flex items-center gap-2 mb-6 text-forest">
								<History className="text-sage" />
								<h3 className="text-xl font-bold">Recent Scans</h3>
							</div>
							<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
								{cattleList.length > 0 ?
									cattleList.map((c, i) => (
										<CattleCard
											key={i}
											cattle={c}
											onClick={(cat) => {
												setCurrentCattle(cat);
												setDetailOpen(true);
											}}
										/>
									))
								:	<p className="text-slate-400">No history yet.</p>}
							</div>
						</div>
					)}
				</div>
			</main>

			{/* Modals */}
			<AnimatePresence>
				{detailOpen && (
					<CattleDetail
						cattle={
							{
								...currentCattle,
								onEdit: () => {
									setEditModalData(currentCattle);
									setRegisterOpen(true);
								},
								onDelete: () => {
									setConfirmModalData({
										title: "Delete Cattle Record",
										message: "Are you sure you want to delete this cattle record? This action cannot be undone.",
										confirmText: "Delete",
										onConfirm: () => {
											socket.emit("cattle:delete", currentCattle?.uid);
											setConfirmModalData(null);
										},
										onCancel: () => setConfirmModalData(null),
										type: "danger",
									});
								},
							} as any
						}
						onClose={() => setDetailOpen(false)}
					/>
				)}
			</AnimatePresence>

			{registerOpen && (
				<RegisterModal
					onClose={() => {
						setRegisterOpen(false);
						setEditModalData(null);
						setWriteOnlyMode(false);
					}}
					onRegister={handleRegister}
					isWriting={isWriting}
					activeUid={editModalData?.uid || scannedUid}
					initialData={editModalData || undefined}
					writeOnlyMode={writeOnlyMode}
				/>
			)}

			{conflictData && (
				<ConflictModal
					mongoData={conflictData.mongoData}
					cardData={conflictData.cardData}
					onResolve={handleConflictResolution}
					onClose={() => setConflictData(null)}
				/>
			)}

			<ConfirmModal
				isOpen={!!confirmModalData}
				title={confirmModalData?.title || ""}
				message={confirmModalData?.message || ""}
				confirmText={confirmModalData?.confirmText}
				onConfirm={confirmModalData?.onConfirm || (() => {})}
				onCancel={confirmModalData?.onCancel || (() => {})}
				type={confirmModalData?.type}
			/>

			<ToastContainer
				toast={toast}
				onClose={() => setToast(null)}
			/>
		</div>
	);
}
export default App;
