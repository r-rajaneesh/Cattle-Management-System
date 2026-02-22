import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle, Info, X, XCircle } from "lucide-react";
import { useEffect } from "react";

export type ToastType = "success" | "error" | "info";

interface ToastProps {
	message: string;
	type: ToastType;
	onClose: () => void;
}

export function Toast({ message, type, onClose }: ToastProps) {
	useEffect(() => {
		const timer = setTimeout(() => {
			onClose();
		}, 3000);
		return () => clearTimeout(timer);
	}, [onClose]);

	const bgColors = {
		success: "bg-green-500",
		error: "bg-red-500",
		info: "bg-blue-500",
	};

	const icons = {
		success: <CheckCircle size={20} />,
		error: <XCircle size={20} />,
		info: <Info size={20} />,
	};

	return (
		<motion.div
			initial={{ opacity: 0, y: 50, scale: 0.9 }}
			animate={{ opacity: 1, y: 0, scale: 1 }}
			exit={{ opacity: 0, y: 20, scale: 0.95 }}
			className={`fixed bottom-8 left-1/2 -translate-x-1/2 flex items-center gap-3 px-6 py-3 rounded-full shadow-lg text-white font-medium z-100 ${bgColors[type]}`}>
			{icons[type]}
			<span>{message}</span>
			<button
				onClick={onClose}
				className="ml-2 hover:bg-white/20 rounded-full p-1 transition-colors">
				<X size={16} />
			</button>
		</motion.div>
	);
}

export function ToastContainer({
	toast,
	onClose,
}: {
	toast: { message: string; type: ToastType } | null;
	onClose: () => void;
}) {
	return (
		<AnimatePresence>
			{toast && (
				<Toast
					message={toast.message}
					type={toast.type}
					onClose={onClose}
				/>
			)}
		</AnimatePresence>
	);
}
