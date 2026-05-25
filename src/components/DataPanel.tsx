import { TrendingDown, TrendingUp } from 'lucide-react';
import { useSimulationStore } from '../store/useSimulationStore';

export default function DataPanel() {
  const { performance } = useSimulationStore();

  const getIceTypeName = (type: string) => {
    return type === 'rime' ? '霜冰' : '明冰';
  };

  const getIceTypeColor = (type: string) => {
    return type === 'rime' ? 'text-blue-300' : 'text-cyan-400';
  };

  const getIceTypeBg = (type: string) => {
    return type === 'rime' ? 'bg-blue-500/20' : 'bg-cyan-500/20';
  };

  return (
    <div className="bg-slate-800/90 backdrop-blur rounded-xl p-6 shadow-xl border border-slate-700">
      <h2 className="text-lg font-semibold text-white mb-6 flex items-center gap-2">
        <span className="w-2 h-2 bg-emerald-500 rounded-full"></span>
        气动性能数据
      </h2>

      <div className={`mb-6 p-4 rounded-lg ${getIceTypeBg(performance.iceType)} border border-white/10`}>
        <div className="text-sm text-slate-400 mb-1">当前结冰类型</div>
        <div className={`text-2xl font-bold ${getIceTypeColor(performance.iceType)}`}>
          {getIceTypeName(performance.iceType)}
        </div>
      </div>

      <div className="space-y-4">
        <div className="p-4 bg-slate-900/50 rounded-lg">
          <div className="flex justify-between items-center mb-2">
            <span className="text-sm text-slate-400">结冰厚度</span>
            <span className="text-xs text-slate-500">mm</span>
          </div>
          <div className="text-2xl font-mono font-bold text-white">
            {performance.iceThickness.toFixed(2)}
          </div>
          <div className="mt-2 h-2 bg-slate-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-blue-500 to-cyan-400 transition-all duration-300"
              style={{ width: `${Math.min(performance.iceThickness * 10, 100)}%` }}
            />
          </div>
        </div>

        <div className="p-4 bg-slate-900/50 rounded-lg">
          <div className="flex justify-between items-center mb-2">
            <span className="text-sm text-slate-400">升力系数 (Cl)</span>
            <TrendingDown className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-mono font-bold text-amber-400">
            {performance.liftCoefficient.toFixed(3)}
          </div>
          <div className="mt-2 h-2 bg-slate-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-amber-500 to-orange-400 transition-all duration-300"
              style={{ width: `${(performance.liftCoefficient / 0.85) * 100}%` }}
            />
          </div>
        </div>

        <div className="p-4 bg-slate-900/50 rounded-lg">
          <div className="flex justify-between items-center mb-2">
            <span className="text-sm text-slate-400">阻力系数 (Cd)</span>
            <TrendingUp className="w-4 h-4 text-red-400" />
          </div>
          <div className="text-2xl font-mono font-bold text-red-400">
            {performance.dragCoefficient.toFixed(4)}
          </div>
          <div className="mt-2 h-2 bg-slate-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-red-500 to-rose-400 transition-all duration-300"
              style={{ width: `${Math.min(performance.dragCoefficient / 0.15 * 100, 100)}%` }}
            />
          </div>
        </div>

        <div className="p-4 bg-slate-900/50 rounded-lg border border-emerald-500/30">
          <div className="flex justify-between items-center mb-2">
            <span className="text-sm text-slate-400">升阻比 (L/D)</span>
            <span className="text-xs text-emerald-400">关键指标</span>
          </div>
          <div className="text-3xl font-mono font-bold text-emerald-400">
            {performance.liftDragRatio.toFixed(1)}
          </div>
          <div className="mt-2 h-2 bg-slate-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-emerald-500 to-green-400 transition-all duration-300"
              style={{ width: `${Math.min(performance.liftDragRatio / 60 * 100, 100)}%` }}
            />
          </div>
        </div>
      </div>

      <div className="mt-6 p-4 bg-slate-900/80 rounded-lg border border-slate-700">
        <div className="text-xs text-slate-500 mb-2">影响说明</div>
        <p className="text-xs text-slate-400 leading-relaxed">
          {performance.iceType === 'rime'
            ? '霜冰通常形成于低温环境下，表面相对光滑，对气动性能影响较小。'
            : '明冰通常形成于较高温度环境下，表面凹凸不平，会显著增加阻力并降低升力。'}
        </p>
      </div>
    </div>
  );
}
