import { registerSW } from "virtual:pwa-register";

// A new deploy waits until the user chooses to reload, instead of reloading
// the page on its own (which threw away whatever was being typed and showed
// the lock screen again).

let updateReady = false;
const listeners = new Set<() => void>();
let applyUpdate: ((reloadPage?: boolean) => Promise<void>) | undefined;

export function startServiceWorker(): void {
  applyUpdate = registerSW({
    immediate: true,
    onNeedRefresh() {
      updateReady = true;
      listeners.forEach((listener) => listener());
    },
  });
}

export function subscribeToUpdate(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function isUpdateReady(): boolean {
  return updateReady;
}

/** Activates the waiting version and reloads the page. */
export function reloadToUpdate(): void {
  if (applyUpdate) void applyUpdate(true);
  else window.location.reload();
}
