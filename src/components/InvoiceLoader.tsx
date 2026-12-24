import { useRef, useState, type DragEvent } from "react";
import type {
  LoadMode,
  ParsedInvoicePreview,
  SavedInvoiceRecord,
  StorageUsageInfo,
} from "../types/invoice";
import { formatBytes, formatMoney } from "../utils/calculations";
import { parseDocxInvoice } from "../utils/docxParser";
import { MAX_HISTORY_ITEMS } from "../utils/storage";

interface InvoiceLoaderProps {
  history: SavedInvoiceRecord[];
  storageUsage: StorageUsageInfo;
  onRequestLoad: (
    preview: ParsedInvoicePreview,
    mode: LoadMode,
    sourceLabel: string
  ) => void;
  onRequestDeleteHistory: (record: SavedInvoiceRecord) => void;
  onRequestClearOldSuggestions: () => void;
  onRequestClearAllSuggestions: () => void;
}

function formatSavedDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString("uk-UA", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function formatShortInvoiceDate(dateStr: string): string {
  const parts = dateStr.split("-");
  if (parts.length === 3) {
    return `${parts[2]}.${parts[1]}.${parts[0]}`;
  }
  return dateStr;
}

export function InvoiceLoader({
  history,
  storageUsage,
  onRequestLoad,
  onRequestDeleteHistory,
  onRequestClearOldSuggestions,
  onRequestClearAllSuggestions,
}: InvoiceLoaderProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [parsedPreview, setParsedPreview] =
    useState<ParsedInvoicePreview | null>(null);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setParseError(null);
    setParsedPreview(null);
    setIsParsing(true);

    try {
      const preview = await parseDocxInvoice(file);
      setParsedPreview(preview);
    } catch (err) {
      setParseError(
        err instanceof Error
          ? err.message
          : "Не вдалося прочитати файл накладної."
      );
    } finally {
      setIsParsing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  function handleDragOver(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(true);
  }

  function handleDragLeave(e: DragEvent<HTMLDivElement>) {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setIsDragging(false);
    }
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    void handleFile(file);
  }

  function recordToPreview(record: SavedInvoiceRecord): ParsedInvoicePreview {
    return {
      sourceName: `${record.data.fileName}_${record.data.invoiceDate}_${record.data.invoiceNumber}.docx`,
      totalSum: record.totalSum,
      itemCount: record.itemCount,
      data: record.data,
    };
  }

  const meterClass = storageUsage.isCritical
    ? "storage-meter-fill--critical"
    : storageUsage.isNearLimit
    ? "storage-meter-fill--warning"
    : "";

  return (
    <section className="loader-card" aria-label="Завантаження накладної">
      <div className="loader-header">
        <h2 className="loader-title">Завантажити існуючу накладну</h2>
        <button
          type="button"
          className="btn-ghost history-toggle-btn"
          aria-expanded={isHistoryOpen}
          onClick={() => setIsHistoryOpen((prev) => !prev)}
        >
          {isHistoryOpen ? "Сховати історію" : "Історія"} ({history.length}/
          {MAX_HISTORY_ITEMS})
        </button>
      </div>

      <div
        className={`dropzone ${isDragging ? "dropzone--dragging" : ""}`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="sr-only"
          id="docxFileInput"
          onChange={(e) => {
            const file = e.target.files?.[0];
            void handleFile(file);
          }}
        />
        <div className="dropzone-text">
          <strong>
            {isParsing
              ? "Читаємо файл..."
              : "Перетягніть .docx накладну сюди або оберіть файл"}
          </strong>
          <span>
            Підтримуються файли, створені цим генератором (звичайні та зі
            знижкою)
          </span>
        </div>
        <button
          type="button"
          className="btn-secondary dropzone-btn"
          disabled={isParsing}
          onClick={() => fileInputRef.current?.click()}
        >
          Обрати .docx файл
        </button>
      </div>

      {parseError && (
        <div className="loader-error" role="alert">
          {parseError}
        </div>
      )}

      {parsedPreview && (
        <div className="parsed-preview">
          <div className="parsed-preview-header">
            <div>
              <span className="parsed-badge">Файл розпізнано</span>
              <div className="parsed-file-name">{parsedPreview.sourceName}</div>
            </div>
            <button
              type="button"
              className="btn-icon-close"
              aria-label="Закрити попередній перегляд файлу"
              title="Закрити"
              onClick={() => setParsedPreview(null)}
            >
              ×
            </button>
          </div>

          <div className="parsed-meta">
            <span>
              <strong>№:</strong> {parsedPreview.data.invoiceNumber || "—"}
            </span>
            <span>
              <strong>Дата:</strong>{" "}
              {formatShortInvoiceDate(parsedPreview.data.invoiceDate)}
            </span>
            <span>
              <strong>Покупець:</strong> {parsedPreview.data.buyer}
            </span>
            <span>
              <strong>Товарів:</strong> {parsedPreview.itemCount}
            </span>
            <span>
              <strong>Сума:</strong>{" "}
              {formatMoney(parseFloat(parsedPreview.totalSum))} грн
            </span>
            {parsedPreview.data.hasDiscount && (
              <span className="discount-badge">Зі знижкою</span>
            )}
          </div>

          {parsedPreview.data.hasDiscount && (
            <p className="parsed-note">
              Відсоток знижки відновлено зі суми знижки у файлі (можливе
              округлення ±0.01%). Для 100% точності використовуйте історію
              нижче.
            </p>
          )}

          <div className="load-actions-grid">
            <div className="load-action-box">
              <button
                type="button"
                className="btn-primary"
                onClick={() =>
                  onRequestLoad(parsedPreview, "edit", "з файлу .docx")
                }
              >
                Редагувати
              </button>
              <span className="load-action-hint">
                Залишає оригінальний № накладної, дату та назву файлу — зручно,
                щоб виправити помилку або додати товар.
              </span>
            </div>
            <div className="load-action-box">
              <button
                type="button"
                className="btn-secondary"
                onClick={() =>
                  onRequestLoad(parsedPreview, "duplicate", "з файлу .docx")
                }
              >
                Дублювати
              </button>
              <span className="load-action-hint">
                Копіює товари та реквізити, але підставляє наступний № накладної
                й сьогоднішню дату — для нової схожої накладної.
              </span>
            </div>
          </div>
        </div>
      )}

      {isHistoryOpen && (
        <div className="history-panel">
          <div className="history-legend">
            <span>
              <strong>Редагувати</strong> — залишає № і дату накладної.
            </span>
            <span>
              <strong>Дублювати</strong> — підставляє наступний № і сьогоднішню
              дату.
            </span>
          </div>

          {history.length === 0 ? (
            <p className="history-empty">
              Історія поки порожня. Вона автоматично зберігатиме останні{" "}
              {MAX_HISTORY_ITEMS} створених накладних із точними значеннями
              (включно зі знижками).
            </p>
          ) : (
            <ul className="history-list">
              {history.map((record) => {
                const preview = recordToPreview(record);
                return (
                  <li key={record.id} className="history-item">
                    <div className="history-item-info">
                      <div className="history-item-title">
                        <strong>№ {record.data.invoiceNumber}</strong>
                        <span className="history-dot">•</span>
                        <span>
                          {formatShortInvoiceDate(record.data.invoiceDate)}
                        </span>
                        <span className="history-dot">•</span>
                        <span>{record.data.buyer}</span>
                        {record.data.hasDiscount && (
                          <span className="discount-badge">Зі знижкою</span>
                        )}
                      </div>
                      <div className="history-item-meta">
                        <span>{record.data.fileName}</span>
                        <span>{record.itemCount} поз.</span>
                        <span>
                          {formatMoney(parseFloat(record.totalSum))} грн
                        </span>
                        <span className="history-saved-at">
                          Збережено: {formatSavedDate(record.savedAt)}
                        </span>
                      </div>
                    </div>

                    <div className="history-item-actions">
                      <button
                        type="button"
                        className="btn-primary btn-sm"
                        title="Завантажити з оригінальним № і датою, щоб виправити цю накладну"
                        onClick={() =>
                          onRequestLoad(preview, "edit", "з історії браузера")
                        }
                      >
                        Редагувати
                      </button>
                      <button
                        type="button"
                        className="btn-secondary btn-sm"
                        title="Скопіювати товари і реквізити з новим № та сьогоднішньою датою"
                        onClick={() =>
                          onRequestLoad(
                            preview,
                            "duplicate",
                            "з історії браузера"
                          )
                        }
                      >
                        Дублювати
                      </button>
                      <button
                        type="button"
                        className="btn-danger-icon"
                        aria-label={`Видалити накладну № ${record.data.invoiceNumber} з історії`}
                        title="Видалити з історії"
                        onClick={() => onRequestDeleteHistory(record)}
                      >
                        ×
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="storage-panel">
            <div className="storage-panel-header">
              <span>
                Сховище браузера: {formatBytes(storageUsage.usedBytes)} / ~
                {formatBytes(storageUsage.estimatedQuotaBytes)} (
                {storageUsage.usagePercent}%)
              </span>
              <span>Підказок товарів: {storageUsage.productsCount}</span>
            </div>
            <div className="storage-meter" aria-hidden="true">
              <div
                className={`storage-meter-fill ${meterClass}`}
                style={{ width: `${Math.max(storageUsage.usagePercent, 1)}%` }}
              />
            </div>
            {storageUsage.productsCount > 0 && (
              <div className="storage-panel-actions">
                <button
                  type="button"
                  className="btn-danger-outline btn-sm"
                  onClick={onRequestClearOldSuggestions}
                >
                  Очистити старі підказки (50%)
                </button>
                <button
                  type="button"
                  className="btn-ghost-danger btn-sm"
                  onClick={onRequestClearAllSuggestions}
                >
                  Очистити всі підказки
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
