import { useSyncExternalStore } from "react";
import { RefreshCw } from "lucide-react";
import { isUpdateReady, reloadToUpdate, subscribeToUpdate } from "@/lib/sw-update";

export default function UpdateBanner() {
  const ready = useSyncExternalStore(subscribeToUpdate, isUpdateReady);
  if (!ready) return null;

  return (
    <aside aria-live="polite" className="mx-auto flex w-full max-w-3xl items-center gap-3 px-4 sm:px-6" style={{ paddingTop: "max(0.75rem, env(safe-area-inset-top))" }}>
      <p className="flex-1 rounded-xl border border-border bg-surface px-4 py-2.5 text-sm">
        A new version of Keep is ready.
      </p>
      <button
        className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl bg-primary px-3.5 text-sm font-semibold text-white hover:brightness-95"
        onClick={reloadToUpdate}
        type="button"
      >
        <RefreshCw aria-hidden="true" size={16} />Reload
      </button>
    </aside>
  );
}
