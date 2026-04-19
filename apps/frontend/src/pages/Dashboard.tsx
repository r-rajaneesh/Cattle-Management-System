import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { API_URL } from '../config';
import { 
  Database, 
  TrendingUp, 
  AlertCircle, 
  PlusCircle, 
  Activity,
  Milk,
  Wallet
} from 'lucide-react';

const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const [statsData, setStatsData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    try {
      const statsRes = await axios.get(`${API_URL}/cattle/stats`);
      setStatsData(statsRes.data);
    } catch (err) {
      console.error("Error fetching dashboard data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    window.addEventListener('cattle-registered', fetchData);
    return () => window.removeEventListener('cattle-registered', fetchData);
  }, []);

  if (loading) return <div className="p-10 font-black uppercase italic">Loading Farm Dynamics...</div>;

  const stats = [
    { label: 'Total Cattle', value: (statsData?.totalCattle || 0).toString(), icon: Database, color: 'text-blue-600', bg: 'bg-blue-50' },
    { label: 'Avg Milk Yield', value: `${statsData?.dailyMilk || 0}L`, icon: Milk, color: 'text-green-600', bg: 'bg-green-50' },
    { label: 'Sick / Critical', value: (statsData?.activeHealthIssues || 0).toString(), icon: AlertCircle, color: 'text-red-600', bg: 'bg-red-50' },
    { label: 'Avg Weight', value: `${statsData?.avgWeight || 0}kg`, icon: Activity, color: 'text-pink-600', bg: 'bg-pink-50' },
  ];

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Header with Quick Actions */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 md:p-8 border-b-4 border-slate-200 shadow-sm">
        <div>
          <h1 className="text-3xl md:text-4xl font-black uppercase text-slate-800 tracking-tighter">Farm Overview</h1>
          <p className="text-xs md:text-sm font-bold text-slate-500 uppercase tracking-widest mt-1">Real-time cattle management</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
          <button 
            onClick={() => window.dispatchEvent(new CustomEvent('open-register-modal'))}
            className="bg-blue-600 text-white font-black text-xs px-6 py-4 uppercase hover:bg-blue-700 transition-all flex items-center justify-center gap-2 shadow-lg shadow-blue-500/20"
          >
            <PlusCircle size={20} /> New Registration
          </button>
          <button 
            onClick={() => navigate('/inventory')}
            className="bg-slate-800 text-white font-black text-xs px-6 py-4 uppercase hover:bg-black transition-all flex items-center justify-center gap-2 shadow-lg"
          >
            <Database size={20} /> View Inventory
          </button>
        </div>
      </div>

      {/* Stats Bento Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 p-2">
        {stats.map((stat, i) => (
          <div key={i} className="bento-card flex items-center gap-6 group hover:translate-y-[-4px] transition-all">
            <div className={`p-4 ${stat.bg} border-2 border-slate-100 group-hover:border-blue-200 transition-colors`}>
              <stat.icon className={stat.color} size={32} />
            </div>
            <div>
              <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{stat.label}</div>
              <div className="text-3xl font-black text-slate-800 tracking-tighter">{stat.value}</div>
            </div>
          </div>
        ))}
      </div>

      {/* secondary Bento Cluster */}
      <div className="grid grid-cols-12 gap-6 p-2">
        {/* Main Content Area - Link to Reports */}
        <div className="col-span-12 lg:col-span-8 bento-card bg-slate-900 border-indigo-500 min-h-[400px] flex flex-col justify-center items-center text-center p-12 relative overflow-hidden">
          <div className="absolute top-0 right-0 p-12 opacity-5 pointer-events-none">
            <TrendingUp size={240} className="text-white" />
          </div>
          <div className="relative z-10">
            <h2 className="text-3xl font-black text-white uppercase tracking-tighter mb-4 italic">Advanced Analytics Active</h2>
            <p className="text-indigo-300 font-bold uppercase tracking-widest text-xs mb-8 max-w-sm mx-auto">Milk production, weight trends and health distributions are now ready for review.</p>
            <button 
              onClick={() => navigate('/reports')}
              className="bg-indigo-600 text-white font-black text-sm px-10 py-4 uppercase hover:bg-indigo-700 transition-all shadow-xl shadow-indigo-500/20"
            >
              Go to Analytics & Reports
            </button>
          </div>
        </div>

        {/* Side Actions & Alerts */}
        <div className="col-span-12 lg:col-span-4 space-y-6">
          <div className="bento-card border-red-200 bg-red-50/20">
             <h2 className="font-black uppercase flex items-center gap-2 text-red-700 mb-6">
               <Activity size={20} /> Critical Alerts
             </h2>
             <div className="space-y-4">
                {statsData?.activeHealthIssues > 0 ? (
                  <div className="p-4 bg-white border-b-4 border-red-600 flex gap-4 items-center shadow-sm">
                    <div className="w-3 h-3 bg-red-600 animate-ping"></div>
                    <div>
                      <div className="text-xs font-black text-slate-800 uppercase italic">Attention Required</div>
                      <div className="text-sm font-bold text-slate-500">{statsData.activeHealthIssues} cattle marked as Sick/Critical</div>
                    </div>
                  </div>
                ) : (
                  <div className="p-6 border-4 border-dashed border-red-100 flex flex-col items-center justify-center text-center">
                    <AlertCircle size={32} className="text-red-200 mb-3" />
                    <span className="text-[10px] font-black uppercase text-red-400 tracking-widest leading-relaxed">No critical health alerts<br/>detected in current herd</span>
                  </div>
                )}
             </div>
          </div>

          <div className="bento-card border-emerald-500 bg-emerald-50/30">
             <h2 className="font-black uppercase flex items-center gap-2 text-emerald-700 mb-6 tracking-tighter">
               <Wallet size={20} /> Monthly Financials
             </h2>
             <div className="space-y-4">
                <div className="flex justify-between items-end border-b-2 border-white pb-2">
                   <span className="text-[10px] font-black text-slate-400 uppercase">Gross Revenue</span>
                   <span className="font-black text-emerald-600 text-xl">₹{statsData?.finances?.income?.toLocaleString() || 0}</span>
                </div>
                <div className="flex justify-between items-end border-b-2 border-white pb-2">
                   <span className="text-[10px] font-black text-slate-400 uppercase">Operating Costs</span>
                   <span className="font-black text-red-500 text-xl">₹{statsData?.finances?.expense?.toLocaleString() || 0}</span>
                </div>
                <div className="pt-4 mt-4 bg-white p-4 border-t-4 border-emerald-600 shadow-md">
                   <div className="text-[10px] font-black text-slate-400 uppercase mb-1">Net Flow</div>
                   <div className="text-3xl font-black text-slate-900 tracking-tighter">₹{statsData?.finances?.net?.toLocaleString() || 0}</div>
                </div>
             </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
