export type PersistenceStatus = "persisted" | "best-effort" | "unsupported";

function storageManager(): StorageManager | undefined {
  return typeof navigator !== "undefined" && navigator.storage && typeof navigator.storage.persist === "function"
    ? navigator.storage
    : undefined;
}

export async function getPersistenceStatus(): Promise<PersistenceStatus> {
  const storage = storageManager();
  if (!storage || typeof storage.persisted !== "function") return "unsupported";
  try {
    return (await storage.persisted()) ? "persisted" : "best-effort";
  } catch {
    return "unsupported";
  }
}

/** Asks the browser not to evict Keep's IndexedDB data under storage pressure. */
export async function requestPersistentStorage(): Promise<PersistenceStatus> {
  const storage = storageManager();
  if (!storage) return "unsupported";
  try {
    if (await storage.persisted()) return "persisted";
    return (await storage.persist()) ? "persisted" : "best-effort";
  } catch {
    return "unsupported";
  }
}
