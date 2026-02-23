import { motion } from "framer-motion";
import { Loader2, Nfc, Plus, Save, Trash2, X } from "lucide-react";
import { useState } from "react";
import { Cattle } from "../types";

interface RegisterModalProps {
	onClose: () => void;
	onRegister: (data: Partial<Cattle>) => void;
	isWriting: boolean;
	activeUid: string | null;
	initialData?: Partial<Cattle>;
	writeOnlyMode?: boolean;
}

export function RegisterModal({
	onClose,
	onRegister,
	isWriting,
	activeUid,
	initialData,
	writeOnlyMode = false,
}: RegisterModalProps) {
	const [formData, setFormData] = useState<Partial<Cattle>>(
		initialData || {
			name: "",
			internalId: "",
			breed: "",
			age: 0,
			weight: 0,
			status: "Healthy",
			image: "https://images.unsplash.com/photo-1546445317-29f4545e9d53?w=800",
			medications: [],
			healthCheckups: [],
		},
	);

	const handleSubmit = (e: React.FormEvent) => {
		e.preventDefault();
		onRegister(formData);
	};

	// Medication helpers
	const addMedication = () => {
		setFormData({
			...formData,
			medications: [...(formData.medications || []), { name: "", date: "", notes: "" }],
		});
	};
	const removeMedication = (idx: number) => {
		const meds = [...(formData.medications || [])];
		meds.splice(idx, 1);
		setFormData({ ...formData, medications: meds });
	};
	const updateMedication = (idx: number, field: string, value: string) => {
		const meds = [...(formData.medications || [])] as any[];
		meds[idx] = { ...meds[idx], [field]: value };
		setFormData({ ...formData, medications: meds });
	};

	// Health Checkup helpers
	const addCheckup = () => {
		setFormData({
			...formData,
			healthCheckups: [...(formData.healthCheckups || []), { date: "", vetName: "", result: "", notes: "" }],
		});
	};
	const removeCheckup = (idx: number) => {
		const checks = [...(formData.healthCheckups || [])];
		checks.splice(idx, 1);
		setFormData({ ...formData, healthCheckups: checks });
	};
	const updateCheckup = (idx: number, field: string, value: string) => {
		const checks = [...(formData.healthCheckups || [])] as any[];
		checks[idx] = { ...checks[idx], [field]: value };
		setFormData({ ...formData, healthCheckups: checks });
	};

	return (
		<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
			<motion.div
				initial={{ opacity: 0, scale: 0.95 }}
				animate={{ opacity: 1, scale: 1 }}
				className="bg-cream rounded-xl w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
				<div className="p-6 border-b border-beige flex justify-between items-center bg-white">
					<div>
						<h2 className="text-xl font-bold text-forest">
							{writeOnlyMode ?
								"Syncing to NFC Card"
							: initialData ?
								"Edit Cattle"
							:	"Register New Cattle"}
						</h2>
						<p className="text-sm text-sage">
							{writeOnlyMode ?
								"Please hold your NFC card against the reader."
							:	"Fill in details and tap card to write"}
						</p>
					</div>
					<button onClick={onClose}>
						<X className="text-sage hover:text-red-500" />
					</button>
				</div>

				<div className="p-8 overflow-y-auto flex-1">
					{!writeOnlyMode && (
						<form
							id="register-form"
							onSubmit={handleSubmit}
							className="space-y-6">
							{/* Basic Info */}
							<div className="grid grid-cols-2 gap-6">
								<Input
									label="Name"
									value={formData.name || ""}
									onChange={(v) => setFormData({ ...formData, name: v })}
									required
								/>
								<Input
									label="Internal ID"
									value={formData.internalId || ""}
									onChange={(v) => setFormData({ ...formData, internalId: v })}
									required
									placeholder="e.g. C-102"
								/>
							</div>

							<div className="grid grid-cols-3 gap-6">
								<Input
									label="Breed"
									value={formData.breed || ""}
									onChange={(v) => setFormData({ ...formData, breed: v })}
								/>
								<Input
									label="Age"
									type="number"
									value={formData.age ?? 0}
									onChange={(v) => setFormData({ ...formData, age: Number(v) })}
								/>
								<Input
									label="Weight (kg)"
									type="number"
									value={formData.weight ?? 0}
									onChange={(v) => setFormData({ ...formData, weight: Number(v) })}
								/>
							</div>

							<div>
								<label className="block text-sm font-medium text-forest mb-1">Status</label>
								<select
									className="w-full p-3 rounded-xl border border-beige focus:ring-2 focus:ring-sage outline-none bg-white"
									value={formData.status}
									onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}>
									<option value="Healthy">Healthy</option>
									<option value="Sick">Sick</option>
									<option value="Sold">Sold</option>
									<option value="Deceased">Deceased</option>
								</select>
							</div>

							{/* Medications */}
							<div>
								<div className="flex items-center justify-between mb-3">
									<h3 className="text-base font-semibold text-forest">💊 Medications</h3>
									<button
										type="button"
										onClick={addMedication}
										className="flex items-center gap-1 text-sm px-3 py-1 rounded-lg bg-sage/20 text-forest hover:bg-sage/40 transition-colors">
										<Plus size={14} /> Add
									</button>
								</div>
								{(formData.medications || []).length === 0 && (
									<p className="text-sm text-sage italic">No medications recorded.</p>
								)}
								<div className="space-y-3">
									{(formData.medications || []).map((med, idx) => (
										<div
											key={idx}
											className="p-3 bg-white rounded-xl border border-beige space-y-2">
											<div className="grid grid-cols-2 gap-3">
												<input
													className="p-2 rounded-lg border border-beige text-sm focus:ring-2 focus:ring-sage outline-none"
													placeholder="Medicine name"
													value={med.name}
													onChange={(e) => updateMedication(idx, "name", e.target.value)}
												/>
												<input
													type="date"
													className="p-2 rounded-lg border border-beige text-sm focus:ring-2 focus:ring-sage outline-none"
													value={med.date}
													onChange={(e) => updateMedication(idx, "date", e.target.value)}
												/>
											</div>
											<div className="flex gap-2">
												<input
													className="flex-1 p-2 rounded-lg border border-beige text-sm focus:ring-2 focus:ring-sage outline-none"
													placeholder="Notes"
													value={med.notes}
													onChange={(e) => updateMedication(idx, "notes", e.target.value)}
												/>
												<button
													type="button"
													onClick={() => removeMedication(idx)}
													className="text-red-400 hover:text-red-600 px-2">
													<Trash2 size={16} />
												</button>
											</div>
										</div>
									))}
								</div>
							</div>

							{/* Health Checkups */}
							<div>
								<div className="flex items-center justify-between mb-3">
									<h3 className="text-base font-semibold text-forest">🩺 Health Checkups</h3>
									<button
										type="button"
										onClick={addCheckup}
										className="flex items-center gap-1 text-sm px-3 py-1 rounded-lg bg-sage/20 text-forest hover:bg-sage/40 transition-colors">
										<Plus size={14} /> Add
									</button>
								</div>
								{(formData.healthCheckups || []).length === 0 && (
									<p className="text-sm text-sage italic">No health checkups recorded.</p>
								)}
								<div className="space-y-3">
									{(formData.healthCheckups || []).map((check, idx) => (
										<div
											key={idx}
											className="p-3 bg-white rounded-xl border border-beige space-y-2">
											<div className="grid grid-cols-3 gap-3">
												<input
													type="date"
													className="p-2 rounded-lg border border-beige text-sm focus:ring-2 focus:ring-sage outline-none"
													value={check.date}
													onChange={(e) => updateCheckup(idx, "date", e.target.value)}
												/>
												<input
													className="p-2 rounded-lg border border-beige text-sm focus:ring-2 focus:ring-sage outline-none"
													placeholder="Vet name"
													value={check.vetName}
													onChange={(e) => updateCheckup(idx, "vetName", e.target.value)}
												/>
												<input
													className="p-2 rounded-lg border border-beige text-sm focus:ring-2 focus:ring-sage outline-none"
													placeholder="Result"
													value={check.result}
													onChange={(e) => updateCheckup(idx, "result", e.target.value)}
												/>
											</div>
											<div className="flex gap-2">
												<input
													className="flex-1 p-2 rounded-lg border border-beige text-sm focus:ring-2 focus:ring-sage outline-none"
													placeholder="Notes"
													value={check.notes}
													onChange={(e) => updateCheckup(idx, "notes", e.target.value)}
												/>
												<button
													type="button"
													onClick={() => removeCheckup(idx)}
													className="text-red-400 hover:text-red-600 px-2">
													<Trash2 size={16} />
												</button>
											</div>
										</div>
									))}
								</div>
							</div>
						</form>
					)}

					{/* NFC Writer Status Section */}
					<div className="mt-8 bg-white rounded-xl p-6 border border-beige flex items-center justify-between">
						<div className="flex items-center gap-4">
							<div
								className={`w-12 h-12 rounded-full flex items-center justify-center ${isWriting ? "bg-orange-100 text-orange-600 animate-pulse" : "bg-beige text-sage"}`}>
								<Nfc size={24} />
							</div>
							<div>
								<h4 className="font-bold text-forest">NFC Writer Status</h4>
								<p className="text-sm text-sage">
									{isWriting ?
										"Place Card on Reader now..."
									: activeUid ?
										`Card Detected: ${activeUid}`
									:	"Waiting for write command..."}
								</p>
							</div>
						</div>
					</div>
				</div>

				<div className="p-6 border-t border-beige bg-white flex justify-end gap-3">
					<button
						onClick={onClose}
						className="px-6 py-3 rounded-xl font-medium text-sage hover:bg-beige transition-colors">
						Cancel
					</button>
					{!writeOnlyMode && (
						<button
							form="register-form"
							disabled={isWriting}
							className="px-6 py-3 rounded-xl font-bold text-white bg-sage hover:opacity-90 transition-all shadow-lg flex items-center gap-2 disabled:opacity-50">
							{isWriting ?
								<Loader2 className="animate-spin" />
							:	<Save size={18} />}
							{isWriting ? "Place Card on Reader..." : "Save & Write to Card"}
						</button>
					)}
				</div>
			</motion.div>
		</div>
	);
}

interface InputProps {
	label: string;
	value: string | number;
	onChange: (val: any) => void;
	type?: string;
	required?: boolean;
	placeholder?: string;
}

function Input({ label, value, onChange, type = "text", required = false, placeholder = "" }: InputProps) {
	return (
		<div>
			<label className="block text-sm font-medium text-forest mb-1">{label}</label>
			<input
				type={type}
				value={value}
				onChange={(e) => onChange(e.target.value)}
				required={required}
				placeholder={placeholder}
				className="w-full p-3 rounded-xl border border-beige bg-white focus:ring-2 focus:ring-sage outline-none text-forest"
			/>
		</div>
	);
}
