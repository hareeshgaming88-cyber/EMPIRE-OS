import React from "react";
import { 
  Home, 
  MessageSquare, 
  Hexagon, 
  LayoutGrid, 
  Settings,
  Sparkles,
} from "lucide-react";

export type NormalTabKey = "home" | "studio" | "chat" | "brain" | "tools" | "settings";

interface NormalAppBottomNavProps {
  activeTab: NormalTabKey;
  onSelectTab: (tab: NormalTabKey) => void;
  activeToolName?: string | null;
}

export const NormalAppBottomNav: React.FC<NormalAppBottomNavProps> = ({
  activeTab,
  onSelectTab,
  activeToolName,
}) => {
  const navItems: { key: NormalTabKey; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { key: "home", label: "Home", icon: Home },
    { key: "studio", label: "Studio", icon: Sparkles },
    { key: "chat", label: "Chat", icon: MessageSquare },
    { key: "brain", label: "Brain", icon: Hexagon },
    { key: "tools", label: activeToolName ? "Tool" : "Tools", icon: LayoutGrid },
    { key: "settings", label: "Settings", icon: Settings },
  ];

  return (
    <nav 
      className="sm:hidden fixed bottom-3 left-3 right-3 z-40 max-w-md mx-auto vision-floating-glass rounded-2xl px-2 py-1.5 flex items-center justify-around shadow-[0_20px_50px_rgba(0,0,0,0.8),0_0_30px_rgba(168,85,247,0.25)]"
      aria-label="Vision Pro Mobile Bottom Navigation"
    >
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive = activeTab === item.key;
        return (
          <button
            key={item.key}
            onClick={() => onSelectTab(item.key)}
            className={`relative flex flex-col items-center justify-center py-1.5 px-3 rounded-xl min-w-[58px] min-h-[46px] transition-all duration-300 touch-manipulation active:scale-95 ${
              isActive
                ? "text-cyan-300 font-bold"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            {/* Liquid active pill backdrop */}
            {isActive && (
              <span className="absolute inset-0 rounded-xl bg-gradient-to-b from-purple-500/25 via-cyan-500/15 to-transparent border border-white/25 shadow-[0_0_15px_rgba(0,245,255,0.35)] -z-0" />
            )}

            <div className="relative z-10">
              <Icon className={`w-5 h-5 transition-transform duration-300 ${isActive ? "text-cyan-300 stroke-[2.5] scale-110 drop-shadow-[0_0_8px_rgba(0,245,255,0.8)]" : "stroke-[1.8]"}`} />
              {isActive && (
                <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-cyan-400 shadow-[0_0_10px_#00F5FF] animate-pulse" />
              )}
            </div>
            <span className={`relative z-10 text-[10px] mt-0.5 tracking-tight font-tech-label ${isActive ? "text-cyan-200 font-bold" : "text-slate-400"}`}>
              {item.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
};
