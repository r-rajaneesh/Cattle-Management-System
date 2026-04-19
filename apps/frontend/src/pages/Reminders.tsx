import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { API_URL } from '../config';
import { Bell, CheckCircle2, Circle, ArrowUpRight, Calendar, Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface Reminder {
  _id?: string;
  date: string;
  title: string;
  completed: boolean;
}

interface CattleWithReminders {
  _id: string;
  name: string;
  internalId: string;
  status: string;
  reminders: Reminder[];
}

const statusColor: Record<string, string> = {
  Healthy: 'text-green-600 border-green-600 bg-green-50',
  Sick: 'text-red-600 border-red-600 bg-red-50',
  Pregnant: 'text-pink-600 border-pink-600 bg-pink-50',
  Deceased: 'text-slate-500 border-slate-500 bg-slate-50',
  Sold: 'text-blue-600 border-blue-600 bg-blue-50',
};

const Reminders: React.FC = () => {
  const navigate = useNavigate();
  const [cattleList, setCattleList] = useState<CattleWithReminders[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'pending' | 'done'>('pending');

  const fetchAll = async () => {
    try {
      setLoading(true);
      const res = await axios.get(`${API_URL}/cattle`);
      setCattleList(res.data.filter((c: CattleWithReminders) => c.reminders?.length > 0));
    } catch (err) {
      console.error('Reminders fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const toggleComplete = async (cattleId: string, reminderIndex: number, current: boolean) => {
    const cattle = cattleList.find(c => c._id === cattleId);
    if (!cattle) return;

    const updatedReminders = cattle.reminders.map((r, i) =>
      i === reminderIndex ? { ...r, completed: !current } : r
    );

    try {
      await axios.post(`${API_URL}/cattle`, {
        uid: '_update_by_id',
        _id: cattleId,
        reminders: updatedReminders,
        // We need to send the full cattle data for the POST to work
        ...cattle,
        reminders: updatedReminders,
      });
      setCattleList(prev =>
        prev.map(c =>
          c._id === cattleId ? { ...c, reminders: updatedReminders } : c
        )
      );
    } catch (err) {
      console.error('Toggle failed:', err);
    }
  };

  // Flatten all reminders with their parent cattle info
  const allReminders = cattleList.flatMap(c =>
    (c.reminders || []).map((r, i) => ({
      ...r,
      cattleId: c._id,
      cattleName: c.name,
      cattleInternalId: c.internalId,
      cattleStatus: c.status,
      reminderIndex: i,
    }))
  );

  const filtered = allReminders
    .filter(r => {
      if (filter === 'pending') return !r.completed;
      if (filter === 'done') return r.completed;
      return true;
    })
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  const pendingCount = allReminders.filter(r => !r.completed).length;
  const overdueCount = allReminders.filter(r => !r.completed && new Date(r.date) < new Date()).length;
  const doneCount = allReminders.filter(r => r.completed).length;

  const isOverdue = (dateStr: string, completed: boolean) =>
    !completed && new Date(dateStr) < new Date();

  const isDueSoon = (dateStr: string, completed: boolean) => {
    if (completed) return false;
    const d = new Date(dateStr);
    const now = new Date();
    const diffMs = d.getTime() - now.getTime();
    return diffMs >= 0 && diffMs <= 1000 * 60 * 60 * 72; // within 72h
  };

  if (loading) return <div className="p-10 font-black uppercase italic text-slate-400">Loading Reminders...</div>;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-black uppercase tracking-tighter text-slate-800 flex items-center gap-3">
            <Bell className="text-amber-500" size={28} /> Reminders
          </h1>
          <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mt-1">
            {pendingCount} pending · {overdueCount} overdue · {doneCount} completed
          </p>
        </div>

        {/* Summary badges */}
        <div className="flex gap-3">
          {overdueCount > 0 && (
            <div className="flex items-center gap-2 px-3 py-2 bg-red-50 border-2 border-red-500 text-red-600">
              <Clock size={14} />
              <span className="text-[10px] font-black uppercase">{overdueCount} Overdue</span>
            </div>
          )}
          <div className="flex items-center gap-2 px-3 py-2 bg-amber-50 border-2 border-amber-400 text-amber-700">
            <Bell size={14} />
            <span className="text-[10px] font-black uppercase">{pendingCount} Pending</span>
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="grid grid-cols-3 border-2 border-slate-200 font-black text-[10px] uppercase tracking-widest">
        {(['pending', 'all', 'done'] as const).map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`p-3 transition-all border-b-4 ${
              filter === f
                ? 'border-amber-500 text-amber-600 bg-amber-50/30'
                : 'border-transparent text-slate-400 hover:bg-slate-50'
            }`}
          >
            {f === 'pending' ? `Pending (${pendingCount})` : f === 'done' ? `Done (${doneCount})` : `All (${allReminders.length})`}
          </button>
        ))}
      </div>

      {/* Reminder List */}
      {filtered.length === 0 ? (
        <div className="text-center py-24 border-2 border-dashed border-slate-200 bg-slate-50">
          <Bell size={36} className="mx-auto text-slate-300 mb-4" />
          <p className="font-black uppercase text-slate-300 text-sm tracking-widest">
            {filter === 'done' ? 'No completed reminders yet.' : 'No pending reminders. You\'re all caught up!'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((r, idx) => {
            const overdue = isOverdue(r.date, r.completed);
            const soon = isDueSoon(r.date, r.completed);
            return (
              <div
                key={idx}
                className={`flex items-center gap-4 p-4 border-l-4 border-2 transition-all group ${
                  r.completed
                    ? 'border-l-slate-300 border-slate-100 bg-slate-50 opacity-60'
                    : overdue
                    ? 'border-l-red-500 border-red-100 bg-red-50/40'
                    : soon
                    ? 'border-l-amber-400 border-amber-100 bg-amber-50/40'
                    : 'border-l-blue-500 border-slate-100 bg-white hover:bg-slate-50'
                }`}
              >
                {/* Toggle Button */}
                <button
                  onClick={() => toggleComplete(r.cattleId, r.reminderIndex, r.completed)}
                  className={`shrink-0 transition-colors ${r.completed ? 'text-emerald-500 hover:text-slate-400' : 'text-slate-300 hover:text-emerald-500'}`}
                >
                  {r.completed ? <CheckCircle2 size={22} /> : <Circle size={22} />}
                </button>

                {/* Reminder Info */}
                <div className="flex-1 min-w-0">
                  <p className={`font-black uppercase text-sm ${r.completed ? 'line-through text-slate-400' : 'text-slate-800'}`}>
                    {r.title}
                  </p>
                  <div className="flex items-center gap-3 mt-1 flex-wrap">
                    <span className={`text-[10px] font-black uppercase flex items-center gap-1 ${overdue ? 'text-red-600' : 'text-slate-400'}`}>
                      <Calendar size={10} />
                      {r.date ? new Date(r.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}
                      {overdue && ' · OVERDUE'}
                      {soon && !overdue && ' · DUE SOON'}
                    </span>
                    <span className={`text-[9px] font-black uppercase px-2 py-0.5 border ${statusColor[r.cattleStatus] || 'text-slate-500 border-slate-300 bg-slate-50'}`}>
                      {r.cattleStatus}
                    </span>
                  </div>
                </div>

                {/* Cattle Name + Navigate */}
                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right hidden sm:block">
                    <p className="font-black uppercase text-xs text-slate-700">{r.cattleName}</p>
                    <p className="text-[9px] font-bold text-slate-400 uppercase">{r.cattleInternalId}</p>
                  </div>
                  <button
                    onClick={() => navigate(`/inventory/${r.cattleId}`)}
                    className="p-2 bg-slate-100 hover:bg-slate-800 hover:text-white border-2 border-slate-200 hover:border-slate-800 transition-all opacity-0 group-hover:opacity-100"
                    title="View Cattle"
                  >
                    <ArrowUpRight size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default Reminders;
