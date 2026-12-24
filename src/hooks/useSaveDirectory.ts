import { useCallback, useEffect, useState } from "react";
import {
  clearDirectoryHandle,
  loadDirectoryHandle,
  queryDirectoryPermission,
  requestDirectoryPermission,
  saveDirectoryHandle,
} from "../utils/directoryStore";
import { isDirectoryPickerSupported, pickSaveDirectory } from "../utils/fileSystem";

export interface WriteAccessResult {
  handle: FileSystemDirectoryHandle | null;
  fallbackUsed: boolean;
  deniedName?: string;
}

export function useSaveDirectory() {
  const [directoryHandle, setDirectoryHandle] =
    useState<FileSystemDirectoryHandle | null>(null);
  const [permission, setPermission] = useState<PermissionState | null>(null);

  useEffect(() => {
    if (!isDirectoryPickerSupported()) return;

    let cancelled = false;

    void (async () => {
      const savedHandle = await loadDirectoryHandle();
      if (!savedHandle || cancelled) return;

      const currentPermission = await queryDirectoryPermission(savedHandle);
      if (cancelled) return;

      setDirectoryHandle(savedHandle);
      setPermission(currentPermission);
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const chooseDirectory = useCallback(async (): Promise<{
    handle: FileSystemDirectoryHandle;
    persisted: boolean;
  }> => {
    const handle = await pickSaveDirectory();
    const persisted = await saveDirectoryHandle(handle);
    setDirectoryHandle(handle);
    setPermission("granted");
    return { handle, persisted };
  }, []);

  const restoreAccess = useCallback(async (): Promise<PermissionState> => {
    if (!directoryHandle) return "denied";
    const nextPermission = await requestDirectoryPermission(directoryHandle);
    setPermission(nextPermission);
    return nextPermission;
  }, [directoryHandle]);

  const clearDirectory = useCallback(async (): Promise<void> => {
    await clearDirectoryHandle();
    setDirectoryHandle(null);
    setPermission(null);
  }, []);

  const ensureWriteAccess = useCallback(async (): Promise<WriteAccessResult> => {
    if (!directoryHandle) {
      return { handle: null, fallbackUsed: false };
    }

    const currentPermission = await queryDirectoryPermission(directoryHandle);
    if (currentPermission === "granted") {
      setPermission("granted");
      return { handle: directoryHandle, fallbackUsed: false };
    }

    const requestedPermission =
      await requestDirectoryPermission(directoryHandle);
    setPermission(requestedPermission);

    if (requestedPermission === "granted") {
      return { handle: directoryHandle, fallbackUsed: false };
    }

    return {
      handle: null,
      fallbackUsed: true,
      deniedName: directoryHandle.name,
    };
  }, [directoryHandle]);

  return {
    directoryHandle,
    directoryName: directoryHandle?.name ?? "",
    permission,
    chooseDirectory,
    restoreAccess,
    clearDirectory,
    ensureWriteAccess,
  };
}
