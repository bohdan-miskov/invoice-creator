import { describe, expect, it, vi } from "vitest";
import {
  clearDirectoryHandle,
  loadDirectoryHandle,
  queryDirectoryPermission,
  requestDirectoryPermission,
  saveDirectoryHandle,
} from "../../src/utils/directoryStore";
import { createMockDirectoryHandle } from "../helpers/factories";

describe("directoryStore", () => {
  it("handles missing IndexedDB gracefully and removes legacy saveDirName key", async () => {
    localStorage.setItem("saveDirName", "OldFolder");
    const { handle } = createMockDirectoryHandle();

    expect(await saveDirectoryHandle(handle)).toBe(false);
    expect(localStorage.getItem("saveDirName")).toBeNull();
    expect(await loadDirectoryHandle()).toBeNull();

    localStorage.setItem("saveDirName", "OldFolder2");
    await clearDirectoryHandle();
    expect(localStorage.getItem("saveDirName")).toBeNull();
  });

  it("queries permissions safely with fallback states", async () => {
    const { handle } = createMockDirectoryHandle("Docs", {
      queryPermission: "prompt",
    });
    expect(await queryDirectoryPermission(handle)).toBe("prompt");

    const throwingHandle = {
      ...handle,
      queryPermission: vi.fn(async () => {
        throw new Error("boom");
      }),
    } as unknown as FileSystemDirectoryHandle;
    expect(await queryDirectoryPermission(throwingHandle)).toBe("prompt");

    const noMethodHandle = { name: "Docs" } as unknown as FileSystemDirectoryHandle;
    expect(await queryDirectoryPermission(noMethodHandle)).toBe("granted");
  });

  it("requests permissions safely with fallback states", async () => {
    const { handle } = createMockDirectoryHandle("Docs", {
      requestPermission: "granted",
    });
    expect(await requestDirectoryPermission(handle)).toBe("granted");

    const throwingHandle = {
      ...handle,
      requestPermission: vi.fn(async () => {
        throw new Error("denied");
      }),
    } as unknown as FileSystemDirectoryHandle;
    expect(await requestDirectoryPermission(throwingHandle)).toBe("denied");

    const noMethodHandle = { name: "Docs" } as unknown as FileSystemDirectoryHandle;
    expect(await requestDirectoryPermission(noMethodHandle)).toBe("granted");
  });
});
