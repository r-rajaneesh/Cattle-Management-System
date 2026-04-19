import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { API_URL } from '../config';
import { 
  BarChart2, 
  TrendingUp, 
  Activity, 
  Download, 
  Milk,
  PieChart as PieIcon,
  ShieldCheck
} from 'lucide-react';
import { 
  ResponsiveContainer, 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  BarChart, 
  Bar, 
  Cell, 
  PieChart, 
  Pie 
} from 'recharts';

const Reports: React.FC = () => {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await axios.get(`${API_URL}/cattle/stats`);
        setStats(res.data);
      } catch (err) {
        console.error("Error fetching reports stats:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchStats();
  }, []);

  if (loading) return <div className="p-10 font-black uppercase italic">Generating Farm Reports...</div>;

  const HEALTH_COLORS = {
    Healthy: '#10b981',
    Sick: '#ef4444',
    Pregnant: '#f59e0b',
    Deceased: '#64748b'
  };

  const productionData = stats?.productionTrends || [];
  const healthData = stats?.healthBreakdown || [];

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-12">
      {/* Header */}
      <div className="flex justify-between items-center bg-white p-8 border-b-4 border-slate-200 shadow-sm">
        <div>
          <h1 className="text-4xl font-black uppercase text-slate-800 tracking-tighter">Analytics & Reports</h1>
          <p className="text-sm font-bold text-slate-500 uppercase mt-1 tracking-widest flex items-center gap-2">
            <Activity size={14} className="text-blue-600" /> Herd performance & production intelligence
          </p>
        </div>
        <div className="flex gap-4">
          <button className="bg-slate-800 text-white font-black text-xs px-6 py-3 uppercase hover:bg-black transition-colors flex items-center gap-2 shadow-lg">
            <Download size={16} /> Export Detailed Audit
          </button>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-6 p-2">
        {/* Production Trends Area Chart */}
        <div className="col-span-12 lg:col-span-8 bento-card min-h-[450px]">
          <div className="flex items-center justify-between mb-8 border-b-2 border-slate-50 pb-4">
            <h2 className="font-black uppercase flex items-center gap-3 text-slate-700">
              <div className="bg-blue-600 p-2 text-white"><Milk size={18} /></div>
              Production Trends
            </h2>
            <div className="flex gap-3">
               <span className="text-[10px] font-black bg-blue-100 text-blue-700 px-3 py-1.5 uppercase rounded-full">Daily Avg: {stats?.dailyMilk || 0}L</span>
            </div>
          </div>
          
          <div className="h-[280px] w-full">
            {productionData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={productionData}>
                  <defs>
                    <linearGradient id="colorYield" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563eb" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#2563eb" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis 
                    dataKey="date" 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{fontSize: 10, fontWeight: 900, fill: '#64748b'}} 
                    dy={10}
                  />
                  <YAxis 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{fontSize: 10, fontWeight: 900, fill: '#64748b'}}
                  />
                  <Tooltip 
                    contentStyle={{borderRadius: 0, border: '4px solid #1e293b', fontWeight: 900, fontSize: '10px', textTransform: 'uppercase'}}
                  />
                  <Area 
                    type="monotone" 
                    dataKey="yield" 
                    stroke="#2563eb" 
                    strokeWidth={4} 
                    fillOpacity={1} 
                    fill="url(#colorYield)" 
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full bg-slate-50 border-4 border-dashed border-slate-200 flex flex-col items-center justify-center text-slate-300 gap-3">
                <TrendingUp size={48} strokeWidth={1} />
                <span className="italic text-xs font-bold uppercase tracking-widest text-center">Awaiting data entries...</span>
              </div>
            )}
          </div>
          
          <div className="mt-8 grid grid-cols-3 gap-6">
             <div className="bg-white border-b-4 border-slate-200 p-5 shadow-sm group hover:border-blue-500 transition-all">
                <div className="text-[10px] font-black text-slate-400 uppercase mb-2">Peak Yield</div>
                <div className="text-3xl font-black text-slate-800 tracking-tighter">
                  {productionData.length > 0 ? Math.max(...productionData.map((d:any) => d.yield)) : '--'} <span className="text-sm">L</span>
                </div>
             </div>
             <div className="bg-white border-b-4 border-slate-200 p-5 shadow-sm">
                <div className="text-[10px] font-black text-slate-400 uppercase mb-2">Total Managed</div>
                <div className="text-3xl font-black text-slate-800 tracking-tighter">{stats?.totalCattle || 0}</div>
             </div>
             <div className="bg-white border-b-4 border-slate-200 p-5 shadow-sm">
                <div className="text-[10px] font-black text-slate-400 uppercase mb-2">Avg Weight</div>
                <div className="text-3xl font-black text-slate-800 tracking-tighter">
                  {stats?.avgWeight || 0} <span className="text-sm">KG</span>
                </div>
             </div>
          </div>
        </div>

        {/* Health Audit Bento */}
        <div className="col-span-12 lg:col-span-4 bento-card border-slate-200">
           <h2 className="font-black uppercase flex items-center gap-3 text-slate-700 mb-8">
             <div className="bg-emerald-600 p-2 text-white"><ShieldCheck size={18} /></div>
             Health Audit
           </h2>
           
           <div className="space-y-6">
              <div className="h-[220px] w-full">
                {healthData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={healthData}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={80}
                        paddingAngle={5}
                        dataKey="count"
                        nameKey="status"
                      >
                        {healthData.map((entry: any, index: number) => (
                          <Cell key={`cell-${index}`} fill={(HEALTH_COLORS as any)[entry.status] || '#cbd5e1'} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full bg-slate-50 flex items-center justify-center italic text-xs font-bold text-slate-300">
                    No Health Records
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                {healthData.map((h: any) => (
                  <div key={h.status} className="bg-slate-50 p-3 flex justify-between items-center border-l-4" style={{borderColor: (HEALTH_COLORS as any)[h.status]}}>
                    <span className="text-[10px] font-black uppercase text-slate-500">{h.status}</span>
                    <span className="text-sm font-black text-slate-800">{h.count}</span>
                  </div>
                ))}
              </div>

              <div className="p-5 bg-red-50 border-l-8 border-red-500">
                 <div className="flex items-center gap-2 mb-2">
                   <Activity size={14} className="text-red-600" />
                   <h3 className="text-[10px] font-black uppercase text-red-700 tracking-widest">Active Alerts</h3>
                 </div>
                 <div className="text-lg font-black text-slate-800 italic">{stats?.activeHealthIssues || 0} Records</div>
                 <p className="text-[10px] font-bold text-red-600 uppercase mt-1">Requires immediate attention</p>
              </div>
           </div>
        </div>

        {/* Financial Overview Bar Chart */}
        <div className="col-span-12 lg:col-span-12 bento-card bg-white border-4 border-indigo-600 overflow-hidden relative shadow-xl">
           <div className="absolute top-0 right-0 p-12 opacity-5 pointer-events-none">
             <BarChart2 size={240} className="text-indigo-600" />
           </div>
           
           <div className="relative z-10 flex flex-col lg:flex-row gap-12">
             <div className="lg:w-1/3 space-y-8">
               <h2 className="font-black uppercase flex items-center gap-3 text-indigo-700">
                 <TrendingUp size={22} /> Profit/Loss Real-time
               </h2>
               
               <div className="space-y-2">
                 <div className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em]">Projected Net Profit</div>
                 <div className="text-6xl font-black text-indigo-600 italic tracking-tighter">₹{stats?.finances?.net?.toLocaleString() || '0'}</div>
                 <div className="flex items-center gap-2 text-indigo-700 text-[10px] font-black uppercase bg-indigo-50 w-fit px-3 py-1 mt-4 border border-indigo-100 italic">
                   <TrendingUp size={12} /> Live tracking established
                 </div>
               </div>

               <div className="grid grid-cols-2 gap-4">
                 <div className="bg-slate-50 p-5 border-t-4 border-emerald-500 shadow-sm">
                   <div className="text-[8px] font-black text-slate-400 uppercase">Gross Revenue</div>
                   <div className="text-xl font-black text-slate-800">₹{stats?.finances?.income?.toLocaleString() || '0'}</div>
                 </div>
                 <div className="bg-slate-50 p-5 border-t-4 border-red-500 shadow-sm">
                   <div className="text-[8px] font-black text-slate-400 uppercase">Total Costs</div>
                   <div className="text-xl font-black text-slate-800">₹{stats?.finances?.expense?.toLocaleString() || '0'}</div>
                 </div>
               </div>
             </div>

             <div className="lg:w-2/3 h-[300px] bg-slate-50 p-6 border-2 border-indigo-100 flex items-center justify-center relative">
               <ResponsiveContainer width="100%" height="100%">
                 <BarChart data={[
                   { name: 'Revenue', amount: stats?.finances?.income || 0, color: '#10b981' },
                   { name: 'Expenses', amount: stats?.finances?.expense || 0, color: '#ef4444' },
                   { name: 'Net Profit', amount: stats?.finances?.net || 0, color: '#6366f1' }
                 ]}>
                   <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                   <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 10, fontWeight: 900}} />
                   <YAxis axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 10, fontWeight: 900}} />
                   <Tooltip 
                     cursor={{fill: 'rgba(99, 102, 241, 0.05)'}}
                     contentStyle={{backgroundColor: '#fff', border: '4px solid #6366f1', color: '#1e293b', fontSize: '10px', fontWeight: 900, textTransform: 'uppercase'}}
                   />
                   <Bar dataKey="amount" radius={[0, 0, 0, 0]}>
                     {[0,1,2].map((entry, index) => (
                       <Cell key={`cell-${index}`} fill={['#10b981', '#ef4444', '#6366f1'][index]} />
                     ))}
                   </Bar>
                 </BarChart>
               </ResponsiveContainer>
             </div>
           </div>
        </div>
      </div>
    </div>
  );
};

export default Reports;
