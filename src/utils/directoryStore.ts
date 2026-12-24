const DB_NAME = "invoice-creator-db";
const DB_VERSION = 1;
const STORE_NAME = "handles";
const DIRECTORY_KEY = "saveDirectory";
const LEGACY_SAVE_DIR_NAME_KEY = "saveDirName";

function isIndexedDbSupported(): boolean {
  return typeof indexedDB !== "undefined";
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("Failed to open IndexedDB"));
  });
}

function removeLegacyDirName(): void {
  try {
    localStorage.removeItem(LEGACY_SAVE_DIR_NAME_KEY);
  } catch {
    // Ignore storage removal errors
  }
}

export async function saveDirectoryHandle(
  handle: FileSystemDirectoryHandle
): Promise<boolean> {
  removeLegacyDirName();
  if (!isIndexedDbSupported()) return false;

  try {
    const db = await openDatabase();
    return await new Promise<boolean>((resolve) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.put(handle, DIRECTORY_KEY);

      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
      tx.onabort = () => {
        db.close();
        resolve(false);
      };
    });
  } catch (err) {
    console.warn("Не вдалося зберегти папку в IndexedDB:", err);
    return false;
  }
}

export async function loadDirectoryHandle(): Promise<FileSystemDirectoryHandle | null> {
  if (!isIndexedDbSupported()) return null;

  try {
    const db = await openDatabase();
    return await new Promise<FileSystemDirectoryHandle | null>((resolve) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const request = store.get(DIRECTORY_KEY);

      request.onsuccess = () => {
        db.close();
        const result: unknown = request.result;
        resolve(
          result && typeof result === "object" && "getFileHandle" in result
            ? (result as FileSystemDirectoryHandle)
            : null
        );
      };
      request.onerror = () => {
        db.close();
        resolve(null);
      };
    });
  } catch (err) {
    console.warn("Не вдалося завантажити папку з IndexedDB:", err);
    return null;
  }
}

export async function clearDirectoryHandle(): Promise<void> {
  removeLegacyDirName();
  if (!isIndexedDbSupported()) return;

  try {
    const db = await openDatabase();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.delete(DIRECTORY_KEY);

      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
      tx.onabort = () => {
        db.close();
        resolve();
      };
    });
  } catch (err) {
    console.warn("Не вдалося очистити збережену папку в IndexedDB:", err);
  }
}

export async function queryDirectoryPermission(
  handle: FileSystemDirectoryHandle
): Promise<PermissionState> {
  if (typeof handle.queryPermission !== "function") {
    return "granted";
  }
  try {
    return await handle.queryPermission({ mode: "readwrite" });
  } catch {
    return "prompt";
  }
}

export async function requestDirectoryPermission(
  handle: FileSystemDirectoryHandle
): Promise<PermissionState> {
  if (typeof handle.requestPermission !== "function") {
    return "granted";
  }
  try {
    return await handle.requestPermission({ mode: "readwrite" });
  } catch {
    return "denied";
  }
}
