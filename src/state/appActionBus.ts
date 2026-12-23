// File: src/state/appActionBus.ts
// Lightweight typed event bus allowing Jarvis / Main AI to execute real actions inside active Empire OS tabs.

export interface AppTabActionPayload {
  target: string;
  action: string;
  parameters?: Record<string, any>;
  requestId?: string;
}

type ActionListener = (payload: AppTabActionPayload) => void;

const listeners = new Map<string, Set<ActionListener>>();
const pendingQueue = new Map<string, AppTabActionPayload[]>();

/**
 * Subscribe a tab component to incoming actions targeted at `targetKey`.
 * Any actions queued shortly before the tab mounted (e.g., open tab + execute action)
 * are replayed automatically once the tab subscribes.
 */
export function subscribeTabActions(
  targetKey: string,
  listener: ActionListener
): () => void {
  const key = targetKey.toLowerCase().trim();
  if (!listeners.has(key)) {
    listeners.set(key, new Set());
  }
  listeners.get(key)!.add(listener);

  // Flush any queued actions sent right as the tab was navigating into view
  const queued = pendingQueue.get(key);
  if (queued && queued.length > 0) {
    pendingQueue.delete(key);
    setTimeout(() => {
      for (const item of queued) {
        try {
          listener(item);
        } catch (err) {
          console.error(`[AppActionBus] Queued action error for ${key}:`, err);
        }
      }
    }, 60);
  }

  return () => {
    listeners.get(key)?.delete(listener);
    if (listeners.get(key)?.size === 0) {
      listeners.delete(key);
    }
  };
}

/**
 * Dispatch a typed action to a target tab.
 * If the target tab is not mounted yet, queues the action briefly so it runs right after navigation mounts it.
 */
export function dispatchTabAction(payload: AppTabActionPayload): boolean {
  const key = payload.target.toLowerCase().trim();
  const normalized: AppTabActionPayload = {
    ...payload,
    target: key,
    requestId: payload.requestId || `act-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  };

  const subs = listeners.get(key);
  if (subs && subs.size > 0) {
    subs.forEach((fn) => {
      try {
        fn(normalized);
      } catch (err) {
        console.error(`[AppActionBus] Listener error for ${key}:`, err);
      }
    });
    return true;
  }

  // Queue for up to 5 items so "open game engine and spawn enemy wave" runs smoothly after mount
  const existing = pendingQueue.get(key) || [];
  existing.push(normalized);
  pendingQueue.set(key, existing.slice(-5));
  return false;
}
