import { useEffect, useState } from "react";
import { HardDrive } from "lucide-react";
import { getPersistenceStatus, requestPersistentStorage, type PersistenceStatus } from "@/lib/storage";

const statusCopy: Record<PersistenceStatus, { label: string; detail: string }> = {
  persisted: {
    label: "Protected",
    detail: "The browser has agreed not to clear Keep's data when the device runs low on space. Clearing site data or uninstalling still deletes it.",
  },
  "best-effort": {
    label: "Not guaranteed",
    detail: "The browser may clear Keep's data under storage pressure or after long inactivity (Safari can do this after 7 days without a visit unless Keep is installed to the Home Screen). Install Keep and make regular backups.",
  },
  unsupported: {
    label: "Unknown",
    detail: "This browser doesn't report storage durability. Make regular backups.",
  },
};

export default function StorageSection() {
  const [status, setStatus] = useState<PersistenceStatus | null>(null);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    let active = true;
    getPersistenceStatus().then((value) => {
      if (active) setStatus(value);
    });
    return () => {
      active = false;
    };
  }, []);

  async function ask() {
    setAsking(true);
    try {
      setStatus(await requestPersistentStorage());
    } finally {
      setAsking(false);
    }
  }

  return (
    <section aria-labelledby="storage-heading" className="border-b border-border pb-5">
      <div className="flex items-start gap-3">
        <HardDrive aria-hidden="true" className="mt-1 shrink-0 text-primary" size={19} />
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold" id="storage-heading">Storage on this device</h2>
          {status === null ? (
            <p className="mt-1 text-sm text-muted">Checking…</p>
          ) : (
            <>
              <p className="mt-1 text-sm"><span className="font-semibold">{statusCopy[status].label}.</span> <span className="text-muted">{statusCopy[status].detail}</span></p>
              {status === "best-effort" && (
                <button className="mt-3 min-h-10 rounded-lg border border-border px-3.5 text-sm font-semibold disabled:opacity-50" disabled={asking} onClick={ask} type="button">Ask the browser to keep data</button>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
