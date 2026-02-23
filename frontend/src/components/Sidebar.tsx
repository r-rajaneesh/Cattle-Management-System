import { ClipboardList, Home, PlusCircle, Settings } from "lucide-react";

interface SidebarProps {
	activeTab: string;
	setActiveTab: (tab: string) => void;
}

export function Sidebar({ activeTab, setActiveTab }: SidebarProps) {
	const menuItems = [
		{ id: "dashboard", icon: Home, label: "Dashboard" },
		{ id: "register", icon: PlusCircle, label: "Register Cattle" },
		{ id: "history", icon: ClipboardList, label: "Scan History" },
		// { id: "settings", icon: Settings, label: "Settings" },
	];

	return (
		<div className="h-screen w-64 bg-forest text-cream flex flex-col p-4 shadow-xl">
			<div className="mb-8 flex items-center gap-2">
				<div className="w-8 h-8 bg-sage rounded-lg flex items-center justify-center shadow-md">
					<span className="font-bold text-lg"><img src="logo.png"/></span>
				</div>
				<h1 className="text-xl font-bold tracking-wider text-cream">CattleTrack</h1>
			</div>

			<nav className="flex-1 space-y-2">
				{menuItems.map((item) => (
					<button
						key={item.id}
						onClick={() => setActiveTab(item.id)}
						className={`w-full flex items-center gap-3 px-3 py-3 rounded-md transition-all duration-200 ${
							activeTab === item.id ?
								"bg-sage text-white shadow-lg shadow-sage/30"
							:	"text-beige hover:bg-forest/80 hover:text-white"
						}`}>
						<item.icon size={20} />
						<span className="font-medium">{item.label}</span>
					</button>
				))}
			</nav>

			<div className="mt-auto pt-4 border-t border-sage/30">
				<div className="flex items-center gap-3 px-2">
					<div className="w-2 h-2 rounded-full bg-sunAccent animate-pulse" />
					<span className="text-xs text-beige">System Online</span>
				</div>
			</div>
		</div>
	);
}
