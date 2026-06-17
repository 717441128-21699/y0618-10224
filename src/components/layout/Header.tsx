import { Bell, User, Settings, HelpCircle, LogOut } from "lucide-react";

interface HeaderProps {
  title?: string;
  subtitle?: string;
}

export function Header({
  title = "光谱检索系统",
  subtitle,
}: HeaderProps) {
  return (
    <header className="h-16 bg-slate-900/80 backdrop-blur-md border-b border-slate-700/50 flex items-center justify-between px-6">
      <div className="flex flex-col">
        <h1 className="text-lg font-semibold text-white">{title}</h1>
        {subtitle && (
          <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>
        )}
      </div>

      <div className="flex items-center gap-2">
        <button className="relative w-10 h-10 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800/50 transition-all duration-200">
          <HelpCircle size={18} />
        </button>

        <button className="relative w-10 h-10 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800/50 transition-all duration-200">
          <Bell size={18} />
          <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-red-500 ring-2 ring-slate-900" />
        </button>

        <button className="w-10 h-10 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800/50 transition-all duration-200">
          <Settings size={18} />
        </button>

        <div className="w-px h-6 bg-slate-700 mx-2" />

        <div className="flex items-center gap-3 pl-1">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-brand-400 to-brand-600 flex items-center justify-center shadow-glow-sm">
              <User size={16} className="text-white" />
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-medium text-white">
                管理员
              </span>
              <span className="text-xs text-slate-400">Admin</span>
            </div>
          </div>

          <button className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-all duration-200">
            <LogOut size={16} />
          </button>
        </div>
      </div>
    </header>
  );
}
