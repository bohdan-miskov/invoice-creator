import { saveAs } from "file-saver";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  isDirectoryPickerSupported,
  pickSaveDirectory,
  saveBlobToTarget,
} from "../../src/utils/fileSystem";
import { createMockDirectoryHandle } from "../helpers/factories";

vi.mock("file-saver", () => ({
  saveAs: vi.fn(),
}));

describe("fileSystem", () => {
  beforeEach(() => {
    delete (window as { showDirectoryPicker?: unknown }).showDirectoryPicker;
  });

  it("detects directory picker support", () => {
    expect(isDirectoryPickerSupported()).toBe(false);
    (window as { showDirectoryPicker?: unknown }).showDirectoryPicker = vi.fn();
    expect(isDirectoryPickerSupported()).toBe(true);
  });

  it("throws UNSUPPORTED_DIRECTORY_PICKER when picker is unavailable", async () => {
    await expect(pickSaveDirectory()).rejects.toThrow(
      "UNSUPPORTED_DIRECTORY_PICKER"
    );
  });

  it("falls back to file-saver when directoryHandle is null", async () => {
    const blob = new Blob(["test"]);
    const status = await saveBlobToTarget(blob, "invoice.docx", null);

    expect(saveAs).toHaveBeenCalledWith(blob, "invoice.docx");
    expect(status.isError).toBe(false);
    expect(status.message).toContain("invoice.docx");
  });

  it("writes directly to selected directory when filename is unique", async () => {
    const { handle, files } = createMockDirectoryHandle("Docs");
    const blob = new Blob(["docx"]);

    const status = await saveBlobToTarget(blob, "Накладна.docx", handle);

    expect(saveAs).not.toHaveBeenCalled();
    expect(files.has("Накладна.docx")).toBe(true);
    expect(files.get("Накладна.docx")?.closed).toBe(true);
    expect(files.get("Накладна.docx")?.written).toEqual([blob]);
    expect(status.message).toContain('"Docs"');
    expect(status.message).not.toContain("вже існував");
  });

  it("appends counter suffix when file already exists in target directory", async () => {
    const { handle, files } = createMockDirectoryHandle("Docs", {
      existingFiles: ["Накладна.docx", "Накладна (2).docx"],
    });
    const blob = new Blob(["docx"]);

    const status = await saveBlobToTarget(blob, "Накладна.docx", handle);

    expect(files.has("Накладна (3).docx")).toBe(true);
    expect(status.message).toContain("Накладна (3).docx");
    expect(status.message).toContain("вже існував");
  });
});
