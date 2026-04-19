import React, { useState, useEffect, useRef } from "react";
import {
	X,
	Save,
	Scan,
	Syringe,
	Clipboard,
	TrendingUp,
	Info,
	DollarSign,
	History,
	Shield,
	Trash2,
	AlertCircle,
	Wallet,
	Bell,
} from "lucide-react";
import socket from "../socket";
import axios from "axios";
import { API_URL } from "../config";

interface RegisterCattleModalProps {
	isOpen: boolean;
	onClose: () => void;
	onSuccess: () => void;
	isUpdate?: boolean; // Added for UI labeling
}

const RegisterCattleModal: React.FC<RegisterCattleModalProps> = ({ isOpen, onClose, onSuccess, isUpdate }) => {
	const [activeTab, setActiveTab] = useState<"general" | "health" | "financial" | "insurance" | "reminders">("general");
	const [registrationStep, setRegistrationStep] = useState<"form" | "saving" | "writing" | "completed">("form");
	const [writeError, setWriteError] = useState<string | null>(null);
	const [scanError, setScanError] = useState<string | null>(null);
	const lastSavePayload = useRef<any>(null);
	const formDataRef = useRef<any>({});

	const defaultForm = {
		uid: "",
		internalId: "",
		name: "",
		breed: "",
		age: 0,
		weight: 0,
		status: "Healthy",
		medications: [],
		healthCheckups: [],
		insurance: { provider: "", id: "", expiryDate: "", policyDetails: "" },
		milkProduction: [], // Now an array to match schema
		finance: [],
		reminders: [],
	};

	const [formData, setFormData] = useState<any>({ ...defaultForm });
	const [isScanning, setIsScanning] = useState(false);
	// Keep ref in sync with state for stale closure prevention
	useEffect(() => {
		formDataRef.current = formData;
	}, [formData]);

	// --- DRAFT SYSTEM (PER UID) ---
	const saveDraft = (uid: string, data: any) => {
		if (!uid) return;
		const drafts = JSON.parse(localStorage.getItem("cattle_registry_drafts") || "{}");
		drafts[uid] = data;
		localStorage.setItem("cattle_registry_drafts", JSON.stringify(drafts));
	};

	const loadDraft = (uid: string) => {
		const drafts = JSON.parse(localStorage.getItem("cattle_registry_drafts") || "{}");
		return drafts[uid];
	};

	// Auto-save current form as draft when data changes
	useEffect(() => {
		if (formData.uid && registrationStep === "form") {
			saveDraft(formData.uid, formData);
		}
	}, [formData, registrationStep]);

	// Normalization helper to bridge old object-based structure to new array-based structure
	const normalizeData = (data: any) => {
		const normalized = { ...data };
		if (data.milkProduction && !Array.isArray(data.milkProduction)) {
			// Convert old object { averageYield, fatPercentage, ... } to new format
			normalized.milkProduction = [
				{
					date: data.milkProduction.lastMilked || new Date().toISOString(),
					amount: data.milkProduction.averageYield || 0,
					fatContent: data.milkProduction.fatPercentage || 0,
					quality: "A",
				},
			];
		}
		if (!normalized.milkProduction) normalized.milkProduction = [];
		if (!normalized.finance || !Array.isArray(normalized.finance)) normalized.finance = [];
		if (!normalized.medications || !Array.isArray(normalized.medications)) normalized.medications = [];
		if (!normalized.healthCheckups || !Array.isArray(normalized.healthCheckups)) normalized.healthCheckups = [];
		if (!normalized.reminders || !Array.isArray(normalized.reminders)) normalized.reminders = [];

		return normalized;
	};

	// Update only the UID when a tag is scanned or entered
	// This prevents overwriting manually entered data or pre-filled calf details.
	const handleUidChange = (newUid: string) => {
		setFormData({ ...formData, uid: newUid });
	};

	// --- GLOBAL LISTENERS ---
	useEffect(() => {
		const handleOpenWithUid = (e: any) => {
			const detail = e.detail || {};
			if (detail.uid) {
				const draft = loadDraft(detail.uid);
				if (draft) {
					setFormData(normalizeData({ ...draft, ...detail.initialData }));
				} else {
					setFormData(normalizeData({ ...defaultForm, uid: detail.uid, ...detail.initialData }));
				}
			} else {
				setFormData(normalizeData({ ...defaultForm, ...detail.initialData }));
			}
			setActiveTab("general");
			setRegistrationStep("form");
			setWriteError(null);
			setScanError(null);
		};
		window.addEventListener("open-register-modal", handleOpenWithUid);
		return () => window.removeEventListener("open-register-modal", handleOpenWithUid);
	}, []);

	const stepRef = useRef(registrationStep);
	useEffect(() => {
		stepRef.current = registrationStep;
	}, [registrationStep]);

	// --- SOCKET.IO ---
	useEffect(() => {
		const handleNfcData = (data: any) => {
			const current = formDataRef.current;
			if (isScanning || (isOpen && !current.uid)) {
				// If the tag is already found in DB, and it's NOT the cow we are currently updating...
				if (data.found) {
					const isDifferentAnimal = !isUpdate || data.dbData?._id !== current._id;
					if (isDifferentAnimal) {
						setScanError(
							`TAG ALREADY IN USE - This tag is already registered to "${data.dbData?.name || "an existing animal"}". Please use a different tag.`,
						);
						setIsScanning(false);
						return;
					}
				}


        handleUidChange(data.uid);
				setScanError(null); // Clear previous error on successful scan
				setIsScanning(false);
			}
		};

		const handleWriteResult = (result: { success: boolean; error?: string }) => {
			console.log("Write Result Received:", result, "Current Step:", stepRef.current);
			if (stepRef.current === "writing") {
				if (result.success) {
					setRegistrationStep("completed");
					// Cleanup draft on success
					const drafts = JSON.parse(localStorage.getItem("cattle_registry_drafts") || "{}");
					delete drafts[formData.uid];
					localStorage.setItem("cattle_registry_drafts", JSON.stringify(drafts));
				} else {
					if (result.error === "UID_MISMATCH") {
						setWriteError("UID Mismatch: Please scan the correct NFC tag for this cattle.");
					} else if (result.error === "BLOCK_WRITE_FAIL") {
						setWriteError("PHYSICAL CONNECTION DROPPED. RETRYING...");
						// Auto-retry after a breather
						setTimeout(() => {
							if (stepRef.current === "writing" && lastSavePayload.current) {
								socket.emit("nfc:write:start", {
									targetUid: formData.uid,
									data: lastSavePayload.current,
								});
							}
						}, 1500);
					} else {
						setWriteError(result.error || "Physical write failed. Handshake unsuccessful.");
					}
				}
			}
		};

		socket.on("nfc:data", handleNfcData);
		socket.on("nfc:write:result", handleWriteResult);

		return () => {
			socket.off("nfc:data", handleNfcData);
			socket.off("nfc:write:result", handleWriteResult);
		};
	}, [isScanning, isOpen]);

	// Reset state and cancel hardware write when modal opens/closes
	useEffect(() => {
		if (isOpen) {
			setRegistrationStep("form");
			setWriteError(null);
			setScanError(null);
		} else {
			socket.emit("nfc:write:cancel");
		}
	}, [isOpen]);

	const handleCancelWrite = () => {
		socket.emit("nfc:write:cancel");
		setRegistrationStep("form");
		setWriteError(null);
	};

	if (!isOpen) return null;

	const handleSave = async () => {
		setRegistrationStep("saving");
		try {
			// Sanitize numbers before sending
			const submitData = {
				...formData,
				age: Number(formData.age) || 0,
				weight: Number(formData.weight) || 0,
				milkProduction: (Array.isArray(formData.milkProduction) ? formData.milkProduction : []).map((m: any) => ({
					...m,
					amount: Number(m.amount) || 0,
					fatContent: Number(m.fatContent) || 0,
				})),
				finance: (Array.isArray(formData.finance) ? formData.finance : []).map((f: any) => ({
					...f,
					amount: Number(f.amount) || 0,
				})),
			};
			const res = await axios.post(`${API_URL}/cattle`, submitData);
			// Wait for DB, then trigger Write
			setRegistrationStep("writing");
			setWriteError(null);

			// Tell backend to start NFC Write session
			const nfcPayload = {
				targetUid: formData.uid,
				data: res.data,
			};
			lastSavePayload.current = res.data;
			socket.emit("nfc:write:start", nfcPayload);
		} catch (err) {
			console.error("Save failed:", err);
			setRegistrationStep("form");
			setScanError("DATABASE ERROR: REGISTRATION FAILED.");
		}
	};

	const addMedication = () => {
		setFormData({
			...formData,
			medications: [...(formData.medications || []), { date: new Date().toISOString(), name: "", result: "" }],
		});
	};

	const removeMedication = (index: number) => {
		const newMeds = [...formData.medications];
		newMeds.splice(index, 1);
		setFormData({ ...formData, medications: newMeds });
	};

	const addCheckup = () => {
		setFormData({
			...formData,
			healthCheckups: [...(formData.healthCheckups || []), { date: new Date().toISOString(), vet: "", result: "" }],
		});
	};

	const removeCheckup = (index: number) => {
		const newChecks = [...formData.healthCheckups];
		newChecks.splice(index, 1);
		setFormData({ ...formData, healthCheckups: newChecks });
	};

	const addFinance = () => {
		setFormData({
			...formData,
			finance: [...(formData.finance || []), { amount: 0, type: "expense", description: "" }],
		});
	};

	const removeFinance = (index: number) => {
		const newFin = [...formData.finance];
		newFin.splice(index, 1);
		setFormData({ ...formData, finance: newFin });
	};

	// --- REMINDER HELPERS ---
	const addReminder = () => {
		setFormData({
			...formData,
			reminders: [
				...(formData.reminders || []),
				{ date: new Date().toISOString().split('T')[0], title: "", completed: false },
			],
		});
	};

	const removeReminder = (index: number) => {
		const arr = [...(formData.reminders || [])];
		arr.splice(index, 1);
		setFormData({ ...formData, reminders: arr });
	};

	const updateReminder = (index: number, field: string, value: any) => {
		const arr = [...(formData.reminders || [])] as any[];
		arr[index] = { ...arr[index], [field]: value };
		setFormData({ ...formData, reminders: arr });
	};

	return (
		<div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm transition-all animate-in fade-in">
			<div className="bg-white w-full max-w-2xl border-b-8 border-blue-600 shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
				{/* Modal Header */}
				<div className="p-6 border-b-2 border-slate-100 flex justify-between items-center bg-slate-50">
					<div>
						<h2 className="text-2xl font-black uppercase text-slate-800 tracking-tighter">
							{isUpdate ? "Update Cattle Record" : "Register New Cattle"}
						</h2>
						<p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">
							{isScanning ? "Waiting for ESP32 Scan..." : "All changes are autosaved as drafts"}
						</p>
					</div>
					<button
						onClick={() => {
							setIsScanning(false);
							onClose();
						}}
						className="p-2 hover:bg-slate-200 rounded-full transition-colors">
						<X size={24} />
					</button>
				</div>

				{/* Tab Switcher */}
				<div className="grid grid-cols-5 border-b-2 border-slate-100 uppercase font-black text-[10px] tracking-widest">
					<button
						onClick={() => setActiveTab("general")}
						className={`p-4 flex items-center justify-center gap-2 border-b-4 transition-all ${activeTab === "general" ? "border-blue-600 text-blue-600 bg-blue-50/30" : "border-transparent text-slate-400 hover:bg-slate-50"}`}>
						<Info size={14} /> General Info
					</button>
					<button
						onClick={() => setActiveTab("health")}
						className={`p-4 flex items-center justify-center gap-2 border-b-4 transition-all ${activeTab === "health" ? "border-emerald-600 text-emerald-600 bg-emerald-50/30" : "border-transparent text-slate-400 hover:bg-slate-50"}`}>
						<Syringe size={14} /> Health
					</button>
					<button
						onClick={() => setActiveTab("insurance")}
						className={`p-4 flex items-center justify-center gap-2 border-b-4 transition-all ${activeTab === "insurance" ? "border-orange-600 text-orange-600 bg-orange-50/30" : "border-transparent text-slate-400 hover:bg-slate-50"}`}>
						<Shield size={14} /> Insurance
					</button>
					<button
						onClick={() => setActiveTab("financial")}
						className={`p-4 flex items-center justify-center gap-2 border-b-4 transition-all ${activeTab === "financial" ? "border-indigo-600 text-indigo-600 bg-indigo-50/30" : "border-transparent text-slate-400 hover:bg-slate-50"}`}>
						<DollarSign size={14} /> Financials
					</button>
					<button
						onClick={() => setActiveTab("reminders")}
						className={`p-4 flex items-center justify-center gap-2 border-b-4 transition-all relative ${activeTab === "reminders" ? "border-amber-500 text-amber-600 bg-amber-50/30" : "border-transparent text-slate-400 hover:bg-slate-50"}`}>
						<Bell size={14} /> Reminders
						{formData.reminders?.filter((r: any) => !r.completed).length > 0 && (
							<span className="absolute top-2 right-2 w-2 h-2 bg-amber-500 rounded-full" />
						)}
					</button>
				</div>

				{/* Modal Body */}
				<div className="p-8 overflow-y-auto custom-scrollbar h-[550px] min-h-[550px] relative">
					{registrationStep === "saving" && (
						<div className="absolute inset-0 z-10 bg-white/80 backdrop-blur-sm flex flex-col items-center justify-center p-12 text-center animate-in fade-in">
							<div className="w-16 h-16 border-t-4 border-blue-600 border-solid rounded-full animate-spin mb-6"></div>
							<h3 className="text-xl font-black uppercase tracking-tighter text-slate-800">Saving to Cloud</h3>
							<p className="text-sm font-bold text-slate-400 mt-2">Syncing database records...</p>
						</div>
					)}

					{registrationStep === "writing" && (
						<div className="absolute inset-0 z-20 bg-blue-600 flex flex-col items-center justify-center p-12 text-center text-white animate-in slide-in-from-bottom">
							<Scan
								size={80}
								className="mb-8 animate-pulse text-blue-200"
							/>
							<h3 className="text-3xl font-black uppercase tracking-tighter">Bring Wand to Tag</h3>
							<p className="text-slate-200 font-bold uppercase tracking-widest text-[10px] sm:text-xs">
								{writeError?.includes("RETRYING") ?
									writeError
								:	"Hold the tag near the Wand sensor to burn physical data."}
							</p>
							<span className="block font-mono bg-white/20 p-2 mt-2 rounded">{formData.uid}</span>

							{writeError && (
								<div className="mt-8 bg-red-500 p-4 border-2 border-white flex items-center gap-3 animate-bounce">
									<AlertCircle size={20} />
									<span className="font-black uppercase text-xs">ERROR: {writeError}</span>
								</div>
							)}

							<div className="mt-12 flex gap-4">
								<button
									onClick={() => socket.emit("nfc:write:start", { targetUid: formData.uid, data: formData })}
									className="bg-white text-blue-600 px-8 py-3 font-black uppercase text-xs hover:bg-blue-50 transition-colors shadow-lg">
									Retry Physical Write
								</button>
								<button
									onClick={handleCancelWrite}
									className="bg-transparent border-2 border-white text-white px-8 py-3 font-black uppercase text-xs hover:bg-white/10 transition-colors shadow-lg">
									Cancel & Back to Form
								</button>
							</div>
						</div>
					)}

					{registrationStep === "completed" && (
						<div className="absolute inset-0 z-30 bg-emerald-600 flex flex-col items-center justify-center p-12 text-center text-white animate-in zoom-in">
							<div className="w-24 h-24 bg-white/20 rounded-full flex items-center justify-center mb-8">
								<Save
									size={48}
									className="text-white"
								/>
							</div>
							<h3 className="text-4xl font-black uppercase tracking-tighter">Registration Success</h3>
							<p className="text-lg font-bold mt-4">Database and Physical Tag are now in sync.</p>

							<button
								onClick={() => {
									onSuccess();
									onClose();
									setRegistrationStep("form");
								}}
								className="mt-12 bg-white text-emerald-600 px-12 py-4 font-black uppercase text-sm hover:bg-emerald-50 transition-all transform active:scale-95 shadow-xl">
								Close & Finish
							</button>
						</div>
					)}

					{/* General Tab */}
					<div
						className={`space-y-6 transition-all duration-300 ${activeTab === "general" ? "opacity-100" : "hidden opacity-0"}`}>
						{scanError && (
							<div className="bg-red-500 text-white p-3 font-black uppercase text-[10px] tracking-widest animate-in slide-in-from-top-2">
								{scanError}
							</div>
						)}
						<div className="grid grid-cols-12 gap-4 items-end">
							<div className="col-span-8 space-y-2">
								<label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
									Tag UID (Hardware Serial)
								</label>
								<input
									type="text"
									value={formData.uid}
									onChange={(e) => handleUidChange(e.target.value)}
									className="w-full bg-slate-100 border-b-4 border-slate-300 p-3 font-mono font-bold focus:border-blue-600 outline-none"
									placeholder="SCAN OR ENTER MANUALLY..."
								/>
							</div>
							<button
								onClick={() => setIsScanning(true)}
								className={`col-span-4 h-[52px] flex items-center justify-center gap-2 font-black uppercase text-xs transition-all ${
									isScanning ? "bg-yellow-400 text-slate-900" : "bg-slate-800 text-white"
								}`}>
								<Scan
									size={18}
									className={isScanning ? "animate-pulse" : ""}
								/>
								{isScanning ? "Scanning..." : "Scan Tag"}
							</button>
						</div>

						<div className="grid grid-cols-2 gap-6">
							<div className="space-y-2">
								<label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
									Internal ID (Ear Tag)
								</label>
								<input
									type="text"
									value={formData.internalId}
									onChange={(e) => setFormData({ ...formData, internalId: e.target.value })}
									className="w-full bg-slate-100 border-b-4 border-slate-300 p-3 font-bold focus:border-blue-600 outline-none uppercase"
									placeholder="C-2024-XXX"
								/>
							</div>
							<div className="space-y-2">
								<label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Cattle Name</label>
								<input
									type="text"
									value={formData.name}
									onChange={(e) => setFormData({ ...formData, name: e.target.value })}
									className="w-full bg-slate-100 border-b-4 border-slate-300 p-3 font-bold focus:border-blue-600 outline-none uppercase"
									placeholder="NAME..."
								/>
							</div>
						</div>

						<div className="grid grid-cols-3 gap-6">
							<div className="space-y-2">
								<label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Breed</label>
								<input
									type="text"
									value={formData.breed}
									onChange={(e) => setFormData({ ...formData, breed: e.target.value })}
									className="w-full bg-slate-100 border-b-4 border-slate-300 p-3 font-bold focus:border-blue-600 outline-none uppercase"
								/>
							</div>
							<div className="space-y-2">
								<label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Weight (KG)</label>
								<input
									type="number"
									value={formData.weight}
									onKeyDown={(e) => ["e", "E", "+", "-"].includes(e.key) && e.preventDefault()}
									onChange={(e) => setFormData({ ...formData, weight: e.target.value })}
									className="w-full bg-slate-100 border-b-4 border-slate-300 p-3 font-bold focus:border-blue-600 outline-none"
								/>
							</div>
							<div className="space-y-2">
								<label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Age (Mo)</label>
								<input
									type="number"
									value={formData.age}
									onKeyDown={(e) => ["e", "E", "+", "-", "."].includes(e.key) && e.preventDefault()}
									onChange={(e) => setFormData({ ...formData, age: e.target.value })}
									className="w-full bg-slate-100 border-b-4 border-slate-300 p-3 font-bold focus:border-blue-600 outline-none"
								/>
							</div>
						</div>

						<div className="space-y-2">
							<label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Current Status</label>
							<div className="flex gap-2">
								{["Healthy", "Sick", "Pregnant", "Deceased"].map((s) => (
									<button
										key={s}
										onClick={() => setFormData({ ...formData, status: s })}
										className={`flex-1 p-3 font-black text-[10px] uppercase border-2 transition-all ${
											formData.status === s ?
												"bg-slate-800 text-white border-slate-800 shadow-lg"
											:	"bg-white text-slate-400 border-slate-200"
										}`}>
										{s}
									</button>
								))}
							</div>
						</div>
					</div>

					{/* Health Tab */}
					<div
						className={`space-y-8 transition-all duration-300 ${activeTab === "health" ? "opacity-100" : "hidden opacity-0"}`}>
						<div className="space-y-4">
							<div className="flex justify-between items-center">
								<h3 className="text-xs font-black uppercase text-slate-400 flex items-center gap-2">
									<History size={14} /> Medication History
								</h3>
								<button
									onClick={addMedication}
									className="text-[10px] font-black bg-blue-600 text-white px-3 py-1.5 uppercase rounded-none hover:bg-blue-700 transition-colors">
									+ Add Medication
								</button>
							</div>
							{formData.medications?.map((m: any, i: number) => (
								<div
									key={i}
									className="grid grid-cols-12 gap-3 bg-slate-50 p-3 border-l-4 border-blue-500 relative group">
									<input
										type="date"
										className="col-span-3 bg-white p-2 text-[10px] font-bold"
										value={m.date?.split("T")[0]}
										onChange={(e) => {
											const newMed = [...formData.medications];
											newMed[i].date = new Date(e.target.value).toISOString();
											setFormData({ ...formData, medications: newMed });
										}}
									/>
									<input
										type="text"
										placeholder="Med Name"
										className="col-span-4 bg-white p-2 text-[10px] font-bold uppercase"
										value={m.name}
										onChange={(e) => {
											const newMed = [...formData.medications];
											newMed[i].name = e.target.value;
											setFormData({ ...formData, medications: newMed });
										}}
									/>
									<input
										type="text"
										placeholder="Result"
										className="col-span-4 bg-white p-2 text-[10px] font-bold uppercase"
										value={m.result}
										onChange={(e) => {
											const newMed = [...formData.medications];
											newMed[i].result = e.target.value;
											setFormData({ ...formData, medications: newMed });
										}}
									/>
									<button
										onClick={() => removeMedication(i)}
										className="col-span-1 flex items-center justify-center text-red-400 hover:text-red-600 transition-colors">
										<Trash2 size={16} />
									</button>
								</div>
							))}
						</div>

						<div className="space-y-4">
							<div className="flex justify-between items-center">
								<h3 className="text-xs font-black uppercase text-slate-400 flex items-center gap-2">
									<Clipboard size={14} /> Health Checkups
								</h3>
								<button
									onClick={addCheckup}
									className="text-[10px] font-black bg-emerald-600 text-white px-3 py-1.5 uppercase rounded-none hover:bg-emerald-700 transition-colors">
									+ Add Checkup
								</button>
							</div>
							{formData.healthCheckups?.map((c: any, i: number) => (
								<div
									key={i}
									className="grid grid-cols-12 gap-3 bg-slate-50 p-3 border-l-4 border-emerald-500">
									<input
										type="date"
										className="col-span-3 bg-white p-2 text-[10px] font-bold"
										value={c.date?.split("T")[0]}
										onChange={(e) => {
											const newChecks = [...formData.healthCheckups];
											newChecks[i].date = new Date(e.target.value).toISOString();
											setFormData({ ...formData, healthCheckups: newChecks });
										}}
									/>
									<input
										type="text"
										placeholder="Vet Name"
										className="col-span-4 bg-white p-2 text-[10px] font-bold uppercase"
										value={c.vet}
										onChange={(e) => {
											const newChecks = [...formData.healthCheckups];
											newChecks[i].vet = e.target.value;
											setFormData({ ...formData, healthCheckups: newChecks });
										}}
									/>
									<input
										type="text"
										placeholder="Summary"
										className="col-span-4 bg-white p-2 text-[10px] font-bold uppercase"
										value={c.result}
										onChange={(e) => {
											const newChecks = [...formData.healthCheckups];
											newChecks[i].result = e.target.value;
											setFormData({ ...formData, healthCheckups: newChecks });
										}}
									/>
									<button
										onClick={() => removeCheckup(i)}
										className="col-span-1 flex items-center justify-center text-red-400 hover:text-red-600">
										<Trash2 size={16} />
									</button>
								</div>
							))}
						</div>
					</div>

					{/* Insurance Tab */}
					<div
						className={`space-y-6 transition-all duration-300 ${activeTab === "insurance" ? "opacity-100" : "hidden opacity-0"}`}>
						<div className="bg-orange-50 p-6 border-l-8 border-orange-500 space-y-4">
							<h3 className="font-black uppercase text-slate-800 flex items-center gap-2">
								<Shield
									className="text-orange-600"
									size={18}
								/>{" "}
								Insurance Coverage
							</h3>
							<div className="grid grid-cols-2 gap-4">
								<div className="space-y-1">
									<label className="text-[10px] font-black text-slate-400 uppercase">Provider Name</label>
									<input
										type="text"
										value={formData.insurance?.provider}
										onChange={(e) =>
											setFormData({ ...formData, insurance: { ...formData.insurance, provider: e.target.value } })
										}
										className="w-full bg-white border-2 border-slate-200 p-3 font-bold uppercase"
										placeholder="e.g. AGRI-GUARD"
									/>
								</div>
								<div className="space-y-1">
									<label className="text-[10px] font-black text-slate-400 uppercase">Policy / Tag ID</label>
									<input
										type="text"
										value={formData.insurance?.id}
										onChange={(e) =>
											setFormData({ ...formData, insurance: { ...formData.insurance, id: e.target.value } })
										}
										className="w-full bg-white border-2 border-slate-200 p-3 font-bold uppercase"
										placeholder="POL-XXXX"
									/>
								</div>
							</div>
							<div className="space-y-1">
								<label className="text-[10px] font-black text-slate-400 uppercase">Expiry Date</label>
								<input
									type="date"
									value={formData.insurance?.expiryDate}
									onChange={(e) =>
										setFormData({ ...formData, insurance: { ...formData.insurance, expiryDate: e.target.value } })
									}
									className="w-full bg-white border-2 border-slate-200 p-3 font-bold"
								/>
							</div>
							<div className="space-y-1">
								<label className="text-[10px] font-black text-slate-400 uppercase">Policy Details / Notes</label>
								<textarea
									value={formData.insurance?.policyDetails}
									onChange={(e) =>
										setFormData({ ...formData, insurance: { ...formData.insurance, policyDetails: e.target.value } })
									}
									className="w-full bg-white border-2 border-slate-200 p-3 font-bold uppercase h-24"
									placeholder="TERMS AND CONDITIONS..."
								/>
							</div>
						</div>
					</div>

					{/* Financials Tab */}
					<div
						className={`space-y-8 transition-all duration-300 ${activeTab === "financial" ? "opacity-100" : "hidden opacity-0"}`}>
						<div className="bg-white p-6 border-2 border-slate-100 shadow-sm border-t-8 border-indigo-500">
							<h3 className="text-indigo-600 font-black text-[10px] uppercase tracking-[0.2em] mb-4">
								Production Stats
							</h3>
							<div className="grid grid-cols-2 gap-8">
								<div className="space-y-2">
									<label className="text-[10px] font-black text-slate-500 uppercase">Latest Milk Yield (L)</label>
									<div className="relative">
										<TrendingUp
											size={20}
											className="absolute right-4 top-1/2 -translate-y-1/2 text-indigo-500"
										/>
										<input
											type="number"
											value={formData.milkProduction[0]?.amount || 0}
											onChange={(e) => {
												const newProd = [...formData.milkProduction];
												if (newProd.length === 0) {
													newProd.push({
														date: new Date().toISOString(),
														amount: Number(e.target.value),
														quality: "A",
													});
												} else {
													newProd[0].amount = Number(e.target.value);
												}
												setFormData({ ...formData, milkProduction: newProd });
											}}
											className="w-full bg-slate-50 text-slate-900 p-4 font-black text-2xl outline-none border-2 border-transparent focus:border-indigo-500 transition-all"
										/>
									</div>
								</div>
								<div className="space-y-2">
									<label className="text-[10px] font-black text-slate-500 uppercase">Fat Content %</label>
									<div className="relative">
										<input
											type="number"
											step="0.1"
											value={formData.milkProduction[0]?.fatContent || 0}
											onChange={(e) => {
												const newProd = [...formData.milkProduction];
												if (newProd.length === 0) {
													newProd.push({
														date: new Date().toISOString(),
														fatContent: Number(e.target.value),
														quality: "A",
													});
												} else {
													newProd[0].fatContent = Number(e.target.value);
												}
												setFormData({ ...formData, milkProduction: newProd });
											}}
											className="w-full bg-slate-50 text-slate-900 p-4 font-black text-2xl outline-none border-2 border-transparent focus:border-indigo-500 transition-all text-center"
										/>
									</div>
								</div>
							</div>
						</div>
						<div className="space-y-4">
							<div className="flex justify-between items-center">
								<h3 className="text-xs font-black uppercase text-slate-400 flex items-center gap-2">
									<Wallet size={14} /> Local Ledger
								</h3>
								<button
									onClick={addFinance}
									className="text-[10px] font-black bg-indigo-600 text-white px-3 py-1 uppercase rounded-none">
									Add Transaction
								</button>
							</div>
							{formData.finance?.map((f: any, i: number) => (
								<div
									key={i}
									className="bg-white p-4 border-2 border-slate-100 relative group">
									<div className="grid grid-cols-12 gap-4">
										<div className="col-span-4 space-y-1">
											<label className="text-[8px] font-black text-slate-400 uppercase">Amount</label>
											<div className="relative">
												<span className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400 font-bold">₹</span>
												<input
													type="number"
													value={f.amount}
													onKeyDown={(e) => ["e", "E", "+", "-"].includes(e.key) && e.preventDefault()}
													onChange={(e) => {
														const newFin = [...formData.finance];
														newFin[i].amount = Number(e.target.value);
														setFormData({ ...formData, finance: newFin });
													}}
													className="w-full bg-slate-50 p-2 pl-5 text-xs font-black outline-none border-b border-transparent focus:border-indigo-500"
												/>
											</div>
										</div>
										<div className="col-span-3 space-y-1">
											<label className="text-[8px] font-black text-slate-400 uppercase">Type</label>
											<select
												value={f.type}
												onChange={(e) => {
													const newFin = [...formData.finance];
													newFin[i].type = e.target.value;
													setFormData({ ...formData, finance: newFin });
												}}
												className="w-full bg-slate-50 p-2 text-xs font-bold uppercase outline-none">
												<option value="income">Income</option>
												<option value="expense">Expense</option>
											</select>
										</div>
										<div className="col-span-4 space-y-1">
											<label className="text-[8px] font-black text-slate-400 uppercase">Description</label>
											<input
												type="text"
												value={f.description}
												onChange={(e) => {
													const newFin = [...formData.finance];
													newFin[i].description = e.target.value;
													setFormData({ ...formData, finance: newFin });
												}}
												className="w-full bg-slate-50 p-2 text-xs font-bold uppercase outline-none"
												placeholder="NOTE..."
											/>
										</div>
										<button
											onClick={() => removeFinance(i)}
											className="col-span-1 flex items-center justify-center text-red-400 hover:text-red-600">
											<Trash2 size={16} />
										</button>
									</div>
								</div>
							))}
						</div>
					</div>
					{/* Reminders Tab */}
					<div
						className={`space-y-4 transition-all duration-300 ${activeTab === "reminders" ? "opacity-100" : "hidden opacity-0"}`}>
						<div className="flex justify-between items-center">
							<h3 className="text-xs font-black uppercase text-slate-400 flex items-center gap-2">
								<Bell size={14} /> Scheduled Reminders
							</h3>
							<button
								onClick={addReminder}
								className="text-[10px] font-black bg-amber-500 text-white px-3 py-1.5 uppercase rounded-none hover:bg-amber-600 transition-colors">
								+ Add Reminder
							</button>
						</div>

						{(formData.reminders || []).length === 0 && (
							<div className="text-center py-12 border-2 border-dashed border-amber-200 bg-amber-50/30">
								<Bell
									size={24}
									className="mx-auto text-amber-300 mb-3"
								/>
								<p className="text-[10px] font-black uppercase text-amber-400 tracking-widest">
									No reminders set. Click above to add one.
								</p>
							</div>
						)}

						{(formData.reminders || []).map((r: any, i: number) => {
							const isOverdue = !r.completed && r.date && new Date(r.date) < new Date();
							return (
								<div
									key={i}
									className={`grid grid-cols-12 gap-3 p-3 border-l-4 ${
										r.completed ? "border-slate-300 bg-slate-50 opacity-60"
										: isOverdue ? "border-red-500 bg-red-50/30"
										: "border-amber-400 bg-amber-50/20"
									}`}>
									<div className="col-span-1 flex items-center justify-center">
										<input
											type="checkbox"
											checked={r.completed}
											onChange={(e) => updateReminder(i, "completed", e.target.checked)}
											className="w-4 h-4 accent-emerald-500 cursor-pointer"
										/>
									</div>
									<input
										type="text"
										placeholder="Reminder title..."
										value={r.title}
										onChange={(e) => updateReminder(i, "title", e.target.value)}
										className={`col-span-6 bg-white p-2 text-[10px] font-bold uppercase border-b-2 border-slate-200 focus:border-amber-400 outline-none ${r.completed ? "line-through text-slate-400" : ""}`}
									/>
									<input
										type="date"
										value={r.date ? r.date.split("T")[0] : ""}
										onChange={(e) => updateReminder(i, "date", e.target.value)}
										className={`col-span-4 bg-white p-2 text-[10px] font-bold border-b-2 border-slate-200 focus:border-amber-400 outline-none ${isOverdue ? "text-red-600" : ""}`}
									/>
									<button
										onClick={() => removeReminder(i)}
										className="col-span-1 flex items-center justify-center text-red-400 hover:text-red-600 transition-colors">
										<Trash2 size={16} />
									</button>
								</div>
							);
						})}
					</div>
				</div>
				{/* Modal Footer */}
				<div
					className={`p-6 bg-slate-50 border-t-2 border-slate-100 flex gap-4 ${registrationStep !== "form" ? "hidden" : ""}`}>
					<button
						onClick={onClose}
						className="flex-1 bg-white border-2 border-slate-800 font-black uppercase text-[10px] p-4 hover:bg-slate-100 transition-all">
						Cancel & Keep Draft
					</button>
					<button
						onClick={handleSave}
						disabled={!formData.uid}
						className="flex-[2] bg-blue-600 text-white font-black uppercase text-sm p-4 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-3 shadow-lg shadow-blue-500/30 transition-all transform active:scale-95">
						<Save size={20} />
						{isUpdate ? "Update Database & Card" : "Finish Registration"}
					</button>
				</div>
			</div>
		</div>
	);
};

export default RegisterCattleModal;
