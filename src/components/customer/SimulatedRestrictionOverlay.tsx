import React from 'react';
import { CreditCard, PhoneCall, ShieldAlert, Siren, X } from 'lucide-react';
import { formatINR } from '../../utils/formatters';

interface SimulatedRestrictionOverlayProps {
  open: boolean;
  deviceModel: string;
  contractId: string;
  overdueAmount: number;
  onPayNow: () => void;
  onDismissPreview: () => void;
}

export const SimulatedRestrictionOverlay: React.FC<SimulatedRestrictionOverlayProps> = ({
  open,
  deviceModel,
  contractId,
  overdueAmount,
  onPayNow,
  onDismissPreview,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/95 text-white flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-slate-900 border border-slate-700 rounded-3xl p-6 shadow-2xl space-y-5 relative">
        <button
          type="button"
          onClick={onDismissPreview}
          className="absolute top-4 right-4 p-1.5 rounded-full bg-slate-800 text-slate-300 hover:text-white"
          title="Exit Demo Overlay"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Clear Demonstration Notice */}
        <div className="bg-amber-500/20 border border-amber-400/40 rounded-xl px-3 py-2 text-[11px] text-amber-200 font-semibold text-center uppercase tracking-wide">
          Demonstration Screen — Not a Real Device Lock
        </div>

        <div className="text-center space-y-2 pt-1">
          <div className="w-14 h-14 rounded-2xl bg-rose-500/20 border border-rose-500/40 text-rose-400 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <h2 className="text-lg font-bold">EMI Payment Overdue</h2>
          <p className="text-xs text-slate-300 leading-relaxed">
            Your device finance account for <strong>{deviceModel}</strong> ({contractId}) has
            entered <strong>Simulated Restriction</strong> mode following formal overdue notices.
          </p>
        </div>

        <div className="bg-slate-800/80 border border-slate-700 rounded-2xl p-4 text-center">
          <p className="text-[11px] text-slate-400 uppercase tracking-wider">Overdue Amount</p>
          <p className="text-2xl font-bold text-white mt-0.5">{formatINR(overdueAmount)}</p>
        </div>

        <button
          type="button"
          onClick={onPayNow}
          className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
        >
          <CreditCard className="w-4 h-4" />
          Pay Overdue EMI Now (Simulated)
        </button>

        {/* Protected Essential Functions */}
        <div className="pt-2 border-t border-slate-800 space-y-2">
          <p className="text-[11px] text-slate-400 text-center">
            Essential Functions Always Protected:
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => alert('DEMO: Emergency SOS (112) remains fully accessible.')}
              className="py-2.5 px-3 rounded-xl bg-rose-950/70 border border-rose-700/60 text-rose-200 text-xs font-medium flex items-center justify-center gap-1.5"
            >
              <Siren className="w-3.5 h-3.5" />
              Emergency SOS
            </button>
            <button
              type="button"
              onClick={() => alert('DEMO: Incoming calls & essential SMS remain active.')}
              className="py-2.5 px-3 rounded-xl bg-slate-800 border border-slate-700 text-slate-200 text-xs font-medium flex items-center justify-center gap-1.5"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              Incoming Calls
            </button>
          </div>
          <p className="text-[10px] text-slate-500 text-center">
            Personal contacts, photos &amp; call logs are never accessed by PhoneFin.
          </p>
        </div>
      </div>
    </div>
  );
};
