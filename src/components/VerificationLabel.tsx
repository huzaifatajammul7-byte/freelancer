import { ShieldCheck, FileCheck2, Cpu, AlertCircle } from 'lucide-react';
import type { VerificationStatus } from '../types';

export function VerificationLabel({ status }: { status: VerificationStatus }) {
  switch (status) {
    case 'Human Reviewed':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-purple-900 bg-purple-50 border border-purple-200 rounded-md whitespace-nowrap">
          <ShieldCheck className="w-3.5 h-3.5 text-purple-700 shrink-0" />
          <span>Human Reviewed</span>
        </span>
      );
    case 'Evidence Checked':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-md whitespace-nowrap">
          <FileCheck2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
          <span>Evidence Checked</span>
        </span>
      );
    case 'AI Assessed':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-neutral-900 bg-neutral-100 border border-neutral-300 rounded-md whitespace-nowrap">
          <Cpu className="w-3.5 h-3.5 text-purple-700 shrink-0" />
          <span>AI Assessed</span>
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-neutral-600 bg-neutral-50 border border-neutral-200 rounded-md whitespace-nowrap">
          <AlertCircle className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
          <span>Not Verified</span>
        </span>
      );
  }
}
