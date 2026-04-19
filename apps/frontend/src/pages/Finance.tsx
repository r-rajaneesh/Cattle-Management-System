import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { API_URL } from '../config';
import { 
  DollarSign as RupeeSign, 
  ArrowUpRight, 
  ArrowDownLeft, 
  PieChart, 
  Table,
  Plus,
  TrendingUp
} from 'lucide-react';

const Finance: React.FC = () => {
  const [transactions, setTransactions] = useState<any[]>([]);
  const [summary, setSummary] = useState({
    income: 0,
    expenses: 0,
    profit: 0
  });

  useEffect(() => {
    // In a real scenario, we'd fetch transactions from a dedicated endpoint
    // For now, we clear the static mocks to provide a clean state for the user
    // We could also calculate summary from the cattle finance records if needed
  }, []);

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center bg-white p-8 border-b-4 border-slate-200">
        <div>
          <h1 className="text-4xl font-black uppercase text-slate-800">Financial Tracking</h1>
          <p className="text-sm font-bold text-slate-500 uppercase mt-1 tracking-widest">Farm-wide income and expenditure logs</p>
        </div>
        <button className="btn-primary flex items-center gap-2 px-6">
          <Plus size={20} /> Add Transaction
        </button>
      </div>

      <div className="grid grid-cols-12 gap-6">
        {/* Quick Stats */}
        <div className="col-span-12 lg:col-span-4 bento-card border-green-600 bg-green-50/20">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-black uppercase text-green-700 flex items-center gap-2 italic">
               <ArrowUpRight size={20} /> Total Income
            </h2>
          </div>
          <div className="text-4xl font-black text-slate-800">₹{summary.income.toLocaleString()}</div>
          <div className="text-[10px] font-black text-slate-400 uppercase mt-2 tracking-widest">MTD Basis</div>
        </div>

        <div className="col-span-12 lg:col-span-4 bento-card border-red-600 bg-red-50/20">
          <div className="flex items-center justify-between mb-4">
             <h2 className="font-black uppercase text-red-700 flex items-center gap-2 italic">
                <ArrowDownLeft size={20} /> Total Expenses
             </h2>
          </div>
          <div className="text-4xl font-black text-slate-800">₹{summary.expenses.toLocaleString()}</div>
          <div className="text-[10px] font-black text-slate-400 uppercase mt-2 tracking-widest">MTD Basis</div>
        </div>

        <div className="col-span-12 lg:col-span-4 bento-card bg-white border-4 border-indigo-600 shadow-xl overflow-hidden relative">
          <div className="absolute -right-4 -top-4 opacity-5 text-indigo-600">
             <TrendingUp size={120} />
          </div>
          <div className="relative z-10">
            <div className="text-[10px] font-black uppercase text-indigo-400 mb-2 tracking-widest italic">Net Profit</div>
            <div className="text-5xl font-black italic text-indigo-600 tracking-tighter">₹{summary.profit.toLocaleString()}</div>
            <div className="mt-4 flex items-center gap-2 text-indigo-500 text-xs font-black uppercase bg-indigo-50 w-fit px-3 py-1 border border-indigo-100">
               <TrendingUp size={14} /> Tracking in real-time
            </div>
          </div>
        </div>

        {/* Transaction Table Bento */}
        <div className="col-span-12 lg:col-span-8 bento-card border-slate-200">
          <div className="flex items-center justify-between mb-6 pb-2 border-b-2 border-slate-50">
             <h2 className="font-black uppercase flex items-center gap-2 text-slate-700">
                <Table size={20} /> Recent Transactions
             </h2>
             <button className="text-xs font-black text-blue-600 underline uppercase tracking-widest">Export CSV</button>
          </div>
          
          <div className="w-full overflow-x-auto">
            {transactions.length > 0 ? (
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b-4 border-slate-200 text-slate-600 text-[10px] font-black uppercase tracking-widest">
                    <th className="p-4 text-left">Date</th>
                    <th className="p-4 text-left">Description</th>
                    <th className="p-4 text-right">Amount</th>
                    <th className="p-4 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="text-sm">
                  {transactions.map((tx) => (
                    <tr key={tx.id} className="border-b-2 border-slate-100 hover:bg-slate-50 transition-colors">
                      <td className="p-3 text-slate-500 font-bold font-mono">{tx.date}</td>
                      <td className="p-3 text-slate-700 font-bold">{tx.desc}</td>
                      <td className="p-3 text-right font-black text-slate-800">
                         ₹{tx.amount.toLocaleString()}
                      </td>
                      <td className="p-3 text-center">
                         <span className="text-[9px] font-black border border-slate-300 px-2 py-px uppercase text-slate-500">{tx.status}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="py-20 flex flex-col items-center justify-center text-slate-300 gap-4 border-2 border-dashed border-slate-50">
                 <RupeeSign size={48} />
                 <span className="font-black uppercase text-xs tracking-widest">No transactions logged yet</span>
              </div>
            )}
          </div>
        </div>

        {/* Allocation Bento */}
        <div className="col-span-12 lg:col-span-4 bento-card flex flex-col items-center justify-center text-center p-12">
           <PieChart className="text-slate-100 mb-4" size={120} />
           <h3 className="font-black uppercase text-slate-400 text-xs tracking-widest">Expense Allocation</h3>
           <p className="mt-4 italic text-slate-400 text-sm">
              Data will populate as livestock transactions are registered.
           </p>
        </div>
      </div>
    </div>
  );
};

export default Finance;
