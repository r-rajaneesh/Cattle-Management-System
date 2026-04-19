import React from 'react';
import { Save, AlertCircle, RefreshCw, Trash2 } from 'lucide-react';

const SidebarRight: React.FC = () => {
  const [drafts, setDrafts] = React.useState<Record<string, any>>({});
  const [showConfirmUid, setShowConfirmUid] = React.useState<string | null>(null);

  React.useEffect(() => {
    const checkDrafts = () => {
      const d = localStorage.getItem('cattle_registry_drafts');
      if (d) {
        setDrafts(JSON.parse(d));
      } else {
        setDrafts({});
      }
    };
    checkDrafts();
    const interval = setInterval(checkDrafts, 1000);
    return () => clearInterval(interval);
  }, []);

  const discardDraft = (uid: string) => {
    const d = localStorage.getItem('cattle_registry_drafts');
    if (d) {
      const all = JSON.parse(d);
      delete all[uid];
      localStorage.setItem('cattle_registry_drafts', JSON.stringify(all));
      setDrafts(all);
    }
    setShowConfirmUid(null);
  };

  const resumeEdit = (uid: string) => {
    window.dispatchEvent(new CustomEvent('open-register-modal', { detail: { uid } }));
  };

  const draftCount = Object.keys(drafts).length;

  return (
    <div className="w-80 bg-slate-50 border-l-4 border-slate-200 h-screen flex flex-col p-6 overflow-y-auto">
      <div className="mb-8 h-full flex flex-col">
        <h2 className="text-sm font-black uppercase text-slate-500 mb-4 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Save size={16} />
            <span>Active Drafts</span>
          </div>
          {draftCount > 0 && (
            <span className="bg-slate-200 text-slate-600 px-2 py-0.5 rounded-full text-[10px]">
              {draftCount}
            </span>
          )}
        </h2>
        
        {/* Draft Items */}
        <div className="space-y-4">
          {draftCount > 0 ? (
            Object.entries(drafts).map(([uid, data]) => (
              <div key={uid} className="p-4 bg-white border-2 border-slate-200 shadow-sm relative overflow-hidden group hover:border-blue-400 transition-all">
                <div className="absolute top-0 right-0 p-1 bg-yellow-400 text-[10px] font-black uppercase">
                  Draft
                </div>
                
                <div className="flex justify-between items-start mb-1">
                  <div className="font-bold text-slate-800 uppercase tracking-tighter truncate pr-8">
                    {data.name || 'UNNAMED CATTLE'}
                  </div>
                </div>

                <div className="text-[10px] text-slate-400 mb-3 uppercase font-black font-mono">
                  UID: {uid}
                </div>

                <div className="grid grid-cols-5 gap-2">
                   <button 
                    onClick={() => resumeEdit(uid)}
                    className="col-span-4 text-xs font-black bg-slate-800 text-white py-2 hover:bg-blue-600 transition-colors uppercase flex items-center justify-center gap-2"
                  >
                   <RefreshCw size={12} /> Resume
                  </button>
                  <button 
                    onClick={() => setShowConfirmUid(uid)}
                    className="col-span-1 flex items-center justify-center border-2 border-slate-200 text-slate-400 hover:border-red-500 hover:text-red-500 transition-all"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>

                {/* Confirm Discard Overlay */}
                {showConfirmUid === uid && (
                   <div className="absolute inset-0 bg-red-600/95 flex flex-col items-center justify-center p-4 text-center z-10 animate-in fade-in zoom-in-95">
                      <AlertCircle className="text-white mb-2" size={24} />
                      <div className="text-[10px] font-black text-white uppercase mb-4">Discard changes?</div>
                      <div className="flex w-full gap-2">
                        <button 
                          onClick={() => discardDraft(uid)}
                          className="flex-1 bg-white text-red-600 py-1.5 text-[10px] font-black uppercase"
                        >
                          Discard
                        </button>
                        <button 
                          onClick={() => setShowConfirmUid(null)}
                          className="flex-1 bg-red-800 text-white py-1.5 text-[10px] font-black uppercase"
                        >
                          Cancel
                        </button>
                      </div>
                   </div>
                )}
              </div>
            ))
          ) : (
            <div className="text-center py-12 border-2 border-dashed border-slate-300 rounded-none">
              <div className="text-slate-300 mb-2 flex justify-center"><Save size={32} opacity={0.3} /></div>
              <div className="text-slate-400 text-[10px] uppercase font-black tracking-widest">
                No active drafts
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SidebarRight;
