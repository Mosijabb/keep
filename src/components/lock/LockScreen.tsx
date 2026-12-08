import { useState, type FormEvent } from "react";
import { Lock, TriangleAlert } from "lucide-react";
import { clearLockout, describeWait, readLockout, recordFailedAttempt } from "@/lib/lockout";
import { verifyPin } from "@/lib/pin";
import { eraseAllData } from "@/lib/settings";

const ERASE_WORD = "ERASE";

function waitMessage(blockedUntil: number, now = Date.now()): string {
  return blockedUntil > now ? `Too many attempts. Try again in ${describeWait(blockedUntil - now)}.` : "";
}

interface LockScreenProps {
  pinHash: string;
  pinSalt: string;
  onUnlock: () => void;
}

export default function LockScreen({ pinHash, pinSalt, onUnlock }: LockScreenProps) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState(() => waitMessage(readLockout().blockedUntil));
  const [checking, setChecking] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [erasing, setErasing] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (checking) return;
    // Read the stored count each time: the lockout outlives reloads.
    const blocked = waitMessage(readLockout().blockedUntil);
    if (blocked) {
      setError(blocked);
      return;
    }
    setChecking(true);
    setError("");
    try {
      if (await verifyPin(pin, pinHash, pinSalt)) {
        clearLockout();
        onUnlock();
        return;
      }
      const { blockedUntil } = recordFailedAttempt();
      setPin("");
      setError(blockedUntil ? `Incorrect PIN. Wait ${describeWait(blockedUntil - Date.now())} before trying again.` : "Incorrect PIN.");
    } finally {
      setChecking(false);
    }
  }

  async function erase() {
    setErasing(true);
    try {
      await eraseAllData();
    } catch {
      setError("Could not erase data. Try again.");
      setErasing(false);
    }
  }

  return (
    <main className="flex min-h-[100dvh] items-center justify-center bg-background px-6 py-10">
      <div className="w-full max-w-xs text-center">
        <span aria-hidden="true" className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Lock size={26} /></span>
        <h1 className="mt-4 text-2xl font-semibold">Keep is locked</h1>

        {!forgot ? (
          <form className="mt-6 space-y-3" onSubmit={submit}>
            <label className="sr-only" htmlFor="unlock-pin">PIN</label>
            <input
              autoComplete="off"
              autoFocus
              className="w-full rounded-xl border border-border bg-surface px-4 py-3 text-center text-2xl tracking-[0.5em] outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
              id="unlock-pin"
              inputMode="numeric"
              maxLength={12}
              onChange={(event) => setPin(event.target.value.replace(/\D/g, ""))}
              pattern="[0-9]*"
              type="password"
              value={pin}
            />
            {error && <p aria-live="assertive" className="text-sm text-rose-700 dark:text-rose-400">{error}</p>}
            <button className="min-h-11 w-full rounded-xl bg-primary text-sm font-semibold text-white disabled:opacity-50" disabled={checking || pin.length < 4} type="submit">
              {checking ? "Checking…" : "Unlock"}
            </button>
            <button className="text-xs font-semibold text-muted hover:text-text" onClick={() => { setForgot(true); setError(""); }} type="button">Forgot PIN?</button>
          </form>
        ) : (
          <div className="mt-6 space-y-3 text-left">
            <p className="flex gap-2 rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-100">
              <TriangleAlert aria-hidden="true" className="mt-0.5 shrink-0" size={16} />
              <span>The PIN can't be recovered. The only way back in is to erase all Keep data on this device. You can restore afterwards from a backup file.</span>
            </p>
            <label className="block text-sm font-medium" htmlFor="erase-confirm">Type {ERASE_WORD} to confirm</label>
            <input
              autoComplete="off"
              className="w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm outline-none focus:border-rose-500"
              id="erase-confirm"
              onChange={(event) => setConfirmText(event.target.value)}
              value={confirmText}
            />
            {error && <p aria-live="assertive" className="text-sm text-rose-700">{error}</p>}
            <button className="min-h-11 w-full rounded-xl bg-rose-700 text-sm font-semibold text-white disabled:opacity-40" disabled={confirmText.trim() !== ERASE_WORD || erasing} onClick={erase} type="button">
              {erasing ? "Erasing…" : "Erase all data on this device"}
            </button>
            <button className="w-full text-center text-xs font-semibold text-muted hover:text-text" onClick={() => { setForgot(false); setConfirmText(""); }} type="button">Back to PIN</button>
          </div>
        )}
      </div>
    </main>
  );
}
