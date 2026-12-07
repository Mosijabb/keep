import "fake-indexeddb/auto";
import { beforeEach } from "vitest";
import { eraseAllData } from "@/lib/settings";

beforeEach(async () => {
  await eraseAllData();
});
