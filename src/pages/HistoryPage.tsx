import { useEffect, useState } from 'react';
import { Trash2, Calendar, Thermometer, Droplets, Clock } from 'lucide-react';
import { IceSnapshot } from '../../shared/types';
import { useSimulationStore } from '../store/useSimulationStore';

export default function HistoryPage() {
  const { snapshots, loadSnapshots, deleteSnapshot } = useSimulationStore();
  const [selectedSnapshot, setSelectedSnapshot] = useState<IceSnapshot | null>(null);

  useEffect(() => {
    loadSnapshots();
  }, [loadSnapshots]);

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getIceTypeName = (type: string) => {
    return type === 'rime' ? '霜冰' : '明冰';
  };

  const handleDelete = async (id: number) => {
    await deleteSnapshot(id);
    if (selectedSnapshot?.id === id) {
      setSelectedSnapshot(null);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-12 gap-6">
          <div className="col-span-12 lg:col-span-8">
            <div className="bg-slate-800/90 backdrop-blur rounded-xl p-6 shadow-xl border border-slate-700">
              <h2 className="text-lg font-semibold text-white mb-6 flex items-center gap-2">
                <span className="w-2 h-2 bg-cyan-500 rounded-full"></span>
                快照历史记录
              </h2>

              {snapshots.length === 0 ? (
                <div className="text-center py-12">
                  <div className="w-16 h-16 bg-slate-700/50 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Calendar className="w-8 h-8 text-slate-500" />
                  </div>
                  <p className="text-slate-400">暂无快照记录</p>
                  <p className="text-sm text-slate-500 mt-1">在模拟页面保存您的第一个快照</p>
                </div>
              ) : (
                <div className="space-y-3 max-h-[600px] overflow-y-auto pr-2">
                  {snapshots.map((snapshot) => (
                    <div
                      key={snapshot.id}
                      onClick={() => setSelectedSnapshot(snapshot)}
                      className={`p-4 rounded-lg cursor-pointer transition-all border ${
                        selectedSnapshot?.id === snapshot.id
                          ? 'bg-blue-500/20 border-blue-500/50'
                          : 'bg-slate-900/50 border-slate-700 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <h3 className="font-medium text-white">{snapshot.name}</h3>
                          <p className="text-xs text-slate-500 mt-1">
                            {formatDate(snapshot.createdAt)}
                          </p>
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(snapshot.id!);
                          }}
                          className="p-2 text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded transition-all"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>

                      <div className="grid grid-cols-4 gap-3 mt-3">
                        <div className="text-center">
                          <div className="flex items-center justify-center gap-1 text-slate-500 mb-1">
                            <Thermometer size={12} />
                          </div>
                          <span className="text-sm font-mono text-blue-400">
                            {snapshot.params.temperature}°C
                          </span>
                        </div>
                        <div className="text-center">
                          <div className="flex items-center justify-center gap-1 text-slate-500 mb-1">
                            <Droplets size={12} />
                          </div>
                          <span className="text-sm font-mono text-cyan-400">
                            {snapshot.params.waterContent}%
                          </span>
                        </div>
                        <div className="text-center">
                          <div className="flex items-center justify-center gap-1 text-slate-500 mb-1">
                            <Clock size={12} />
                          </div>
                          <span className="text-sm font-mono text-amber-400">
                            {Math.floor(snapshot.params.time)}s
                          </span>
                        </div>
                        <div className="text-center">
                          <span className="text-xs text-slate-500 mb-1 block">类型</span>
                          <span className={`text-sm font-medium ${
                            snapshot.performance.iceType === 'rime' ? 'text-blue-300' : 'text-cyan-400'
                          }`}>
                            {getIceTypeName(snapshot.performance.iceType)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="col-span-12 lg:col-span-4">
            <div className="bg-slate-800/90 backdrop-blur rounded-xl p-6 shadow-xl border border-slate-700">
              <h2 className="text-lg font-semibold text-white mb-6 flex items-center gap-2">
                <span className="w-2 h-2 bg-emerald-500 rounded-full"></span>
                快照详情
              </h2>

              {selectedSnapshot ? (
                <div className="space-y-4">
                  <div className="p-4 bg-slate-900/50 rounded-lg">
                    <div className="text-sm text-slate-400 mb-1">实验名称</div>
                    <div className="text-lg font-medium text-white">{selectedSnapshot.name}</div>
                  </div>

                  <div className="p-4 bg-slate-900/50 rounded-lg">
                    <div className="text-sm text-slate-400 mb-3">实验参数</div>
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span className="text-slate-400">温度</span>
                        <span className="font-mono text-blue-400">{selectedSnapshot.params.temperature}°C</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">水滴含量</span>
                        <span className="font-mono text-cyan-400">{selectedSnapshot.params.waterContent}%</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">模拟时间</span>
                        <span className="font-mono text-amber-400">{Math.floor(selectedSnapshot.params.time)}s</span>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 bg-slate-900/50 rounded-lg">
                    <div className="text-sm text-slate-400 mb-3">气动性能</div>
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span className="text-slate-400">结冰类型</span>
                        <span className={`font-medium ${
                          selectedSnapshot.performance.iceType === 'rime' ? 'text-blue-300' : 'text-cyan-400'
                        }`}>
                          {getIceTypeName(selectedSnapshot.performance.iceType)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">结冰厚度</span>
                        <span className="font-mono text-white">{selectedSnapshot.performance.iceThickness.toFixed(2)} mm</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">升力系数</span>
                        <span className="font-mono text-amber-400">{selectedSnapshot.performance.liftCoefficient.toFixed(3)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">阻力系数</span>
                        <span className="font-mono text-red-400">{selectedSnapshot.performance.dragCoefficient.toFixed(4)}</span>
                      </div>
                      <div className="flex justify-between border-t border-slate-700 pt-2 mt-2">
                        <span className="text-slate-300 font-medium">升阻比</span>
                        <span className="font-mono text-emerald-400 font-bold">{selectedSnapshot.performance.liftDragRatio.toFixed(1)}</span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-center py-12">
                  <div className="w-16 h-16 bg-slate-700/50 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Calendar className="w-8 h-8 text-slate-500" />
                  </div>
                  <p className="text-slate-400">选择一个快照查看详情</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
