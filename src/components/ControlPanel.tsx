import { useState, useEffect, useRef } from 'react';
import { Play, Pause, RotateCcw, Save } from 'lucide-react';
import { useSimulationStore } from '../store/useSimulationStore';

export default function ControlPanel() {
  const {
    isRunning,
    params,
    setIsRunning,
    setTemperature,
    setWaterContent,
    updateSimulation,
    resetSimulation,
    saveSnapshot,
  } = useSimulationStore();

  const [snapshotName, setSnapshotName] = useState('');
  const [showSaveModal, setShowSaveModal] = useState(false);
  const animationRef = useRef<number>();
  const lastTimeRef = useRef<number>(Date.now());

  useEffect(() => {
    if (isRunning) {
      const animate = () => {
        const now = Date.now();
        const deltaTime = (now - lastTimeRef.current) / 1000;
        lastTimeRef.current = now;

        updateSimulation(deltaTime * 10);
        animationRef.current = requestAnimationFrame(animate);
      };

      lastTimeRef.current = Date.now();
      animationRef.current = requestAnimationFrame(animate);
    }

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [isRunning, updateSimulation]);

  const handleSaveSnapshot = async () => {
    if (!snapshotName.trim()) return;

    const success = await saveSnapshot(snapshotName);
    if (success) {
      setSnapshotName('');
      setShowSaveModal(false);
    }
  };

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="bg-slate-800/90 backdrop-blur rounded-xl p-6 shadow-xl border border-slate-700">
      <h2 className="text-lg font-semibold text-white mb-6 flex items-center gap-2">
        <span className="w-2 h-2 bg-blue-500 rounded-full"></span>
        参数控制
      </h2>

      <div className="mb-6 p-4 bg-slate-900/50 rounded-lg">
        <div className="text-sm text-slate-400 mb-1">模拟时间</div>
        <div className="text-2xl font-mono font-bold text-blue-400">
          {formatTime(params.time)}
        </div>
      </div>

      <div className="space-y-6">
        <div>
          <div className="flex justify-between items-center mb-2">
            <label className="text-sm font-medium text-slate-300">温度</label>
            <span className="text-sm font-mono text-blue-400 bg-slate-700/50 px-2 py-1 rounded">
              {params.temperature}°C
            </span>
          </div>
          <input
            type="range"
            min="-20"
            max="0"
            value={params.temperature}
            onChange={(e) => setTemperature(Number(e.target.value))}
            className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer slider"
            disabled={isRunning}
          />
          <div className="flex justify-between text-xs text-slate-500 mt-1">
            <span>-20°C</span>
            <span>0°C</span>
          </div>
        </div>

        <div>
          <div className="flex justify-between items-center mb-2">
            <label className="text-sm font-medium text-slate-300">过冷水滴含量</label>
            <span className="text-sm font-mono text-cyan-400 bg-slate-700/50 px-2 py-1 rounded">
              {params.waterContent}%
            </span>
          </div>
          <input
            type="range"
            min="0"
            max="100"
            value={params.waterContent}
            onChange={(e) => setWaterContent(Number(e.target.value))}
            className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer slider"
            disabled={isRunning}
          />
          <div className="flex justify-between text-xs text-slate-500 mt-1">
            <span>0%</span>
            <span>100%</span>
          </div>
        </div>
      </div>

      <div className="mt-8 space-y-3">
        <button
          onClick={() => setIsRunning(!isRunning)}
          className={`w-full py-3 px-4 rounded-lg font-medium flex items-center justify-center gap-2 transition-all ${
            isRunning
              ? 'bg-amber-600 hover:bg-amber-700 text-white'
              : 'bg-blue-600 hover:bg-blue-700 text-white'
          }`}
        >
          {isRunning ? <Pause size={20} /> : <Play size={20} />}
          {isRunning ? '暂停模拟' : '开始模拟'}
        </button>

        <button
          onClick={resetSimulation}
          className="w-full py-3 px-4 rounded-lg font-medium flex items-center justify-center gap-2 bg-slate-700 hover:bg-slate-600 text-slate-200 transition-all"
        >
          <RotateCcw size={20} />
          重置模拟
        </button>

        <button
          onClick={() => setShowSaveModal(true)}
          className="w-full py-3 px-4 rounded-lg font-medium flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white transition-all"
        >
          <Save size={20} />
          保存快照
        </button>
      </div>

      {showSaveModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-slate-800 rounded-xl p-6 w-96 shadow-2xl border border-slate-700">
            <h3 className="text-lg font-semibold text-white mb-4">保存快照</h3>
            <input
              type="text"
              value={snapshotName}
              onChange={(e) => setSnapshotName(e.target.value)}
              placeholder="输入快照名称..."
              className="w-full px-4 py-3 bg-slate-900 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 mb-4"
              autoFocus
            />
            <div className="flex gap-3">
              <button
                onClick={() => setShowSaveModal(false)}
                className="flex-1 py-2 px-4 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-200 transition-all"
              >
                取消
              </button>
              <button
                onClick={handleSaveSnapshot}
                className="flex-1 py-2 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-all"
              >
                保存
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        .slider::-webkit-slider-thumb {
          appearance: none;
          width: 18px;
          height: 18px;
          border-radius: 50%;
          background: #3b82f6;
          cursor: pointer;
          box-shadow: 0 0 10px rgba(59, 130, 246, 0.5);
        }
        .slider:disabled::-webkit-slider-thumb {
          background: #64748b;
          box-shadow: none;
          cursor: not-allowed;
        }
      `}</style>
    </div>
  );
}
