import React from 'react';
import { Monitor, RotateCcw, Smartphone, Sparkles } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { usePhoneFin } from '../../services/phoneFinStore';

export const DemoBanner: React.FC = () => {
  const location = useLocation();
  const { resetDemoData } = usePhoneFin();
  const isCustomerApp = location.pathname.startsWith('/customer');

  return (
    <div className="bg-slate-900 text-slate-100 border-b border-slate-800 px-4 py-1.5 text-xs flex flex-wrap items-center justify-between gap-2 z-40">
      <div className="flex items-center gap-2">
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-400/30 font-semibold tracking-wide">
          <Sparkles className="w-3 h-3" />
          DEMO MODE
        </span>
        <span className="text-slate-300 hidden sm:inline">
          Simulated payments, notifications &amp; device-restriction workflows • Data persisted in localStorage
        </span>
      </div>
      <div className="flex items-center gap-2">
        <Link
          to="/admin/dashboard"
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded font-medium transition-colors ${
            !isCustomerApp
              ? 'bg-blue-600 text-white'
              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
          }`}
        >
          <Monitor className="w-3.5 h-3.5" />
          Admin Portal
        </Link>
        <Link
          to="/customer"
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded font-medium transition-colors ${
            isCustomerApp
              ? 'bg-blue-600 text-white'
              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
          }`}
        >
          <Smartphone className="w-3.5 h-3.5" />
          Customer App
        </Link>
        <button
          type="button"
          onClick={() => {
            if (window.confirm('Reset all demo data back to initial seeded records?')) {
              resetDemoData();
            }
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white transition-colors"
          title="Reset Demo Data"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span className="hidden md:inline">Reset Data</span>
        </button>
      </div>
    </div>
  );
};
