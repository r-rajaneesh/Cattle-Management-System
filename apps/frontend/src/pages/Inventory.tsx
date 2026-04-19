import React, { useState } from 'react';
import { Search, Plus, Filter, Tag, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

import axios from 'axios';
import { API_URL } from '../config';

const Inventory: React.FC = () => {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [cattleList, setCattleList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchCattle = async () => {
    try {
      setLoading(true);
      const res = await axios.get(`${API_URL}/cattle`);
      setCattleList(res.data);
    } catch (err) {
      console.error("Error fetching inventory:", err);
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    fetchCattle();

    window.addEventListener('cattle-registered', fetchCattle);
    return () => window.removeEventListener('cattle-registered', fetchCattle);
  }, []);

  const filteredCattle = cattleList.filter(c => 
    c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.internalId.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.uid.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-4 md:space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center bg-white p-4 md:p-6 border-b-4 border-slate-200 gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-black uppercase text-slate-800">Cattle Inventory</h1>
          <p className="text-xs md:text-sm font-bold text-slate-500 uppercase tracking-widest mt-1">Total registered: {filteredCattle.length}</p>
        </div>
        <button 
          onClick={() => window.dispatchEvent(new CustomEvent('open-register-modal'))}
          className="btn-primary flex items-center gap-2 px-6 w-full sm:w-auto justify-center"
        >
          <Plus size={20} /> Register New Cattle
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 md:gap-4 px-1">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input 
            type="text" 
            placeholder="SEARCH RECORDS..."
            className="w-full bg-white border-4 border-slate-200 p-3 pl-10 font-bold focus:border-blue-600 outline-none uppercase text-xs tracking-wider"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <button className="bg-white border-4 border-slate-200 p-3 flex items-center justify-center gap-2 font-black uppercase text-xs hover:bg-slate-50 shrink-0">
          <Filter size={16} /> Filters
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredCattle.length > 0 ? (
          filteredCattle.map((cattle) => (
            <div 
              key={cattle._id} 
              onClick={() => navigate(`/inventory/${cattle._id}`)}
              className="bento-card cursor-pointer group hover:border-blue-600 transition-all"
            >
              <div className="flex justify-between items-start mb-4">
                <span className="text-[10px] font-black bg-slate-100 px-2 py-1 uppercase text-slate-500 border border-slate-200">
                  {cattle.internalId}
                </span>
                <span className={`text-[10px] font-black px-2 py-1 uppercase border-2 ${
                  cattle.status === 'Sick' ? 'border-red-600 text-red-600 bg-red-50' : 
                  cattle.status === 'Pregnant' ? 'border-pink-600 text-pink-600 bg-pink-50' : 
                  'border-green-600 text-green-600 bg-green-50'
                }`}>
                  {cattle.status}
                </span>
              </div>
              
              <h3 className="text-xl font-black text-slate-800 uppercase mb-4">{cattle.name}</h3>
              
              <div className="space-y-2 mb-6">
                <div className="flex justify-between text-xs font-bold border-b border-slate-100 pb-1">
                  <span className="text-slate-400 uppercase">Breed</span>
                  <span className="text-slate-700">{cattle.breed}</span>
                </div>
                <div className="flex justify-between text-xs font-bold">
                  <span className="text-slate-400 uppercase">Weight</span>
                  <span className="text-slate-700">{cattle.weight} KG</span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-4 border-t-2 border-slate-50 group-hover:border-blue-100">
                <span className="text-[10px] font-black text-blue-600 uppercase flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                  View Full Records <ArrowRight size={12} />
                </span>
                <Tag size={14} className="text-slate-300" />
              </div>
            </div>
          ))
        ) : (
          <div className="col-span-12 py-20 bg-white border-4 border-dashed border-slate-200 flex flex-col items-center justify-center text-slate-300 gap-4">
            <Tag size={64} strokeWidth={1} />
            <div className="text-center">
              <h3 className="text-xl font-black uppercase text-slate-700">No cattle found</h3>
              <p className="text-sm font-bold uppercase tracking-widest mt-2">Start by registering your first head of cattle</p>
            </div>
            <button 
              onClick={() => window.dispatchEvent(new CustomEvent('open-register-modal'))}
              className="mt-4 px-6 py-2 bg-slate-800 text-white font-black uppercase text-xs hover:bg-black transition-all"
            >
              + Register New Cattle
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default Inventory;
