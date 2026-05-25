import AirfoilCanvas from '../components/AirfoilCanvas';
import ControlPanel from '../components/ControlPanel';
import DataPanel from '../components/DataPanel';

export default function SimulationPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-12 gap-6">
          <div className="col-span-12 lg:col-span-3">
            <ControlPanel />
          </div>

          <div className="col-span-12 lg:col-span-6">
            <div className="space-y-6">
              <AirfoilCanvas width={700} height={400} />
              
              <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700">
                <h3 className="text-sm font-semibold text-slate-300 mb-2">使用说明</h3>
                <ul className="text-xs text-slate-400 space-y-1">
                  <li>• 调整温度和水滴含量参数来模拟不同的结冰条件</li>
                  <li>• 点击"开始模拟"观察翼型前缘结冰生长过程</li>
                  <li>• 观察气动性能数据变化，了解结冰对飞行的影响</li>
                  <li>• 保存快照来记录不同实验条件下的结冰状态</li>
                </ul>
              </div>
            </div>
          </div>

          <div className="col-span-12 lg:col-span-3">
            <DataPanel />
          </div>
        </div>
      </div>
    </div>
  );
}
