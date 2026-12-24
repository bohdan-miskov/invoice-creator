import { saveAs } from "file-saver";
import type { SaveStatusState } from "../types/invoice";

export function isDirectoryPickerSupported(): boolean {
  return typeof window.showDirectoryPicker === "function";
}

export async function pickSaveDirectory(): Promise<FileSystemDirectoryHandle> {
  if (!window.showDirectoryPicker) {
    throw new Error("UNSUPPORTED_DIRECTORY_PICKER");
  }
  return window.showDirectoryPicker();
}

async function resolveUniqueFileName(
  directoryHandle: FileSystemDirectoryHandle,
  desiredFileName: string
): Promise<{ fileName: string; renamed: boolean }> {
  const dotIndex = desiredFileName.lastIndexOf(".");
  const baseName =
    dotIndex > 0 ? desiredFileName.slice(0, dotIndex) : desiredFileName;
  const ext = dotIndex > 0 ? desiredFileName.slice(dotIndex) : "";

  for (let counter = 1; counter <= 500; counter += 1) {
    const candidate =
      counter === 1 ? desiredFileName : `${baseName} (${counter})${ext}`;

    try {
      await directoryHandle.getFileHandle(candidate, { create: false });
      // File exists, try next suffix
    } catch (err) {
      if (err instanceof DOMException && err.name === "NotFoundError") {
        return { fileName: candidate, renamed: counter > 1 };
      }
      throw err;
    }
  }

  return {
    fileName: `${baseName} (${Date.now()})${ext}`,
    renamed: true,
  };
}

export async function saveBlobToTarget(
  blob: Blob,
  fileName: string,
  directoryHandle: FileSystemDirectoryHandle | null
): Promise<SaveStatusState> {
  if (!directoryHandle) {
    saveAs(blob, fileName);
    return {
      message: `Файл "${fileName}" збережено локально.`,
      isError: false,
    };
  }

  const { fileName: uniqueName, renamed } = await resolveUniqueFileName(
    directoryHandle,
    fileName
  );
  const fileHandle = await directoryHandle.getFileHandle(uniqueName, {
    create: true,
  });
  const writable = await fileHandle.createWritable();
  await writable.write(blob);
  await writable.close();

  const renameNote = renamed ? " (файл із такою назвою вже існував)" : "";

  return {
    message: `Файл "${uniqueName}" успішно збережено в директорії "${directoryHandle.name}"${renameNote}.`,
    isError: false,
  };
}
