import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useSaveDirectory } from "../../src/hooks/useSaveDirectory";
import * as directoryStore from "../../src/utils/directoryStore";
import * as fileSystem from "../../src/utils/fileSystem";
import { createMockDirectoryHandle } from "../helpers/factories";

describe("useSaveDirectory", () => {
  beforeEach(() => {
    vi.spyOn(fileSystem, "isDirectoryPickerSupported").mockReturnValue(true);
  });

  it("restores saved handle and permission on mount", async () => {
    const { handle } = createMockDirectoryHandle("SavedDocs", {
      queryPermission: "prompt",
    });
    vi.spyOn(directoryStore, "loadDirectoryHandle").mockResolvedValue(handle);

    const { result } = renderHook(() => useSaveDirectory());
    await waitFor(() => {
      expect(result.current.directoryName).toBe("SavedDocs");
    });
    expect(result.current.permission).toBe("prompt");
  });

  it("chooses, restores access, and clears directory", async () => {
    const { handle } = createMockDirectoryHandle("Picked", {
      requestPermission: "granted",
    });
    vi.spyOn(directoryStore, "loadDirectoryHandle").mockResolvedValue(null);
    vi.spyOn(fileSystem, "pickSaveDirectory").mockResolvedValue(handle);
    vi.spyOn(directoryStore, "saveDirectoryHandle").mockResolvedValue(true);
    const clearSpy = vi
      .spyOn(directoryStore, "clearDirectoryHandle")
      .mockResolvedValue();

    const { result } = renderHook(() => useSaveDirectory());

    await act(async () => {
      const res = await result.current.chooseDirectory();
      expect(res.persisted).toBe(true);
    });
    expect(result.current.directoryName).toBe("Picked");
    expect(result.current.permission).toBe("granted");

    await act(async () => {
      expect(await result.current.restoreAccess()).toBe("granted");
    });

    await act(async () => {
      await result.current.clearDirectory();
    });
    expect(clearSpy).toHaveBeenCalledOnce();
    expect(result.current.directoryName).toBe("");
    expect(result.current.permission).toBeNull();
  });

  it("falls back gracefully when ensureWriteAccess is denied", async () => {
    const { handle } = createMockDirectoryHandle("DeniedDir", {
      queryPermission: "prompt",
      requestPermission: "denied",
    });
    vi.spyOn(directoryStore, "loadDirectoryHandle").mockResolvedValue(handle);

    const { result } = renderHook(() => useSaveDirectory());
    await waitFor(() => {
      expect(result.current.directoryName).toBe("DeniedDir");
    });

    await act(async () => {
      const access = await result.current.ensureWriteAccess();
      expect(access).toEqual({
        handle: null,
        fallbackUsed: true,
        deniedName: "DeniedDir",
      });
    });
    expect(result.current.permission).toBe("denied");
  });
});
