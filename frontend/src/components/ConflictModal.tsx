import { motion } from "framer-motion";
import { AlertTriangle, Database, SmartphoneNfc, X } from "lucide-react";
import { Cattle } from "../types";

interface ConflictModalProps {
	onClose: () => void;
	onResolve: (resolution: "mongo" | "card") => void;
	mongoData: Cattle;
	cardData: Partial<Cattle> & { n?: string; id?: string; a?: number; w?: number; s?: string; b?: string };
}

export function ConflictModal({ onClose, onResolve, mongoData, cardData }: ConflictModalProps) {
	return (
		<div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
			<motion.div
				initial={{ opacity: 0, scale: 0.95 }}
				animate={{ opacity: 1, scale: 1 }}
				exit={{ opacity: 0, scale: 0.95 }}
				className="bg-cream rounded-2xl shadow-xl w-full max-w-4xl max-h-[90vh] overflow-y-auto border border-beige/50">
				<div className="sticky top-0 z-10 flex items-center justify-between p-6 bg-cream/80 backdrop-blur-md border-b border-beige">
					<div>
						<h2 className="text-2xl font-bold flex items-center gap-2 text-forest">
							<AlertTriangle className="text-orange-500" />
							Data Conflict Detected
						</h2>
						<p className="text-forest/70 text-sm mt-1">
							The data on the NFC card ({mongoData.uid}) differs from the Database. Which version would you like to
							keep?
						</p>
					</div>
					<button
						onClick={onClose}
						className="p-2 transition-colors rounded-full hover:bg-beige text-forest/50 hover:text-forest">
						<X size={20} />
					</button>
				</div>

				<div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
					{/* MongoDB Data Column */}
					<div className="bg-white rounded-xl border border-beige p-6 shadow-sm">
						<div className="flex items-center gap-3 mb-6 pb-4 border-b border-beige">
							<div className="p-3 bg-blue-100 rounded-lg text-blue-700">
								<Database size={24} />
							</div>
							<div>
								<h3 className="text-lg font-bold text-forest">Database Data</h3>
								<p className="text-xs text-forest/60">Current system records</p>
							</div>
						</div>

						<div className="space-y-4 text-sm">
							<div className="grid grid-cols-2 border-b border-beige/50 pb-2">
								<span className="text-forest/60 font-medium">Internal ID</span>
								<span className="font-bold">{mongoData.internalId || "—"}</span>
							</div>
							<div className="grid grid-cols-2 border-b border-beige/50 pb-2">
								<span className="text-forest/60 font-medium">Name</span>
								<span className="font-bold">{mongoData.name || "—"}</span>
							</div>
							<div className="grid grid-cols-2 border-b border-beige/50 pb-2">
								<span className="text-forest/60 font-medium">Status</span>
								<span className="font-bold">{mongoData.status || "—"}</span>
							</div>
							<div className="grid grid-cols-2 border-b border-beige/50 pb-2">
								<span className="text-forest/60 font-medium">Age</span>
								<span className="font-bold">{mongoData.age || "—"}</span>
							</div>
							<div className="grid grid-cols-2 border-b border-beige/50 pb-2">
								<span className="text-forest/60 font-medium">Weight</span>
								<span className="font-bold">{mongoData.weight || "—"} kg</span>
							</div>
							<div className="grid grid-cols-2">
								<span className="text-forest/60 font-medium">Breed</span>
								<span className="font-bold">{mongoData.breed || "—"}</span>
							</div>
						</div>

						<button
							onClick={() => onResolve("mongo")}
							className="mt-8 w-full py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold transition-colors">
							Keep Database Version
							<div className="text-xs font-normal opacity-80">(Will overwrite NFC card)</div>
						</button>
					</div>

					{/* Card Data Column */}
					<div className="bg-white rounded-xl border border-beige p-6 shadow-sm">
						<div className="flex items-center gap-3 mb-6 pb-4 border-b border-beige">
							<div className="p-3 bg-sage/20 rounded-lg text-forest">
								<SmartphoneNfc size={24} />
							</div>
							<div>
								<h3 className="text-lg font-bold text-forest">NFC Card Data</h3>
								<p className="text-xs text-forest/60">Data actively on the tag</p>
							</div>
						</div>

						<div className="space-y-4 text-sm">
							<div className="grid grid-cols-2 border-b border-beige/50 pb-2">
								<span className="text-forest/60 font-medium">Internal ID</span>
								<span className="font-bold">{cardData.id || "—"}</span>
							</div>
							<div className="grid grid-cols-2 border-b border-beige/50 pb-2">
								<span className="text-forest/60 font-medium">Name</span>
								<span className="font-bold">{cardData.n || "—"}</span>
							</div>
							<div className="grid grid-cols-2 border-b border-beige/50 pb-2">
								<span className="text-forest/60 font-medium">Status</span>
								<span className="font-bold">{cardData.s || "—"}</span>
							</div>
							<div className="grid grid-cols-2 border-b border-beige/50 pb-2">
								<span className="text-forest/60 font-medium">Age</span>
								<span className="font-bold">{cardData.a || "—"}</span>
							</div>
							<div className="grid grid-cols-2 border-b border-beige/50 pb-2">
								<span className="text-forest/60 font-medium">Weight</span>
								<span className="font-bold">{cardData.w || "—"} kg</span>
							</div>
							<div className="grid grid-cols-2">
								<span className="text-forest/60 font-medium">Breed</span>
								<span className="font-bold">{cardData.b || "—"}</span>
							</div>
						</div>

						<button
							onClick={() => onResolve("card")}
							className="mt-8 w-full py-3 bg-sage hover:bg-forest text-white rounded-xl font-bold transition-colors">
							Keep Card Version
							<div className="text-xs font-normal opacity-80">(Will update Database)</div>
						</button>
					</div>
				</div>
			</motion.div>
		</div>
	);
}
