import { useState } from "react";
import {
  Search,
  Settings2,
  BarChart3,
  GitCompare,
  Layers,
  Database,
  FileText,
  ChevronLeft,
  ChevronRight,
  Atom,
} from "lucide-react";
import { cn } from "../../lib/utils";

interface MenuItem {
  label: string;
  icon: React.ReactNode;
  href: string;
}

interface SidebarProps {
  activeItem?: string;
  onItemClick?: (href: string) => void;
}

const menuItems: MenuItem[] = [
  { label: "检索主页", icon: <Search size={20} />, href: "/" },
  { label: "预处理", icon: <Settings2 size={20} />, href: "/preprocess" },
  { label: "检索结果", icon: <BarChart3 size={20} />, href: "/results" },
  { label: "差谱运算", icon: <GitCompare size={20} />, href: "/difference" },
  { label: "多图对比", icon: <Layers size={20} />, href: "/compare" },
  { label: "数据库管理", icon: <Database size={20} />, href: "/database" },
  { label: "报告导出", icon: <FileText size={20} />, href: "/export" },
];

export function Sidebar({ activeItem = "/", onItemClick }: SidebarProps) {
  const [collapsed, setCollapsed] = useState(false);

  const handleItemClick = (href: string) => {
    if (onItemClick) {
      onItemClick(href);
    }
  };

  return (
    <aside
      className={cn(
        "relative flex flex-col bg-slate-900 border-r border-slate-700/50 transition-all duration-300 ease-in-out h-screen",
        collapsed ? "w-20" : "w-64"
      )}
    >
      <div className="flex items-center gap-3 px-4 h-16 border-b border-slate-700/50">
        <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-gradient-to-br from-brand-400 to-brand-600 flex items-center justify-center shadow-glow-sm">
          <Atom size={22} className="text-white" />
        </div>
        {!collapsed && (
          <div className="flex flex-col overflow-hidden">
            <span className="text-sm font-bold text-white whitespace-nowrap">
              SpectraMatch
            </span>
            <span className="text-xs text-slate-400 whitespace-nowrap">
              光谱检索系统
            </span>
          </div>
        )}
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {menuItems.map((item) => (
          <button
            key={item.href}
            onClick={() => handleItemClick(item.href)}
            className={cn(
              "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all duration-200",
              activeItem === item.href
                ? "text-white bg-brand-500/10 border border-brand-500/20 shadow-glow-sm"
                : "text-slate-400 hover:text-white hover:bg-slate-800/50 border border-transparent"
            )}
            title={collapsed ? item.label : undefined}
          >
            <span className="flex-shrink-0">{item.icon}</span>
            {!collapsed && (
              <span className="whitespace-nowrap truncate">{item.label}</span>
            )}
          </button>
        ))}
      </nav>

      <div className="p-3 border-t border-slate-700/50">
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/50 transition-all duration-200"
        >
          {collapsed ? (
            <ChevronRight size={18} />
          ) : (
            <>
              <ChevronLeft size={18} />
              <span className="text-sm">收起菜单</span>
            </>
          )}
        </button>
      </div>
    </aside>
  );
}
