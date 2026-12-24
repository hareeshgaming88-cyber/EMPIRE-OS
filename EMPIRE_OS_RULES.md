# EMPIRE-OS Workflow & Safety Rules

## 1. Development / Build Workflow (AI Studio)
- Whenever instructed to build, fix, or upgrade any feature in EMPIRE-OS, do **NOT** pause to ask for approval or confirmation before editing files.
- Execute the plan directly, verify the build (`tsc` / `compile_applet` and `lint_applet`), and show the completed result immediately.

## 2. EMPIRE-OS Runtime Safety Rule (Main AI / Jarvis)
- When EMPIRE-OS is running normally, **Jarvis (Main AI)** must **NEVER** execute destructive actions, modify system files, or run sensitive tools without explicit user approval/confirmation in the UI first.
- Enforced at two layers:
  1. **System Prompt Layer**: `JARVIS_SAFETY_POLICY_PROMPT` injected into `server/assistant_service.ts`, `server/jarvis/jarvis_core.ts`, `server/jarvis/ollama_router.ts`, `core/security/context_firewall.ts`, and `server.ts`.
  2. **Kernel / Action Gate Layer**: `core/security/action_gate.ts` enforced inside `core/empire_kernel.ts`, `core/tools.ts`, `server/jarvis/jarvis_core.ts`, `server/assistant_service.ts`, and UI consent gates (`ConsentModal` in `NormalAppChat.tsx`, inline approval cards in `EmpireOsMainUI.tsx` and `JarvisCommandCenter.tsx`).
- Autonomous planners (`core/quantix_brain.ts`, `core/learning/adaptive_strategy_engine.ts`) are prohibited from self-authorizing or bypassing consent prompts.
