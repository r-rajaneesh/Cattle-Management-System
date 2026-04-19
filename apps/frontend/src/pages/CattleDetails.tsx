import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  HeartPulse,
  Baby,
  ShieldCheck,
  TrendingUp,
  Clock,
  Tag,
  Scale,
  Activity,
  Calendar,
  Trash2,
  ArrowUpRight,
  History,
  Scan,
  CheckCircle2,
  AlertCircle,
  X,
  RefreshCw
} from 'lucide-react';
import socket from '../socket';
import axios from 'axios';
import { API_URL } from '../config';

const CattleDetails: React.FC = () => {
  // ... existing state ...
  const { id } = useParams<{ id: string }>();

  const [cattle, setCattle] = React.useState<any>(null);
  const [history, setHistory] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [syncStep, setSyncStep] = React.useState<'idle' | 'writing' | 'success' | 'error'>('idle');
  const [writeError, setWriteError] = React.useState<string | null>(null);
  const navigate = useNavigate();

  const fetchCattle = async () => {
    try {
      setLoading(true);
      const res = await axios.get(`${API_URL}/cattle/${id}`);
      setCattle(res.data.cattle);
      setHistory(res.data.history || []);
      window.scrollTo(0, 0);
    } catch (err) {
      console.error("Error fetching cattle:", err);
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    fetchCattle();

    const handleWriteResult = (res: any) => {
      if (res.success) {
        setSyncStep('success');
        setTimeout(() => setSyncStep('idle'), 2000);
        fetchCattle();
      } else {
        if (res.error === 'BLOCK_WRITE_FAIL') {
          setWriteError("PHYSICAL CONNECTION DROPPED. RETRYING...");
          setSyncStep('writing'); 
          // Delay retry to allow hardware a breather
          setTimeout(() => {
            handleSync();
          }, 1500);
        } else {
          setWriteError(res.error || 'Write failed');
          setSyncStep('error');
        }
      }
    };

    socket.on('nfc:write:result', handleWriteResult);
    window.addEventListener('cattle-registered', fetchCattle);

    return () => {
      socket.off('nfc:write:result', handleWriteResult);
      window.removeEventListener('cattle-registered', fetchCattle);
    };
  }, [id]);

  const handleSync = () => {
    if (!cattle) return;
    setWriteError(null);
    setSyncStep('writing');
    socket.emit('nfc:write:start', {
      targetUid: cattle.uid,
      data: cattle
    });
  };

  const handleCancelSync = () => {
    socket.emit('nfc:write:cancel');
    setSyncStep('idle');
    setWriteError(null);
  };

  if (loading) return <div className="p-10 font-black uppercase italic">Loading Cattle Data...</div>;
  if (!cattle) return <div className="p-10 font-black uppercase text-red-600">Cattle Not Found</div>;

  return (
    <div className="max-w-7xl mx-auto px-2 sm:px-6 lg:px-8 py-4 sm:py-8 space-y-4 sm:space-y-6">
      {/* Bento Grid Layout - Responsive columns, auto-height rows */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-6 auto-rows-min">

        {/* HERO TILE: Name & Status (Responsive) */}
        <div className="col-span-1 md:col-span-12 lg:col-span-5 bento-card border-blue-600 bg-blue-50/50 flex flex-col justify-between p-4 sm:p-6 min-h-[180px] sm:min-h-[220px]">
          <div>
            <div className="flex justify-between items-start mb-4 sm:mb-6">
              <span className={`text-[9px] sm:text-[10px] font-black px-2 py-1 uppercase border-2 ${
                cattle.status === 'Sick' ? 'border-red-600 text-red-600 bg-red-50' :
                cattle.status === 'Pregnant' ? 'border-pink-600 text-pink-600 bg-pink-50' :
                'border-green-600 text-green-600 bg-green-50'
              }`}>
                {cattle.status}
              </span>
              <div className="flex items-center gap-1 text-slate-400">
                <Tag size={10} className="sm:w-[12px]" />
                <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-widest">{cattle.internalId}</span>
              </div>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-slate-800 uppercase tracking-tighter leading-none mb-2 break-words">{cattle.name}</h1>
            <p className="text-[10px] sm:text-sm font-bold text-slate-500 font-mono mt-1 opacity-60">TAG UID: {cattle.uid}</p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 mt-6 sm:mt-8">
            <button
              onClick={handleSync}
              disabled={syncStep !== 'idle'}
              className={`flex-1 bg-blue-600 text-white font-black text-[10px] sm:text-xs p-3 uppercase flex items-center justify-center gap-2 hover:bg-blue-700 transition-all active:scale-95 shadow-lg shadow-blue-500/20 ${syncStep !== 'idle' ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              <RefreshCw size={14} className={syncStep === 'writing' ? 'animate-spin' : ''} />
              {syncStep === 'writing' ? 'Syncing...' : 'Sync Tag'}
            </button>
            <button
              onClick={() => {
                window.dispatchEvent(new CustomEvent('open-register-modal', {
                  detail: { initialData: cattle, isUpdate: true }
                }));
              }}
              className="flex-1 bg-white border-2 sm:border-4 border-slate-900 font-black text-[10px] sm:text-xs p-3 uppercase hover:bg-slate-50 transition-all active:scale-95 shadow-sm"
            >
              Edit Record
            </button>
            <button
              onClick={async () => {
                if(window.confirm(`Are you sure you want to delete ${cattle.name}?`)) {
                   try {
                     await axios.delete(`${API_URL}/cattle/${id}`);
                     navigate('/inventory');
                   } catch (err) {
                     alert("Failed to delete record.");
                   }
                }
              }}
              className="bg-red-50 text-red-600 border-2 sm:border-4 border-red-600 font-black text-[10px] sm:text-xs p-3 uppercase hover:bg-red-100 transition-all active:scale-95 flex items-center justify-center shrink-0"
            >
              <Trash2 size={16} />
            </button>
          </div>
        </div>

        {/* HEALTH TILE: Indicators (Responsive) */}
        <div className="col-span-1 md:col-span-12 lg:col-span-7 bento-card flex flex-col justify-between p-4 sm:p-6 min-h-[220px] sm:min-h-[250px]">
          <div>
            <div className="flex items-center gap-2 mb-4 sm:mb-6 border-b-2 border-slate-100 pb-2">
              <Clock className="text-blue-600" size={18} />
              <h2 className="font-black uppercase text-xs sm:text-sm text-slate-700 tracking-wider">Health Projection</h2>
            </div>

            <div className="space-y-4 sm:space-y-6">
              <div className="relative h-10 sm:h-12 bg-slate-100 border-2 border-slate-200">
                <div className="absolute top-0 left-0 h-full bg-blue-600 w-1/3 border-r-2 sm:border-r-4 border-blue-800 flex items-center px-2">
                  <span className="text-[8px] sm:text-[10px] font-black text-white uppercase leading-none">Healthy</span>
                </div>
                <div className="absolute top-0 left-1/3 h-full flex items-center px-2 sm:px-4">
                   <div className="w-1 h-6 sm:h-8 bg-slate-800 rounded-full mr-2"></div>
                   <span className="text-[8px] sm:text-[10px] font-black text-slate-600 uppercase">Current</span>
                </div>
                <div className="absolute top-0 right-0 h-full bg-slate-200/50 w-1/4 flex items-center px-2 border-l-2 border-slate-300">
                  <span className="text-[8px] sm:text-[10px] font-black text-slate-500 uppercase">End</span>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-4">
                <div className="text-center p-2 sm:p-3 bg-slate-50 border-2 border-slate-200">
                  <div className="text-[8px] sm:text-[10px] font-black text-slate-500 uppercase tracking-tighter">Lifespan</div>
                  <div className="text-sm sm:text-xl font-black text-slate-800">12-15Y</div>
                </div>
                <div className="text-center p-2 sm:p-3 bg-slate-50 border-2 border-slate-200">
                  <div className="text-[8px] sm:text-[10px] font-black text-slate-500 uppercase tracking-tighter">Wellness</div>
                  <div className="text-sm sm:text-xl font-black text-blue-600">88/100</div>
                </div>
                <div className="col-span-2 sm:col-span-1 text-center p-2 sm:p-3 bg-slate-800 border-2 border-slate-900">
                  <div className="text-[8px] sm:text-[10px] font-black text-slate-400 uppercase tracking-tighter">Status</div>
                  <div className="text-sm sm:text-xl font-black text-white uppercase tracking-widest pt-1 leading-none">Optimum</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* UTILITY TILES: Age, Weight (Compacted) */}
        <div className="col-span-1 md:col-span-6 lg:col-span-2 bento-card text-center flex flex-col justify-center py-4 px-2">
          <Calendar className="mx-auto text-slate-400 mb-1" size={14} />
          <div className="text-lg sm:text-xl font-black leading-none">{cattle.age} MO</div>
          <div className="text-[9px] sm:text-[10px] font-black text-slate-500 uppercase tracking-widest mt-1">Animal Age</div>
        </div>

        <div className="col-span-1 md:col-span-6 lg:col-span-3 bento-card flex items-center justify-center gap-3 sm:gap-4 py-4 px-2">
          <div className="bg-slate-100 p-2 border-2 border-slate-200 shrink-0"><Scale size={16} /></div>
          <div className="min-w-0">
            <div className="text-[8px] sm:text-[10px] font-black text-slate-500 uppercase leading-none tracking-widest">Live Weight</div>
            <div className="text-lg sm:text-xl font-black truncate">{cattle.weight} KG</div>
          </div>
        </div>

        {/* MILK PRODUCTION GRAPH TILE (7x2) */}
        <div className="col-span-1 md:col-span-12 lg:col-span-7 lg:row-span-2 bento-card flex flex-col min-h-[250px] sm:min-h-[300px] p-4 sm:p-6">
          <div className="flex items-center gap-2 mb-4 border-b-2 border-slate-100 pb-2">
            <TrendingUp className="text-green-600" size={18} />
            <h2 className="font-black uppercase text-xs sm:text-sm text-slate-700 tracking-wider">Production Trend</h2>
          </div>
          <div className="flex-1 bg-slate-50 border-2 border-dashed border-slate-200 flex flex-col items-center justify-center text-slate-300 gap-3 p-4 sm:p-8 text-center">
            <Activity size={24} className="sm:w-[32px] sm:h-[32px]" />
            <span className="italic text-[9px] sm:text-[10px] font-black uppercase tracking-widest leading-relaxed max-w-[200px]">No recent records available. Scan tag to sync.</span>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:gap-4">
             <div className="bg-slate-100 p-2 border-2 border-slate-200 flex flex-col sm:flex-row justify-between items-center px-3">
                <span className="text-[8px] sm:text-[10px] font-black uppercase text-slate-500">Fat %</span>
                <span className="font-black text-xs sm:text-sm">{cattle.milkProduction?.[0]?.fatContent || '--'}</span>
             </div>
             <div className="bg-slate-100 p-2 border-2 border-slate-200 flex flex-col sm:flex-row justify-between items-center px-3">
                <span className="text-[8px] sm:text-[10px] font-black uppercase text-slate-500">Yield (L)</span>
                <span className="font-black text-xs sm:text-sm">{cattle.milkProduction?.[0]?.amount || '--'}</span>
             </div>
          </div>
        </div>

        {/* OFFSPRING / PREGNANCY TILE (5x1) */}
        <div className="col-span-1 md:col-span-12 lg:col-span-5 bento-card bg-pink-50/30 border-pink-200 p-4 sm:p-6">
           <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <Baby className="text-pink-600" size={18} />
                <h2 className="font-black uppercase text-xs sm:text-sm text-slate-700 tracking-wider">Lineage</h2>
              </div>
              <button
                onClick={() => {
                  window.dispatchEvent(new CustomEvent('open-register-modal', {
                    detail: { 
                      initialData: { 
                        breed: cattle.breed,
                        status: 'Healthy',
                        name: `${cattle.name}'S CALF`
                      }, 
                      isUpdate: false 
                    }
                  }));
                }}
                className="bg-slate-800 text-white text-[9px] font-black px-2 py-1 uppercase hover:bg-black transition-colors"
              >
                + Register Calf
              </button>
           </div>
           <div className="space-y-4">
              <div className="p-3 border-2 border-dashed border-pink-200 text-center text-[9px] sm:text-[10px] font-black uppercase text-pink-400">
                 No active pregnancy records
              </div>
           </div>
        </div>

        {/* RECENT HISTORY TILE (12x1) */}
        <div className="col-span-1 md:col-span-12 bento-card border-slate-200 overflow-hidden p-3 sm:p-4">
           <div className="flex items-center gap-2 mb-3 border-b-2 border-slate-50 pb-2">
              <History className="text-slate-400" size={14} />
              <h2 className="text-[9px] sm:text-[10px] font-black uppercase text-slate-500 tracking-widest">Activity Timeline</h2>
           </div>
           <div className="flex gap-3 overflow-x-auto pb-2 custom-scrollbar snap-x">
              {history.length > 0 ? history.slice(0, 5).map((log, i) => (
                <div key={i} className="flex-shrink-0 bg-white p-2 sm:p-3 border-2 border-slate-100 flex items-center gap-2 sm:gap-3 snap-start min-w-[140px] sm:min-w-[180px]">
                   <div className={`p-1 rounded-full shrink-0 ${log.changeType === 'create' ? 'bg-green-100 text-green-600' : 'bg-blue-100 text-blue-600'}`}>
                      <ArrowUpRight size={12} />
                   </div>
                   <div className="min-w-0">
                      <div className="text-[8px] sm:text-[9px] font-black uppercase text-slate-800 truncate">{log.changeType} Record</div>
                      <div className="text-[7px] sm:text-[8px] font-bold text-slate-400">{new Date(log.timestamp).toLocaleDateString()}</div>
                   </div>
                </div>
              )) : (
                <div className="text-[10px] font-bold text-slate-300 italic py-1">No history logs</div>
              )}
           </div>
        </div>

        {/* REMINDERS TILE */}
        {cattle.reminders && cattle.reminders.length > 0 && (
          <div className="col-span-1 md:col-span-12 bento-card p-4 sm:p-6">
            <div className="flex items-center justify-between mb-4 border-b-2 border-slate-100 pb-2 flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <Calendar className="text-amber-500" size={16} />
                <h2 className="font-black uppercase text-xs sm:text-sm text-slate-700 tracking-wider">Reminders</h2>
              </div>
              <span className="text-[9px] font-black uppercase text-amber-600 bg-amber-50 border border-amber-300 px-2 py-1">
                {cattle.reminders.filter((r: any) => !r.completed).length} pending
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {cattle.reminders.map((r: any, i: number) => {
                const overdue = !r.completed && r.date && new Date(r.date) < new Date();
                return (
                  <div
                    key={i}
                    className={`flex items-center gap-3 p-3 border-l-4 border-2 ${
                      r.completed ? 'border-l-slate-300 border-slate-100 opacity-50' :
                      overdue ? 'border-l-red-500 border-red-100 bg-red-50/30' : 'border-l-amber-400 border-amber-100 bg-amber-50/20'
                    }`}
                  >
                    <div className={`w-2 h-2 rounded-full shrink-0 ${r.completed ? 'bg-emerald-400' : overdue ? 'bg-red-500' : 'bg-amber-400'}`} />
                    <div className="flex-1 min-w-0">
                      <p className={`text-[10px] font-black uppercase ${r.completed ? 'line-through text-slate-400' : 'text-slate-700'}`}>{r.title}</p>
                      {r.date && (
                        <p className={`text-[9px] font-bold mt-0.5 ${overdue ? 'text-red-500' : 'text-slate-400'}`}>
                          {new Date(r.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                          {overdue && ' · OVERDUE'}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

      </div>

      {/* SYNC OVERLAY */}
      {syncStep !== 'idle' && (
        <div className="fixed inset-0 z-[200] bg-blue-600/95 backdrop-blur-lg flex flex-col items-center justify-center p-6 text-center text-white animate-in fade-in duration-300">
           <div className="relative mb-8">
              {syncStep === 'writing' && <Scan size={100} className="animate-pulse text-blue-200" />}
              {syncStep === 'success' && <CheckCircle2 size={100} className="text-white animate-in bounce-in" />}
              {syncStep === 'error' && <AlertCircle size={100} className="text-red-300 animate-in shake" />}
              
              {syncStep === 'writing' && (
                <div className="absolute top-0 right-0 animate-ping">
                  <div className="w-4 h-4 bg-white rounded-full"></div>
                </div>
              )}
           </div>

           <h3 className="text-4xl font-black uppercase tracking-tighter italic">
              {syncStep === 'writing' ? 'Syncing Handshake' : 
               syncStep === 'success' ? 'Sync Complete' : 
               'Sync Error'}
           </h3>
           
           <p className="text-sm font-bold opacity-80 mt-4 max-w-xs uppercase tracking-widest leading-relaxed">
              {syncStep === 'writing' ? (writeError?.includes('RETRYING') ? writeError : 'Hold the tag near the CattleWand to perform the physical data burn.') : 
               syncStep === 'success' ? 'NFC records have been updated successfully.' : 
               writeError || 'A communication error occurred with the hardware.'}
           </p>

           <div className="mt-12 flex flex-col gap-3 w-full max-w-xs">
              {syncStep === 'error' && (
                <button
                  onClick={handleSync}
                  className="bg-white text-blue-600 py-4 font-black uppercase text-xs hover:bg-blue-50 transition-all border-b-4 border-blue-800 active:border-b-0 active:translate-y-1"
                >
                  Retry Sync
                </button>
              )}
              {syncStep !== 'success' && (
                <button
                  onClick={handleCancelSync}
                  className="bg-blue-700 text-white py-4 font-black uppercase text-xs hover:bg-blue-800 transition-all border-b-4 border-blue-900 active:border-b-0 active:translate-y-1"
                >
                  {syncStep === 'error' ? 'Back to Details' : 'Cancel Sync'}
                </button>
              )}
              {syncStep === 'success' && (
                <button
                  onClick={() => setSyncStep('idle')}
                  className="bg-white text-emerald-600 py-4 font-black uppercase text-xs hover:bg-emerald-50 transition-all border-b-4 border-emerald-800 active:border-b-0 active:translate-y-1"
                >
                  Return to Dashboard
                </button>
              )}
           </div>
        </div>
      )}
    </div>
  );
};

export default CattleDetails;
