import { AnimatePresence, motion } from "framer-motion";
import { Activity, Calendar, User, X } from "lucide-react";
import { Cattle } from "../types";

interface CattleDetailProps {
	cattle: Cattle | null;
	onClose: () => void;
}

export function CattleDetail({ cattle, onClose }: CattleDetailProps) {
	if (!cattle) return null;

	return (
		<AnimatePresence>
			<motion.div
				initial={{ opacity: 0 }}
				animate={{ opacity: 1 }}
				exit={{ opacity: 0 }}
				className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
				onClick={onClose}>
				<motion.div
					initial={{ scale: 0.9, opacity: 0, y: 20 }}
					animate={{ scale: 1, opacity: 1, y: 0 }}
					exit={{ scale: 0.9, opacity: 0, y: 20 }}
					onClick={(e) => e.stopPropagation()}
					className="bg-cream rounded-xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex shadow-2xl">
					{/* Left Side - Image & Basic Info */}
					<div className="w-1/3 bg-beige/30 text-forest p-8 border-r border-beige flex flex-col">
						<div className="aspect-square rounded-lg overflow-hidden mb-6 shadow-lg border border-beige/50">
							<img
								src={cattle.image}
								alt={cattle.name}
								className="w-full h-full object-cover"
							/>
						</div>

						<h2 className="text-3xl font-bold mb-1 text-forest">{cattle.name}</h2>
						<p className="text-lg text-sage mb-6">{cattle.breed}</p>

						<div className="space-y-4">
							<InfoItem
								icon={User}
								label="ID"
								value={cattle.internalId}
							/>
							<InfoItem
								icon={Calendar}
								label="Age"
								value={`${cattle.age} Years`}
							/>
							<InfoItem
								icon={Activity}
								label="Status"
								value={cattle.status}
							/>
						</div>
					</div>

					{/* Right Side - Details & History */}
					<div className="w-2/3 p-8 overflow-y-auto bg-cream">
						<div className="flex justify-between items-center mb-8">
							<h3 className="text-xl font-bold text-forest">Medical History</h3>
							<div className="flex gap-4">
								<button
									onClick={() => {
										if ((cattle as any).onDelete) {
											(cattle as any).onDelete();
										}
									}}
									className="px-4 py-2 bg-red-100 text-red-700 font-bold rounded-lg hover:bg-red-200 transition-colors">
									Delete
								</button>
								<button
									onClick={() => {
										onClose();
										if ((cattle as any).onEdit) {
											(cattle as any).onEdit();
										}
									}}
									className="px-4 py-2 bg-sage/20 text-forest font-bold rounded-lg hover:bg-sage/40 transition-colors">
									Edit Cattle
								</button>
								<button
									onClick={onClose}
									className="p-2 hover:bg-beige/50 rounded-lg transition-colors">
									<X
										size={24}
										className="text-forest/60"
									/>
								</button>
							</div>
						</div>

						<div className="space-y-8">
							{/* Medications */}
							<section>
								<h4 className="text-sm font-bold text-forest uppercase tracking-wider mb-4">💊 Medications</h4>
								{cattle.medications && cattle.medications.length > 0 ?
									<div className="space-y-3">
										{cattle.medications.map((med, idx) => (
											<div
												key={idx}
												className="bg-beige/30 p-4 rounded-xl border border-beige">
												<div className="flex justify-between mb-1">
													<span className="font-bold text-forest">{med.name}</span>
													<span className="text-xs text-sage bg-beige px-2 py-0.5 rounded-full">
														{med.date ? new Date(med.date).toLocaleDateString() : "—"}
													</span>
												</div>
												<p className="text-sm text-forest/80">{med.notes}</p>
											</div>
										))}
									</div>
								:	<p className="text-sage italic text-sm">No medications recorded. Use Edit Cattle to add.</p>}
							</section>

							{/* Health Checkups */}
							<section>
								<h4 className="text-sm font-bold text-forest uppercase tracking-wider mb-4">🩺 Health Checkups</h4>
								{cattle.healthCheckups && cattle.healthCheckups.length > 0 ?
									<div className="space-y-3">
										{cattle.healthCheckups.map((check, idx) => (
											<div
												key={idx}
												className="bg-beige/20 p-4 rounded-xl border border-beige/40">
												<div className="flex justify-between mb-1">
													<span className="font-bold text-forest">{check.vetName}</span>
													<span className="text-xs text-sage">
														{check.date ? new Date(check.date).toLocaleDateString() : "—"}
													</span>
												</div>
												<div className="flex gap-2 items-center mb-1">
													<span className="text-xs font-bold uppercase py-0.5 px-2 bg-sage/20 text-forest rounded">
														{check.result}
													</span>
												</div>
												<p className="text-sm text-forest/80">{check.notes}</p>
											</div>
										))}
									</div>
								:	<p className="text-sage italic text-sm">No checkups recorded. Use Edit Cattle to add.</p>}
							</section>

							{/* Raw Tag Data */}
							<section>
								<h4 className="text-sm font-bold text-forest/40 uppercase tracking-wider mb-4">Raw Tag Data</h4>
								<div className="bg-forest text-cream p-4 rounded-xl font-mono text-xs overflow-x-auto">
									ID: {cattle.uid} <br />
									TAG_TYPE: MIFARE Classic 1K <br />
									LAST_SEEN: {cattle.lastSeen ? new Date(cattle.lastSeen).toLocaleString() : "—"}
								</div>
							</section>
						</div>
					</div>
				</motion.div>
			</motion.div>
		</AnimatePresence>
	);
}

function InfoItem({ icon: Icon, label, value }: { icon: any; label: string; value: string | number }) {
	return (
		<div className="flex items-center gap-3">
			<div className="w-10 h-10 rounded-full bg-beige/50 border border-beige flex items-center justify-center text-sage">
				<Icon size={20} />
			</div>
			<div>
				<p className="text-xs text-sage uppercase font-bold">{label}</p>
				<p className="font-medium text-forest">{value}</p>
			</div>
		</div>
	);
}
