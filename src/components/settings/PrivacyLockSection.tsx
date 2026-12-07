import { useState, type FormEvent } from "react";
import { Lock } from "lucide-react";
import { useLock } from "@/lib/lock-context";
import { isValidPin, PIN_MAX_LENGTH, PIN_MIN_LENGTH, verifyPin } from "@/lib/pin";
import type { Settings } from "@/lib/schema";
import { AUTO_LOCK_OPTIONS, removePin, setPin, updateSettings } from "@/lib/settings";

type Mode = "idle" | "set" | "change" | "remove";
type Message = { kind: "success" | "error"; text: string } | null;

const inputClass = "w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm tracking-widest outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";

function PinInput({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="block space-y-1 text-sm font-medium" htmlFor={id}>
      <span>{label}</span>
      <input
        autoComplete="off"
        className={inputClass}
        id={id}
        inputMode="numeric"
        maxLength={PIN_MAX_LENGTH}
        onChange={(event) => onChange(event.target.value.replace(/\D/g, ""))}
        pattern="[0-9]*"
        type="password"
        value={value}
      />
    </label>
  );
}

export default function PrivacyLockSection({ settings }: { settings: Settings | undefined }) {
  const { hasPin, lockNow, markUnlocked } = useLock();
  const [mode, setMode] = useState<Mode>("idle");
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message>(null);

  function reset(next: Mode = "idle") {
    setMode(next);
    setCurrentPin("");
    setNewPin("");
    setConfirmPin("");
  }

  async function checkCurrent(): Promise<boolean> {
    if (!settings?.pinHash || !settings.pinSalt) return false;
    if (await verifyPin(currentPin, settings.pinHash, settings.pinSalt)) return true;
    setMessage({ kind: "error", text: "Current PIN is incorrect." });
    return false;
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      if (mode === "remove") {
        if (!(await checkCurrent())) return;
        await removePin();
        reset();
        setMessage({ kind: "success", text: "PIN removed. Keep no longer locks." });
        return;
      }
      if (mode === "change" && !(await checkCurrent())) return;
      if (!isValidPin(newPin)) {
        setMessage({ kind: "error", text: `Use ${PIN_MIN_LENGTH}–${PIN_MAX_LENGTH} digits.` });
        return;
      }
      if (newPin !== confirmPin) {
        setMessage({ kind: "error", text: "The PINs don't match." });
        return;
      }
      markUnlocked();
      await setPin(newPin);
      reset();
      setMessage({ kind: "success", text: mode === "change" ? "PIN changed." : "PIN set. Keep will ask for it when you open the app." });
    } catch {
      setMessage({ kind: "error", text: "Could not update the PIN. Try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="lock-heading" className="border-b border-border pb-5">
      <div className="flex items-start gap-3">
        <Lock aria-hidden="true" className="mt-1 shrink-0 text-primary" size={19} />
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold" id="lock-heading">Privacy lock</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted">
            A PIN hides Keep from people who pick up your device. It is a privacy screen, not encryption: your data is stored unencrypted in this browser, and backup files are unencrypted too. Sensitive notes are always hidden until you tap them.
          </p>

          {mode === "idle" ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {hasPin ? (
                <>
                  <button className="min-h-10 rounded-lg bg-primary px-3.5 text-sm font-semibold text-white" onClick={lockNow} type="button">Lock now</button>
                  <button className="min-h-10 rounded-lg border border-border px-3.5 text-sm font-semibold" onClick={() => { setMessage(null); reset("change"); }} type="button">Change PIN</button>
                  <button className="min-h-10 rounded-lg border border-border px-3.5 text-sm font-semibold text-rose-700" onClick={() => { setMessage(null); reset("remove"); }} type="button">Remove PIN</button>
                </>
              ) : (
                <button className="min-h-10 rounded-lg bg-primary px-3.5 text-sm font-semibold text-white" onClick={() => { setMessage(null); reset("set"); }} type="button">Set a PIN</button>
              )}
            </div>
          ) : (
            <form className="mt-4 max-w-xs space-y-3" onSubmit={submit}>
              {(mode === "change" || mode === "remove") && <PinInput id="pin-current" label="Current PIN" onChange={setCurrentPin} value={currentPin} />}
              {mode !== "remove" && (
                <>
                  <PinInput id="pin-new" label={`New PIN (${PIN_MIN_LENGTH}–${PIN_MAX_LENGTH} digits)`} onChange={setNewPin} value={newPin} />
                  <PinInput id="pin-confirm" label="Confirm new PIN" onChange={setConfirmPin} value={confirmPin} />
                </>
              )}
              <div className="flex gap-2">
                <button className={`min-h-10 rounded-lg px-3.5 text-sm font-semibold text-white disabled:opacity-50 ${mode === "remove" ? "bg-rose-700" : "bg-primary"}`} disabled={busy} type="submit">
                  {mode === "remove" ? "Remove PIN" : "Save PIN"}
                </button>
                <button className="min-h-10 rounded-lg border border-border px-3.5 text-sm font-semibold" onClick={() => { setMessage(null); reset(); }} type="button">Cancel</button>
              </div>
            </form>
          )}

          {hasPin && (
            <label className="mt-4 block max-w-xs space-y-1 text-sm font-medium" htmlFor="auto-lock">
              <span>Lock when Keep is in the background</span>
              <select
                className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
                id="auto-lock"
                onChange={(event) => void updateSettings({ autoLockSeconds: Number(event.target.value) })}
                value={settings?.autoLockSeconds ?? 60}
              >
                {AUTO_LOCK_OPTIONS.map((option) => <option key={option.seconds} value={option.seconds}>{option.label}</option>)}
              </select>
            </label>
          )}

          {message && <p aria-live="polite" className={`mt-3 text-sm ${message.kind === "error" ? "text-rose-700" : "text-primary"}`}>{message.text}</p>}
          <p className="mt-3 text-xs text-muted">If you forget the PIN, the only option is erasing Keep's data on this device, so keep a recent backup. Your PIN is never included in backups.</p>
        </div>
      </div>
    </section>
  );
}
