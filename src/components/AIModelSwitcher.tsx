import React, { useCallback, useEffect, useState } from "react";
import { Cpu } from "lucide-react";

interface CatalogModel {
  id: string;
  provider: string;
  providerLabel: string;
  model: string;
  label: string;
  tier: string;
  configured: boolean;
  notes: string;
}

interface CatalogProvider {
  id: string;
  label: string;
  configured: boolean;
  models: CatalogModel[];
}

interface ModelCatalog {
  active: { provider: string; model: string };
  failover?: { enabled: boolean; target: string; trigger: string };
  providers: CatalogProvider[];
  models: CatalogModel[];
}

interface AIModelSwitcherProps {
  className?: string;
  compact?: boolean;
  onChanged?: (selection: { provider: string; model: string }) => void;
}

const SETTINGS_STORAGE_KEY = "empire_os_settings_v1";

function cacheSelection(selection: { provider: string; model: string }) {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    const current = raw ? JSON.parse(raw) : {};
    const next = {
      ...(current && typeof current === "object" ? current : {}),
      provider: selection.provider,
      model: selection.model,
    };
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

export const AIModelSwitcher: React.FC<AIModelSwitcherProps> = ({ className = "", compact = false, onChanged }) => {
  const [catalog, setCatalog] = useState<ModelCatalog | null>(null);
  const [active, setActive] = useState<{ provider: string; model: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadCatalog = useCallback(async () => {
    try {
      const res = await fetch("/api/ai/models");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (data?.providers) {
        setCatalog(data as ModelCatalog);
        if (data.active?.provider && data.active?.model) {
          setActive({ provider: data.active.provider, model: data.active.model });
          cacheSelection(data.active);
        }
      }
    } catch (err: any) {
      setError(err?.message || "Unable to load models");
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
    const syncHandler = () => {
      void loadCatalog();
    };
    window.addEventListener("empire-ai-model-changed", syncHandler);
    return () => window.removeEventListener("empire-ai-model-changed", syncHandler);
  }, [loadCatalog]);

  const handleChange = async (value: string) => {
    const [provider, ...modelParts] = value.split("::");
    const model = modelParts.join("::");
    if (!provider || !model) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider, model }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || `HTTP ${res.status}`);
      }
      const nextActive = data?.ai?.active || { provider, model };
      setActive(nextActive);
      cacheSelection(nextActive);
      if (data?.ai?.providers) setCatalog(data.ai as ModelCatalog);
      window.dispatchEvent(new CustomEvent("empire-ai-model-changed"));
      onChanged?.(nextActive);
    } catch (err: any) {
      setError(err?.message || "Model switch failed");
    } finally {
      setSaving(false);
    }
  };

  const selectedValue = active ? `${active.provider}::${active.model}` : "";
  const selectedModel = catalog?.models.find((m) => m.provider === active?.provider && m.model === active?.model);
  const selectedConfigured = catalog?.providers.find((p) => p.id === active?.provider)?.configured;

  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <div className="flex items-center gap-1.5">
        <Cpu className={`${compact ? "w-3.5 h-3.5" : "w-4 h-4"} text-purple-400 shrink-0`} />
        {!compact && (
          <span className="text-[10px] font-mono uppercase tracking-wide text-slate-400">AI Model</span>
        )}
        <select
          aria-label="AI model switcher"
          value={selectedValue}
          onChange={(e) => void handleChange(e.target.value)}
          disabled={saving || !catalog || catalog.providers.length === 0}
          className={`bg-slate-950 border border-slate-700 hover:border-cyan-400/60 text-slate-100 font-mono rounded-lg px-2 py-1.5 focus:outline-none focus:border-cyan-400 disabled:opacity-60 ${
            compact ? "text-[10px] max-w-[220px]" : "text-xs max-w-[320px]"
          }`}
          title={selectedModel?.notes}
        >
          {!catalog && <option value="">Loading models...</option>}
          {catalog?.providers.map((provider) => (
            <optgroup key={provider.id} label={`${provider.label}${provider.configured ? "" : " (server key missing)"}`}>
              {provider.models.map((m) => (
                <option key={m.id} value={`${m.provider}::${m.model}`}>
                  {m.label}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>
      {!compact && (
        <span className="text-[10px] font-mono text-slate-400 flex flex-wrap items-center gap-1.5">
          {active?.provider === "gemini_flash" && (
            <span className="text-emerald-400">Auto-failover: OpenRouter on quota/rate limit</span>
          )}
          {selectedConfigured === false && (
            <span className="text-amber-400">Server key missing — requests will fail over.</span>
          )}
          {saving && <span className="text-cyan-400">Switching...</span>}
          {error && <span className="text-rose-400">{error}</span>}
        </span>
      )}
      {compact && error && <span className="text-[9px] font-mono text-rose-400">{error}</span>}
    </div>
  );
};
