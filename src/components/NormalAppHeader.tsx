import React from "react";
import { Menu, Mic, Terminal } from "lucide-react";
import { GuardianStatusBadge } from "./guardian/GuardianStatusBadge";

interface NormalAppHeaderProps {
  workspaceTitle: string;
  workspaceSubtitle: string;
  onOpenMobileNav: () => void;
  onOpenConsole: () => void;
  onOpenVoice: () => void;
}

export const NormalAppHeader: React.FC<NormalAppHeaderProps> = ({
  workspaceTitle,
  workspaceSubtitle,
  onOpenMobileNav,
  onOpenConsole,
  onOpenVoice,
}) => {
  return (
    <header className="sticky top-0 z-30 h-14 border-b border-[#334155] bg-[#0F172A]/95 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
      {/* Left: Mobile Drawer Toggle + Active Workspace Title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 -ml-1 rounded-lg text-slate-300 hover:text-white hover:bg-[#1E293B] border border-transparent hover:border-[#334155] transition-colors cursor-pointer shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="min-w-0">
          <h1 className="text-sm sm:text-[15px] font-semibold text-white tracking-tight truncate leading-tight">
            {workspaceTitle}
          </h1>
          <p className="text-[11px] text-slate-400 hidden sm:block truncate leading-tight mt-0.5">
            {workspaceSubtitle}
          </p>
        </div>
      </div>

      {/* Right: Clean SaaS Actions — Console, Primary Voice CTA, Guardian Status */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenConsole}
          className="h-9 px-3 rounded-lg bg-[#1E293B] hover:bg-slate-700/80 border border-[#334155] text-xs font-medium text-slate-200 flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          title="Open AI Instruction Console"
        >
          <Terminal className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span className="hidden md:inline">AI Console</span>
        </button>

        <button
          type="button"
          onClick={onOpenVoice}
          className="h-9 px-3.5 rounded-lg bg-[#6366F1] hover:bg-[#5558E6] text-white text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer shadow-sm"
          title="Speak Voice Command"
        >
          <Mic className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">Voice</span>
        </button>

        <GuardianStatusBadge />
      </div>
    </header>
  );
};
