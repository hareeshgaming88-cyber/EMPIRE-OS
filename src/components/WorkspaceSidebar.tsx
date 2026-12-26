import React from "react";
import {
  MessageSquare,
  Code2,
  Palette,
  TrendingUp,
  Film,
  Clapperboard,
  Gamepad2,
  ShieldCheck,
  Sparkles,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from "lucide-react";

export type WorkspaceKey =
  | "ai_assistant"
  | "app_builder"
  | "design_helper"
  | "trading_assistant"
  | "video_tools"
  | "video_studio"
  | "game_brain";

export interface WorkspaceNavItem {
  key: WorkspaceKey;
  label: string;
  shortLabel: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const WORKSPACE_ITEMS: WorkspaceNavItem[] = [
  {
    key: "ai_assistant",
    label: "AI Assistant",
    shortLabel: "Assistant",
    subtitle: "Chat & voice workspace",
    icon: MessageSquare,
  },
  {
    key: "app_builder",
    label: "App Builder",
    shortLabel: "Builder",
    subtitle: "HTML/JS live preview",
    icon: Code2,
  },
  {
    key: "design_helper",
    label: "Design Helper",
    shortLabel: "Design",
    subtitle: "SVG logos & banners",
    icon: Palette,
  },
  {
    key: "trading_assistant",
    label: "Trading Assistant",
    shortLabel: "Trading",
    subtitle: "Charts, risk & news",
    icon: TrendingUp,
  },
  {
    key: "video_tools",
    label: "Video Tools",
    shortLabel: "Video",
    subtitle: "Trim, SRT & scripts",
    icon: Film,
  },
  {
          key: "video_studio",
      label: "Viral Reels Studio",
    shortLabel: "AI Studio",
    subtitle: "Malayalam stories & MP4",
    icon: Clapperboard,
  },
  {
    key: "game_brain",
    label: "Game & Second Brain",
    shortLabel: "Game & Brain",
    subtitle: "Game engine & graph",
    icon: Gamepad2,
  },
];

interface WorkspaceSidebarProps {
  activeWorkspace: WorkspaceKey;
  onSelectWorkspace: (key: WorkspaceKey) => void;
  onOpenSystemHub: () => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

export const WorkspaceSidebar: React.FC<WorkspaceSidebarProps> = ({
  activeWorkspace,
  onSelectWorkspace,
  onOpenSystemHub,
  isCollapsed,
  onToggleCollapse,
  isMobileOpen,
  onCloseMobile,
}) => {
  const renderNavContent = (collapsed: boolean, mobile: boolean) => (
    <div className="flex flex-col h-full justify-between">
      <div className="flex flex-col min-h-0">
        {/* Sidebar Brand & Collapse/Close Header */}
        <div
          className={`h-14 shrink-0 border-b border-[#334155] flex items-center ${
            collapsed ? "justify-center px-2" : "justify-between px-4"
          }`}
        >
          {!collapsed && (
            <button
              type="button"
              onClick={() => {
                onSelectWorkspace("ai_assistant");
                if (mobile) onCloseMobile();
              }}
              className="flex items-center gap-2.5 text-left min-w-0 cursor-pointer focus:outline-none"
            >
              <div className="w-7 h-7 rounded-lg bg-[#6366F1] flex items-center justify-center shrink-0">
                <Sparkles className="w-3.5 h-3.5 text-white" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-white tracking-tight truncate leading-tight">
                  Empire OS
                </div>
                <div className="text-[11px] text-slate-400 truncate leading-tight">
                  Quantix Workspace
                </div>
              </div>
            </button>
          )}

          {mobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#1E293B] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#1E293B] transition-colors cursor-pointer shrink-0"
            >
              {collapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <div className={`py-4 overflow-y-auto ${collapsed ? "px-2" : "px-3"}`}>
          {!collapsed && (
            <p className="px-2.5 mb-2 text-[11px] font-medium uppercase tracking-wider text-slate-500">
              Tools
            </p>
          )}

          <nav aria-label="Primary workspace navigation" className="space-y-1">
            {WORKSPACE_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeWorkspace === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  title={collapsed ? `${item.label} — ${item.subtitle}` : undefined}
                  onClick={() => {
                    onSelectWorkspace(item.key);
                    if (mobile) onCloseMobile();
                  }}
                  className={`w-full flex items-center rounded-lg text-left transition-colors cursor-pointer ${
                    collapsed
                      ? "justify-center p-2.5"
                      : "gap-3 px-2.5 py-2"
                  } ${
                    isActive
                      ? "bg-[#6366F1]/15 text-white border border-[#6366F1]/35"
                      : "text-slate-400 hover:text-slate-100 hover:bg-[#1E293B] border border-transparent"
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? "text-[#818CF8]" : "text-slate-400"
                    }`}
                  />
                  {!collapsed && (
                    <span className="text-[13px] font-medium leading-tight truncate">
                      {item.label}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Sidebar Footer: System & Guardian */}
      <div
        className={`border-t border-[#334155] py-3 space-y-2 shrink-0 ${
          collapsed ? "px-2" : "px-3"
        }`}
      >
        <button
          type="button"
          title={collapsed ? "System & Guardian" : undefined}
          onClick={() => {
            onOpenSystemHub();
            if (mobile) onCloseMobile();
          }}
          className={`w-full flex items-center rounded-lg text-left transition-colors cursor-pointer bg-[#1E293B] hover:bg-slate-700/70 border border-[#334155] ${
            collapsed ? "justify-center p-2.5" : "gap-2.5 px-3 py-2.5"
          }`}
        >
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          {!collapsed && (
            <div className="min-w-0">
              <div className="text-xs font-medium text-slate-100 truncate leading-tight">
                System & Guardian
              </div>
              <div className="text-[11px] text-slate-400 truncate mt-0.5 leading-tight">
                Diagnostics & settings
              </div>
            </div>
          )}
        </button>

        {!collapsed && (
          <p className="px-2 text-[11px] text-slate-500 truncate">
            Free Gemini Flash · Local auto
          </p>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Collapsible Left Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 bg-[#0F172A] border-r border-[#334155] sticky top-0 h-screen transition-[width] duration-200 ${
          isCollapsed ? "w-[68px]" : "w-64"
        }`}
      >
        {renderNavContent(isCollapsed, false)}
      </aside>

      {/* Mobile / Tablet Slide-Out Navigation Drawer */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Workspace navigation"
        >
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full bg-[#0F172A] border-r border-[#334155] shadow-2xl">
            {renderNavContent(false, true)}
          </aside>
        </div>
      )}
    </>
  );
};
