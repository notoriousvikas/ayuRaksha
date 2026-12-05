import React from 'react';
import { Radio } from 'lucide-react';

interface AreaHealthMonitoringViewProps {
  onOpenAiChat?: () => void;
}

/**
 * Phase 2 placeholder — replaced with full Jagruti Community Health Hotspot Map in Phase 4.
 */
export default function AreaHealthMonitoringView(_props: AreaHealthMonitoringViewProps) {
  return (
    <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-3">
      <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
        <Radio className="w-6 h-6" />
      </div>
      <h3 className="text-base font-bold text-slate-900">
        Jagruti Community Health Monitoring
      </h3>
      <p className="text-sm text-slate-500 max-w-md mx-auto">
        Privacy-preserving area health trends and hotspot alerts will be enabled in Phase 4.
      </p>
    </div>
  );
}
