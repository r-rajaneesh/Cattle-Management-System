import React from 'react';
import { Home, Users, DollarSign, BarChart2, History, Database, Radio, WifiOff, Bell } from 'lucide-react';
import { useLocation, Link } from 'react-router-dom';
import axios from 'axios';
import socket from '../socket';
import { API_URL } from '../config';

const SidebarLeft: React.FC = () => {
  const location = useLocation();
  const [updates, setUpdates] = React.useState<any[]>([]);
  const [wandStatus, setWandStatus] = React.useState<{ connected: boolean; lastSeen?: string }>({ connected: false });
  const [pendingReminders, setPendingReminders] = React.useState(0);

  React.useEffect(() => {
    socket.on('hardware:status', (status) => {
      setWandStatus(status);
    });

    const fetchUpdates = async () => {
      try {
        const res = await axios.get(`${API_URL}/cattle/history/recent`);
        setUpdates(res.data);
      } catch (err) {
        console.error("History fetch error:", err);
      }
    };
    fetchUpdates();
    const interval = setInterval(fetchUpdates, 15000);

    // Fetch pending reminder count for badge
    const fetchReminderBadge = async () => {
      try {
        const res = await axios.get(`${API_URL}/cattle`);
        const total = res.data.reduce((acc: number, c: any) =>
          acc + (c.reminders || []).filter((r: any) => !r.completed).length, 0
        );
        setPendingReminders(total);
      } catch {}
    };
    fetchReminderBadge();
    const reminderInterval = setInterval(fetchReminderBadge, 30000);

    return () => { clearInterval(interval); clearInterval(reminderInterval); };
  }, []);

  const menuItems = [
    { name: 'Dashboard', icon: Home, path: '/' },
    { name: 'Inventory', icon: Database, path: '/inventory' },
    { name: 'Finance', icon: DollarSign, path: '/finance' },
    { name: 'Reports', icon: BarChart2, path: '/reports' },
    { name: 'Reminders', icon: Bell, path: '/reminders', badge: pendingReminders },
  ];

  return (
    <div className="w-64 bg-slate-900 text-white h-screen flex flex-col lg:border-r-4 border-slate-700 shadow-2xl lg:shadow-none">
      <div className="p-6 border-b-4 border-slate-700 flex justify-between items-start">
        <div>
          <h1 className="text-xl font-black tracking-tighter uppercase mb-2">CattleTrack</h1>

          {/* Wand Connection Status Badge */}
          <div className={`flex items-center space-x-2 px-3 py-1.5 border-2 ${wandStatus.connected ? 'bg-green-500/10 border-green-500 text-green-500' : 'bg-red-500/10 border-red-500 text-red-500'} transition-all`}>
            {wandStatus.connected ? <Radio size={14} className="animate-pulse" /> : <WifiOff size={14} />}
            <span className="text-[10px] font-black uppercase tracking-widest leading-none">
              {wandStatus.connected ? 'Wand: Online' : wandStatus.lastSeen ? `Seen: ${new Date(wandStatus.lastSeen).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Wand: Offline'}
            </span>
          </div>
        </div>

        {/* Mobile Close Button - hidden on desktop */}
        <button
          onClick={() => window.dispatchEvent(new CustomEvent('close-sidebar'))}
          className="lg:hidden p-2 hover:bg-slate-800 text-slate-400"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <nav className="flex-1 p-4 space-y-2">
        {menuItems.map((item) => (
          <Link
            key={item.path}
            to={item.path}
            className={`flex items-center space-x-3 p-3 font-bold transition-all ${
              location.pathname === item.path
                ? 'bg-blue-600 border-l-8 border-white'
                : 'hover:bg-slate-800 border-l-0 hover:border-l-8 hover:border-slate-500'
            }`}
          >
            <item.icon size={20} />
            <span className="flex-1">{item.name}</span>
            {(item as any).badge > 0 && (
              <span className="bg-amber-500 text-white text-[9px] font-black px-1.5 py-0.5 rounded-sm min-w-[18px] text-center">
                {(item as any).badge}
              </span>
            )}
          </Link>
        ))}

        <div className="mt-8 pt-8 border-t-2 border-slate-700">
          <div className="flex items-center space-x-2 text-slate-400 mb-4 px-3 uppercase text-[10px] font-black tracking-widest">
            <History size={14} />
            <span>Update Stream</span>
          </div>

          <div className="space-y-4 px-3 max-h-64 overflow-y-auto custom-scrollbar-slate">
            {updates.length > 0 ? updates.map((update: any) => (
              <div key={update._id} className="border-l-2 border-slate-700 pl-3 py-1 hover:border-blue-500 transition-colors cursor-default">
                <div className="text-[10px] font-black text-blue-400 uppercase tracking-tighter">
                  {new Date(update.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} • {update.changeType}
                </div>
                <div className="text-xs font-bold text-slate-200 uppercase truncate">
                  {update.data.name}
                </div>
              </div>
            )) : (
              <div className="text-xs text-slate-500 italic">No stream activity...</div>
            )}
          </div>
        </div>
      </nav>

      <div className="p-4 border-t-4 border-slate-700 bg-slate-800">
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 bg-blue-500 rounded-none flex items-center justify-center font-bold">R</div>
          <div>
            <div className="text-sm font-bold">Rajaneesh</div>
            <div className="text-xs text-slate-400">Farm Manager</div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SidebarLeft;
