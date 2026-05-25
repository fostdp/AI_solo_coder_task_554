import { Link, useLocation } from 'react-router-dom';
import { Snowflake, History } from 'lucide-react';

export default function Navbar() {
  const location = useLocation();

  return (
    <nav className="bg-slate-900/90 backdrop-blur border-b border-slate-700 px-6 py-4">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        <Link to="/" className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-cyan-400 rounded-xl flex items-center justify-center">
            <Snowflake className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">翼型结冰模拟器</h1>
            <p className="text-xs text-slate-400">Airfoil Icing Simulation</p>
          </div>
        </Link>

        <div className="flex items-center gap-2">
          <Link
            to="/"
            className={`px-4 py-2 rounded-lg font-medium transition-all ${
              location.pathname === '/'
                ? 'bg-blue-600 text-white'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            模拟实验
          </Link>
          <Link
            to="/history"
            className={`px-4 py-2 rounded-lg font-medium flex items-center gap-2 transition-all ${
              location.pathname === '/history'
                ? 'bg-blue-600 text-white'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <History size={18} />
            历史记录
          </Link>
        </div>
      </div>
    </nav>
  );
}
