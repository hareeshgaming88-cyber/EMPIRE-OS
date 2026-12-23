import React, { useState } from "react";
import { Code2, Palette, TrendingUp, Film } from "lucide-react";
import { AppBuilderTab } from "./studio/AppBuilderTab";
import { DesignHelperTab } from "./studio/DesignHelperTab";
import { TradingAssistantTab } from "./studio/TradingAssistantTab";
import { VideoToolsTab } from "./studio/VideoToolsTab";
import { useGuardian } from "../guardian/GuardianContext";

export type StudioToolKey = "app_builder" | "design_helper" | "trading_assistant" | "video_tools";

interface StudioNavItem {
  key: StudioToolKey;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}

const STUDIO_NAV: StudioNavItem[] = [
  {
    key: "app_builder",
    label: "App Builder",
    subtitle: "Single-file HTML & live preview",
    icon: Code2,
  },
  {
    key: "design_helper",
    label: "Design Helper",
    subtitle: "SVG logos, banners & palettes",
    icon: Palette,
  },
  {
    key: "trading_assistant",
    label: "Trading Assistant",
    subtitle: "Charts, risk math & live news",
    icon: TrendingUp,
  },
  {
    key: "video_tools",
    label: "Video Tools",
    subtitle: "Trim, SRT subtitles & scripts",
    icon: Film,
  },
];

interface AllInOneDashboardProps {
  initialTool?: StudioToolKey;
}

export const AllInOneDashboard: React.FC<AllInOneDashboardProps> = ({
  initialTool = "app_builder",
}) => {
  const [activeTool, setActiveTool] = useState<StudioToolKey>(initialTool);
  const { moduleReloadKeys } = useGuardian();

  return (
    <div className="w-full rounded-2xl bg-[#0b0f19] border border-slate-800/90 overflow-hidden">
      <div className="flex flex-col lg:flex-row min-h-[720px]">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex lg:flex-col lg:w-64 shrink-0 border-r border-slate-800 bg-slate-950/60 p-4 justify-between">
          <div className="space-y-6">
            <div className="px-2">
              <h1 className="text-base font-semibold text-white tracking-tight">
                AI Studio Dashboard
              </h1>
              <p className="text-xs text-slate-400 mt-1">
                All four creative & analytical tools powered by free Gemini Flash.
              </p>
            </div>

            <nav aria-label="AI Studio tools" className="space-y-1">
              {STUDIO_NAV.map((item) => {
                const Icon = item.icon;
                const isActive = activeTool === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setActiveTool(item.key)}
                    className={`w-full flex items-start gap-3 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                      isActive
                        ? "bg-slate-800/90 text-white"
                        : "text-slate-400 hover:text-slate-100 hover:bg-slate-900"
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 mt-0.5 shrink-0 ${
                        isActive ? "text-sky-400" : "text-slate-500"
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-medium leading-tight whitespace-nowrap truncate">
                        {item.label}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                        {item.subtitle}
                      </div>
                    </div>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="px-2 pt-4 border-t border-slate-800/80 text-xs text-slate-500 space-y-1">
            <div className="font-mono text-[11px] text-slate-400">Engine: gemini-3.5-flash-lite</div>
            <p className="text-[11px] leading-relaxed">
              Runs server-side on free-tier Gemini Flash with automatic fallback to Gemini Helium.
            </p>
          </div>
        </aside>

        {/* Mobile / Tablet Top Tab Bar */}
        <div className="lg:hidden border-b border-slate-800 bg-slate-950/70 px-3 py-2.5 overflow-x-auto">
          <nav aria-label="AI Studio tools" className="flex items-center gap-1.5 min-w-max">
            {STUDIO_NAV.map((item) => {
              const Icon = item.icon;
              const isActive = activeTool === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveTool(item.key)}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? "bg-slate-800 text-sky-300"
                      : "text-slate-400 hover:text-slate-100 hover:bg-slate-900"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Main Active Tool Viewport */}
        <section className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 bg-[#0b0f19]">
          {activeTool === "app_builder" && (
            <AppBuilderTab key={`app_builder-${moduleReloadKeys.app_builder || 0}`} />
          )}
          {activeTool === "design_helper" && (
            <DesignHelperTab key={`design_helper-${moduleReloadKeys.design_helper || 0}`} />
          )}
          {activeTool === "trading_assistant" && (
            <TradingAssistantTab key={`trading_assistant-${moduleReloadKeys.trading_assistant || 0}`} />
          )}
          {activeTool === "video_tools" && (
            <VideoToolsTab key={`video_tools-${moduleReloadKeys.video_tools || 0}`} />
          )}
        </section>
      </div>
    </div>
  );
};
