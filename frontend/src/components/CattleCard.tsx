import { motion } from "framer-motion";
import { Activity, Calendar, Scale } from "lucide-react";
import { Cattle } from "../types";

interface CattleCardProps {
	cattle: Cattle;
	onClick: (cattle: Cattle) => void;
}

export function CattleCard({ cattle, onClick }: CattleCardProps) {
	return (
		<motion.div
			whileHover={{ scale: 1.02 }}
			whileTap={{ scale: 0.98 }}
			onClick={() => onClick(cattle)}
			className="bg-cream rounded-xl shadow-sm border border-beige overflow-hidden cursor-pointer hover:shadow-md transition-shadow relative group">
			<div className="h-48 overflow-hidden relative">
				<img
					src={cattle.image}
					alt={cattle.name}
					className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
				/>
				<div className="absolute top-3 right-3 bg-cream/90 backdrop-blur-sm px-3 py-1 rounded-full text-xs font-bold shadow-sm uppercase tracking-wider text-forest">
					{cattle.status}
				</div>
			</div>

			<div className="p-5">
				<div className="flex justify-between items-start mb-2">
					<div>
						<h3 className="text-lg font-bold text-forest">{cattle.name}</h3>
						<p className="text-sm text-sage">{cattle.breed}</p>
					</div>
					<span className="text-xs font-mono bg-beige text-forest px-2 py-1 rounded">{cattle.internalId}</span>
				</div>

				<div className="grid grid-cols-2 gap-3 mt-4">
					<div className="flex items-center gap-2 text-sm text-forest">
						<Calendar
							size={16}
							className="text-sage"
						/>
						<span>{cattle.age} yrs</span>
					</div>
					<div className="flex items-center gap-2 text-sm text-forest">
						<Scale
							size={16}
							className="text-skyAccent"
						/>
						<span>{cattle.weight} kg</span>
					</div>
				</div>

				<div className="mt-4 pt-3 border-t border-beige flex items-center gap-2 text-xs text-sage">
					<Activity size={14} />
					<span>Last seen: {new Date(cattle.lastSeen).toLocaleDateString()}</span>
				</div>
			</div>
		</motion.div>
	);
}
