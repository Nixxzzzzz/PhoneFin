import React from 'react';
import { CheckCircle2, Download, Printer } from 'lucide-react';
import type { Customer, Payment, SmartphoneProduct } from '../../types';
import { formatDate, formatINR } from '../../utils/formatters';
import { Modal } from './Modal';
import { StatusBadge } from './StatusBadge';

interface ReceiptModalProps {
  payment: Payment | null;
  customer?: Customer;
  product?: SmartphoneProduct;
  onClose: () => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({
  payment,
  customer,
  product,
  onClose,
}) => {
  if (!payment) return null;

  const handleDownloadTextReceipt = () => {
    const lines = [
      '============================================',
      '       PHONEFIN RETAIL & EMI RECEIPT        ',
      '         (SIMULATED DEMO RECEIPT)           ',
      '============================================',
      `Receipt No    : ${payment.receiptNumber}`,
      `Payment ID    : ${payment.id}`,
      `Date          : ${formatDate(payment.paymentDate)}`,
      `Customer      : ${customer?.fullName ?? payment.customerId}`,
      `Mobile        : ${customer?.mobile ?? '—'}`,
      `Contract / Sale: ${payment.contractId ?? payment.saleId}`,
      product ? `Device        : ${product.brand} ${product.modelName}` : '',
      `Amount Paid   : ${formatINR(payment.amount)}`,
      `Payment Method: ${payment.method}`,
      `Reference No  : ${payment.referenceNo}`,
      `Status        : ${payment.verificationStatus}`,
      payment.notes ? `Notes         : ${payment.notes}` : '',
      '============================================',
      'Note: This is a simulated prototype receipt.',
    ]
      .filter(Boolean)
      .join('\n');

    const blob = new Blob([lines], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${payment.receiptNumber}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <Modal
      open={Boolean(payment)}
      onClose={onClose}
      title="Payment Receipt"
      subtitle={`Receipt #${payment.receiptNumber} • Demo Mode`}
      maxWidthClass="max-w-md"
    >
      <div className="space-y-4">
        <div className="flex flex-col items-center text-center py-4 bg-slate-50 rounded-xl border border-slate-200">
          <CheckCircle2 className="w-10 h-10 text-emerald-600 mb-2" />
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Amount Paid
          </p>
          <p className="text-2xl font-bold text-slate-900 mt-0.5">
            {formatINR(payment.amount)}
          </p>
          <div className="mt-2">
            <StatusBadge status={payment.verificationStatus} />
          </div>
        </div>

        <div className="divide-y divide-slate-100 text-sm border border-slate-200 rounded-xl px-4">
          <div className="py-2.5 flex justify-between">
            <span className="text-slate-500">Receipt Number</span>
            <span className="font-mono font-medium text-slate-900">{payment.receiptNumber}</span>
          </div>
          <div className="py-2.5 flex justify-between">
            <span className="text-slate-500">Payment Date</span>
            <span className="font-medium text-slate-900">{formatDate(payment.paymentDate)}</span>
          </div>
          <div className="py-2.5 flex justify-between">
            <span className="text-slate-500">Customer</span>
            <span className="font-medium text-slate-900">{customer?.fullName ?? payment.customerId}</span>
          </div>
          {product && (
            <div className="py-2.5 flex justify-between">
              <span className="text-slate-500">Device</span>
              <span className="font-medium text-slate-900">
                {product.brand} {product.modelName}
              </span>
            </div>
          )}
          <div className="py-2.5 flex justify-between">
            <span className="text-slate-500">Contract / Sale</span>
            <span className="font-mono text-slate-900">{payment.contractId ?? payment.saleId}</span>
          </div>
          <div className="py-2.5 flex justify-between">
            <span className="text-slate-500">Method</span>
            <span className="font-medium text-slate-900">{payment.method}</span>
          </div>
          <div className="py-2.5 flex justify-between">
            <span className="text-slate-500">Reference No</span>
            <span className="font-mono text-slate-900">{payment.referenceNo}</span>
          </div>
        </div>

        <p className="text-[11px] text-slate-500 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          DEMO MODE: This is a simulated payment receipt generated for prototype demonstration. No real payment gateway transaction occurred.
        </p>

        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={handleDownloadTextReceipt}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-blue-900 text-white text-sm font-medium hover:bg-blue-800 transition-colors"
          >
            <Download className="w-4 h-4" />
            Download Receipt
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 transition-colors"
          >
            <Printer className="w-4 h-4" />
            Print
          </button>
        </div>
      </div>
    </Modal>
  );
};
