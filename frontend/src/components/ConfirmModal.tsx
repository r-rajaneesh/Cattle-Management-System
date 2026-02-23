import { motion } from "framer-motion";
import { AlertCircle, X } from "lucide-react";

interface ConfirmModalProps {
	isOpen: boolean;
	title: string;
	message: string;
	confirmText?: string;
	cancelText?: string;
	onConfirm: () => void;
	onCancel: () => void;
	type?: "danger" | "info";
}

export function ConfirmModal({
	isOpen,
	title,
	message,
	confirmText = "Confirm",
	cancelText = "Cancel",
	onConfirm,
	onCancel,
	type = "info",
}: ConfirmModalProps) {
	if (!isOpen) return null;

	const isDanger = type === "danger";

	return (
		<div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
			<motion.div
				initial={{ opacity: 0, scale: 0.95 }}
				animate={{ opacity: 1, scale: 1 }}
				exit={{ opacity: 0, scale: 0.95 }}
				className="bg-cream rounded-2xl shadow-xl w-full max-w-sm overflow-hidden border border-beige/50">
				<div className="flex items-center justify-between p-4 bg-cream/80 border-b border-beige">
					<div className="flex items-center gap-2">
						<AlertCircle
							className={isDanger ? "text-red-500" : "text-blue-500"}
							size={20}
						/>
						<h2 className="text-lg font-bold text-forest">{title}</h2>
					</div>
					<button
						onClick={onCancel}
						className="p-1 transition-colors rounded-full hover:bg-beige text-forest/50 hover:text-forest">
						<X size={18} />
					</button>
				</div>

				<div className="p-6">
					<p className="text-forest/80 text-sm mb-6">{message}</p>
					<div className="flex gap-3 justify-end">
						<button
							onClick={onCancel}
							className="px-4 py-2 text-sm font-bold rounded-lg bg-beige/50 text-forest hover:bg-beige transition-colors">
							{cancelText}
						</button>
						<button
							onClick={onConfirm}
							className={`px-4 py-2 text-sm font-bold rounded-lg text-white transition-colors ${
								isDanger ? "bg-red-500 hover:bg-red-600" : "bg-sage hover:bg-forest"
							}`}>
							{confirmText}
						</button>
					</div>
				</div>
			</motion.div>
		</div>
	);
}
