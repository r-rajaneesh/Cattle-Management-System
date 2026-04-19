import socket from "../socket";
import {
	X,
	Save,
	AlertTriangle,
	ArrowRight,
	Server,
	HardDrive,
	Share,
	Scan,
	AlertCircle,
	CheckCircle,
	Wifi,
	WifiOff,
} from "lucide-react";
import { useState, useEffect } from "react";
import axios from "axios";
import { API_URL } from "../config";

interface ConflictResolutionModalProps {
	isOpen: boolean;
	onClose: () => void;
	uid: string;
	cardData: any;
	dbData: any;
	onResolve: () => void;
}

const ConflictResolutionModal: React.FC<ConflictResolutionModalProps> = ({
	isOpen,
	onClose,
	uid,
	cardData,
	dbData,
	onResolve,
}) => {
	const [resolutionStep, setResolutionStep] = useState<"compare" | "syncing_db" | "writing_card" | "completed">(
		"compare",
	);
	const [writeError, setWriteError] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [isHardwareOnline, setIsHardwareOnline] = useState(false);

	// --- SOCKET LISTENERS ---
	useEffect(() => {
		if (!isOpen) return;

		const handleWriteResult = (result: { success: boolean; error?: string }) => {
			console.log("[CONFLICT] Write Result:", result);
			if (resolutionStep === "writing_card") {
				if (result.success) {
					setResolutionStep("completed");
				} else {
					setWriteError(
						result.error === "UID_MISMATCH" ?
							"UID Mismatch: Please scan the correct NFC tag."
						:	result.error || "Physical write failed. Handshake unsuccessful.",
					);
				}
			}
		};

		const handleStatus = (status: { connected: boolean }) => {
			setIsHardwareOnline(status.connected);
		};

		socket.on("nfc:write:result", handleWriteResult);
		socket.on("hardware:status", handleStatus);
		
		// Initial status check
		socket.emit("hardware:status:request"); 

		return () => {
			socket.off("nfc:write:result", handleWriteResult);
			socket.off("hardware:status", handleStatus);
		};
	}, [isOpen, resolutionStep]);

	// Reset and cancel hardware when closing
	const handleClose = () => {
		socket.emit("nfc:write:cancel");
		onClose();
		setResolutionStep("compare");
		setWriteError(null);
	};

	if (!isOpen) return null;

	const compareData = [
		{ label: "Cattle Name", key: "name", cardVal: cardData.name, dbVal: dbData.name },
		{ label: "Internal ID", key: "internalId", cardVal: cardData.internalId, dbVal: dbData.internalId },
		{ label: "Breed", key: "breed", cardVal: cardData.breed, dbVal: dbData.breed },
		{ label: "Age", key: "age", cardVal: String(cardData.age || 0), dbVal: String(dbData.age || 0) },
		{ label: "Weight", key: "weight", cardVal: String(cardData.weight || 0), dbVal: String(dbData.weight || 0) },
		{ label: "Status", key: "status", cardVal: cardData.status, dbVal: dbData.status },
	];

	const handleKeepCard = async () => {
		setResolutionStep("syncing_db");
		setError(null);
		try {
			await axios.post(`${API_URL}/cattle/${dbData._id}/sync-from-card`, cardData);
			onResolve();
		} catch (err: any) {
			setError(err.response?.data?.error || "Failed to sync data.");
			setResolutionStep("compare");
		}
	};

	const handleKeepDB = () => {
		console.log("[CONFLICT] Overwriting card with DB data for UID:", uid);
		setWriteError(null);
		setResolutionStep("writing_card");

		// Arm the hardware for writing
		socket.emit("nfc:write:start", {
			targetUid: uid,
			data: dbData,
		});
	};

	const handleCancelWrite = () => {
		socket.emit("nfc:write:cancel");
		setResolutionStep("compare");
		setWriteError(null);
	};

	return (
		<div className="fixed inset-0 z-[100] flex items-center justify-center p-0 sm:p-4 overflow-hidden">
			<div
				className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
				onClick={handleClose}></div>
			<div className="relative bg-white shadow-2xl w-full h-full sm:h-auto sm:max-w-4xl sm:max-h-[90vh] overflow-y-auto sm:overflow-hidden animate-in fade-in zoom-in duration-300 flex flex-col">
				{/* Header */}
				<div className="bg-amber-500 p-4 sm:p-6 flex items-start justify-between text-white sticky top-0 z-10">
					<div className="flex gap-3 sm:gap-4">
						<div className="w-10 h-10 sm:w-12 sm:h-12 bg-white/20 rounded-full flex items-center justify-center flex-shrink-0">
							<AlertTriangle
								size={20}
								className="text-white sm:w-6 sm:h-6"
							/>
						</div>
						<div>
							<h2 className="text-lg sm:text-2xl font-black uppercase tracking-tighter leading-tight">Sync Conflict</h2>
							<p className="font-bold text-[10px] sm:text-sm opacity-90 mt-1 uppercase tracking-wider">
								Card data mismatches database version.
							</p>
						</div>
					</div>
					<button
						onClick={handleClose}
						className="text-white hover:bg-white/20 p-2 rounded transition-colors">
						<X size={20} />
					</button>
				</div>

				{/* Error Flag */}
				{error && (
					<div className="bg-red-500 text-white font-black text-[10px] uppercase p-3 mx-4 sm:mx-8 mt-4">Error: {error}</div>
				)}

				{/* Comparison Content */}
				<div className="flex-1 p-4 sm:p-8 overflow-y-auto">
					<div className="flex flex-col lg:flex-row gap-4 sm:gap-8">
						{/* Card Data Column */}
						<div className="flex-1 border-4 border-slate-200 bg-white">
							<div className="bg-slate-800 p-3 flex items-center justify-between text-white">
								<div className="flex items-center gap-2">
									<HardDrive size={18} className="text-blue-400" />
									<h3 className="font-black uppercase text-xs">Wand Card</h3>
								</div>
								<span className="text-[9px] font-black bg-blue-500 px-1.5 py-0.5 rounded">ORIGIN</span>
							</div>
							<div className="p-3 sm:p-4 space-y-2 sm:space-y-3">
								{compareData.map((item, idx) => (
									<div
										key={idx}
										className={`p-2 sm:p-3 border-l-4 ${item.cardVal !== item.dbVal ? "border-amber-500 bg-amber-50" : "border-slate-200 bg-slate-50"}`}>
										<span className="text-[9px] font-black uppercase text-slate-400 tracking-wider block">
											{item.label}
										</span>
										<span className="font-black text-xs sm:text-sm text-slate-800 truncate block">{item.cardVal || "N/A"}</span>
									</div>
								))}

								<button
									onClick={handleKeepCard}
									disabled={resolutionStep !== "compare"}
									className="w-full mt-2 bg-slate-900 border-b-4 border-slate-700 active:border-b-0 active:translate-y-1 text-white p-3 font-black uppercase text-[10px] flex items-center justify-center gap-2 hover:bg-black transition-all">
									<Share size={14} /> Update DB from wand
								</button>
							</div>
						</div>

						{/* Visual Arrow for mobile - Hidden on desktop */}
						<div className="lg:hidden flex justify-center py-2">
							<ArrowRight className="text-slate-300 rotate-90" size={32} />
						</div>

						{/* Desktop Arrow */}
						<div className="hidden lg:flex flex-col justify-center items-center gap-2 opacity-50">
							<div className="w-[2px] h-20 bg-slate-200"></div>
							<ArrowRight
								size={24}
								className="text-slate-400"
							/>
							<div className="w-[2px] h-20 bg-slate-200"></div>
						</div>

						{/* Database Data Column */}
						<div className="flex-1 border-4 border-slate-200 bg-white">
							<div className="bg-slate-800 p-3 flex items-center justify-between text-white">
								<div className="flex items-center gap-2">
									<Server size={18} className="text-emerald-400" />
									<h3 className="font-black uppercase text-xs">Cloud DB</h3>
								</div>
								<span className="text-[9px] font-black bg-emerald-500 px-1.5 py-0.5 rounded">STABLE</span>
							</div>
							<div className="p-3 sm:p-4 space-y-2 sm:space-y-3">
								{compareData.map((item, idx) => (
									<div
										key={idx}
										className={`p-2 sm:p-3 border-l-4 ${item.cardVal !== item.dbVal ? "border-amber-500 bg-amber-50" : "border-slate-200 bg-slate-50"}`}>
										<span className="text-[9px] font-black uppercase text-slate-400 tracking-wider block">
											{item.label}
										</span>
										<span className={`font-black text-xs sm:text-sm text-slate-800 truncate block ${item.cardVal !== item.dbVal ? 'text-amber-700' : ''}`}>
											{item.dbVal || "N/A"}
										</span>
									</div>
								))}

								<div className="space-y-2">
									<button
										onClick={handleKeepDB}
										disabled={resolutionStep !== "compare" || !isHardwareOnline}
										className={`w-full mt-2 p-3 font-black uppercase text-[10px] flex items-center justify-center gap-2 transition-all border-b-4 ${
											isHardwareOnline 
												? 'bg-emerald-600 border-emerald-800 text-white hover:bg-emerald-700 active:border-b-0 active:translate-y-1' 
												: 'bg-slate-200 border-slate-300 text-slate-400 cursor-not-allowed'
										}`}>
										<Save size={14} /> Overwrite Wand with DB
									</button>
									{!isHardwareOnline && (
										<p className="text-[9px] text-red-500 font-black uppercase text-center flex items-center justify-center gap-1">
											<WifiOff size={10} /> Hardware Offline - Cannot Write
										</p>
									)}
								</div>
							</div>
						</div>
					</div>
				</div>

				{/* Footer Info */}
				<div className="p-4 bg-slate-50 border-t-2 border-slate-200 flex justify-between items-center text-[10px] font-black uppercase tracking-widest text-slate-400">
					<span>UID: {uid}</span>
					<div className="flex items-center gap-2">
						Wand Status: 
						{isHardwareOnline ? (
							<span className="text-emerald-600 flex items-center gap-1">Online <Wifi size={12} /></span>
						) : (
							<span className="text-red-500 flex items-center gap-1">Offline <WifiOff size={12} /></span>
						)}
					</div>
				</div>

				{/* Overlays */}
				{resolutionStep === "syncing_db" && (
					<div className="absolute inset-0 bg-white/90 backdrop-blur-md z-[110] flex flex-col items-center justify-center animate-in fade-in">
						<div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-4"></div>
						<p className="font-black uppercase text-sm tracking-tighter">Syncing Cloud Database...</p>
					</div>
				)}

				{resolutionStep === "writing_card" && (
					<div className="absolute inset-0 bg-blue-600 z-[120] flex flex-col items-center justify-center p-6 text-center text-white animate-in slide-in-from-bottom duration-500">
						<div className="relative">
							<Scan size={80} className="mb-8 animate-pulse text-blue-200" />
							<div className="absolute top-0 right-0 animate-ping">
								<div className="w-4 h-4 bg-white rounded-full"></div>
							</div>
						</div>
						<h3 className="text-3xl font-black uppercase tracking-tighter italic">Arming Hardware</h3>
						<p className="text-sm font-bold opacity-80 mt-4 max-w-xs uppercase tracking-widest">
							Keep tag close to wand for physical write
						</p>

						{writeError && (
							<div className="mt-8 bg-red-500 p-4 border-4 border-white flex items-center gap-3 animate-in shake duration-300 shadow-2xl">
								<AlertCircle size={24} />
								<span className="font-black uppercase text-sm leading-tight">{writeError}</span>
							</div>
						)}

						<div className="mt-12 flex flex-col gap-3 w-full max-w-xs">
							<button
								onClick={() => socket.emit("nfc:write:start", { targetUid: uid, data: dbData })}
								className="bg-white text-blue-600 py-4 font-black uppercase text-xs hover:bg-blue-50 transition-all border-b-4 border-blue-800 active:border-b-0 active:translate-y-1">
								Retry Handshake
							</button>
							<button
								onClick={handleCancelWrite}
								className="bg-blue-700 text-white py-4 font-black uppercase text-xs hover:bg-blue-800 transition-all border-b-4 border-blue-900 active:border-b-0 active:translate-y-1">
								Cancel & Return
							</button>
						</div>
					</div>
				)}

				{resolutionStep === "completed" && (
					<div className="absolute inset-0 bg-emerald-600 z-[130] flex flex-col items-center justify-center p-6 text-center text-white animate-in zoom-in duration-500">
						<div className="w-32 h-32 bg-white/20 rounded-full flex items-center justify-center mb-8 border-8 border-white animate-in bounce-in">
							<CheckCircle size={64} className="text-white" />
						</div>
						<h3 className="text-5xl font-black uppercase tracking-tighter italic">Success</h3>
						<p className="text-lg font-bold mt-4 uppercase tracking-widest opacity-80">Synced Successfully</p>

						<button
							onClick={onResolve}
							className="mt-12 bg-white text-emerald-600 px-12 py-5 font-black uppercase text-sm hover:bg-emerald-50 transition-all transform active:scale-95 shadow-2xl border-b-8 border-emerald-800 active:border-b-0 active:translate-y-2">
							Finalize Records
						</button>
					</div>
				)}
			</div>
		</div>
	);
};

export default ConflictResolutionModal;
