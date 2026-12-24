import { useRef, useState, type DragEvent } from "react";
import clsx from "clsx";
import { Copy, FileUp, History, Pencil, X } from "lucide-react";
import type {
  LoadMode,
  ParsedInvoicePreview,
  SavedInvoiceRecord,
  StorageUsageInfo,
} from "../../types/invoice";
import { formatBytes, formatMoney } from "../../utils/calculations";
import { parseDocxInvoice } from "../../utils/docxParser";
import { MAX_HISTORY_ITEMS } from "../../utils/storage";
import { Button } from "../Button/Button";
import { Tooltip } from "../Tooltip/Tooltip";
import styles from "./InvoiceLoader.module.css";

interface InvoiceLoaderProps {
  history: SavedInvoiceRecord[];
  storageUsage: StorageUsageInfo;
  previewResetKey: number;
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
  previewResetKey,
  onRequestLoad,
  onRequestDeleteHistory,
  onRequestClearOldSuggestions,
  onRequestClearAllSuggestions,
}: InvoiceLoaderProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [parseErrorState, setParseErrorState] = useState<{
    message: string;
    forKey: number;
  } | null>(null);
  const [parsedPreviewState, setParsedPreviewState] = useState<{
    preview: ParsedInvoicePreview;
    forKey: number;
  } | null>(null);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);

  // Automatically hide preview/error after previewResetKey increments without an effect
  const parseError =
    parseErrorState?.forKey === previewResetKey
      ? parseErrorState.message
      : null;
  const parsedPreview =
    parsedPreviewState?.forKey === previewResetKey
      ? parsedPreviewState.preview
      : null;

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setParseErrorState(null);
    setParsedPreviewState(null);
    setIsParsing(true);

    try {
      const preview = await parseDocxInvoice(file);
      setParsedPreviewState({ preview, forKey: previewResetKey });
    } catch (err) {
      setParseErrorState({
        message:
          err instanceof Error
            ? err.message
            : "Не вдалося прочитати файл накладної.",
        forKey: previewResetKey,
      });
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

  return (
    <section className={styles.card} aria-label="Завантаження накладної">
      <div className={styles.header}>
        <h2 className={styles.title}>Завантажити існуючу накладну</h2>
        <Button
          variant="ghost"
          size="sm"
          className={styles.historyToggle}
          aria-expanded={isHistoryOpen}
          leftIcon={<History size={16} strokeWidth={2} />}
          onClick={() => setIsHistoryOpen((prev) => !prev)}
        >
          {isHistoryOpen ? "Сховати історію" : "Історія"} ({history.length}/
          {MAX_HISTORY_ITEMS})
        </Button>
      </div>

      <div
        className={clsx(styles.dropzone, isDragging && styles.dropzoneDragging)}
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
        <div className={styles.dropzoneLead}>
          <FileUp
            size={24}
            strokeWidth={1.8}
            className={styles.dropzoneIcon}
            aria-hidden="true"
          />
          <div className={styles.dropzoneText}>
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
        </div>
        <Button
          variant="secondary"
          className={styles.dropzoneBtn}
          isLoading={isParsing}
          onClick={() => fileInputRef.current?.click()}
        >
          Обрати .docx файл
        </Button>
      </div>

      {parseError && (
        <div className={styles.error} role="alert">
          {parseError}
        </div>
      )}

      {parsedPreview && (
        <div className={styles.preview}>
          <div className={styles.previewHeader}>
            <div>
              <span className={styles.parsedBadge}>Файл розпізнано</span>
              <div className={styles.fileName}>{parsedPreview.sourceName}</div>
            </div>
            <Tooltip content="Закрити">
              <Button
                variant="iconClose"
                aria-label="Закрити попередній перегляд файлу"
                onClick={() => setParsedPreviewState(null)}
              >
                <X size={16} strokeWidth={2} />
              </Button>
            </Tooltip>
          </div>

          <div className={styles.meta}>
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
              <span className={styles.discountBadge}>Зі знижкою</span>
            )}
          </div>

          {parsedPreview.data.hasDiscount && (
            <p className={styles.note}>
              Відсоток знижки відновлено зі суми знижки у файлі (можливе
              округлення ±0.01%). Для 100% точності використовуйте історію
              нижче.
            </p>
          )}

          <div className={styles.actionsGrid}>
            <div className={styles.actionBox}>
              <Button
                variant="primary"
                fullWidth
                leftIcon={<Pencil size={15} strokeWidth={2} />}
                onClick={() =>
                  onRequestLoad(parsedPreview, "edit", "з файлу .docx")
                }
              >
                Редагувати
              </Button>
              <span className={styles.actionHint}>
                Залишає оригінальний № накладної, дату та назву файлу — зручно,
                щоб виправити помилку або додати товар.
              </span>
            </div>
            <div className={styles.actionBox}>
              <Button
                variant="secondary"
                fullWidth
                leftIcon={<Copy size={15} strokeWidth={2} />}
                onClick={() =>
                  onRequestLoad(parsedPreview, "duplicate", "з файлу .docx")
                }
              >
                Дублювати
              </Button>
              <span className={styles.actionHint}>
                Копіює товари та реквізити, але підставляє наступний № накладної
                й сьогоднішню дату — для нової схожої накладної.
              </span>
            </div>
          </div>
        </div>
      )}

      {isHistoryOpen && (
        <div className={styles.historyPanel}>
          <div className={styles.historyLegend}>
            <span>
              <strong>Редагувати</strong> — залишає № і дату накладної.
            </span>
            <span>
              <strong>Дублювати</strong> — підставляє наступний № і сьогоднішню
              дату.
            </span>
          </div>

          {history.length === 0 ? (
            <p className={styles.historyEmpty}>
              Історія поки порожня. Вона автоматично зберігатиме останні{" "}
              {MAX_HISTORY_ITEMS} створених накладних із точними значеннями
              (включно зі знижками).
            </p>
          ) : (
            <ul className={styles.historyList}>
              {history.map((record) => {
                const preview = recordToPreview(record);
                return (
                  <li key={record.id} className={styles.historyItem}>
                    <div className={styles.historyItemInfo}>
                      <div className={styles.historyItemTitle}>
                        <strong>№ {record.data.invoiceNumber}</strong>
                        <span className={styles.historyDot}>•</span>
                        <span>
                          {formatShortInvoiceDate(record.data.invoiceDate)}
                        </span>
                        <span className={styles.historyDot}>•</span>
                        <span>{record.data.buyer}</span>
                        {record.data.hasDiscount && (
                          <span className={styles.discountBadge}>
                            Зі знижкою
                          </span>
                        )}
                      </div>
                      <div className={styles.historyItemMeta}>
                        <span>{record.data.fileName}</span>
                        <span>{record.itemCount} поз.</span>
                        <span>
                          {formatMoney(parseFloat(record.totalSum))} грн
                        </span>
                        <span className={styles.historySavedAt}>
                          Збережено: {formatSavedDate(record.savedAt)}
                        </span>
                      </div>
                    </div>

                    <div className={styles.historyItemActions}>
                      <Tooltip content="Завантажити з оригінальним № і датою, щоб виправити цю накладну">
                        <Button
                          variant="primary"
                          size="sm"
                          leftIcon={<Pencil size={14} strokeWidth={2} />}
                          onClick={() =>
                            onRequestLoad(preview, "edit", "з історії браузера")
                          }
                        >
                          Редагувати
                        </Button>
                      </Tooltip>
                      <Tooltip content="Скопіювати товари і реквізити з новим № та сьогоднішньою датою">
                        <Button
                          variant="secondary"
                          size="sm"
                          leftIcon={<Copy size={14} strokeWidth={2} />}
                          onClick={() =>
                            onRequestLoad(
                              preview,
                              "duplicate",
                              "з історії браузера"
                            )
                          }
                        >
                          Дублювати
                        </Button>
                      </Tooltip>
                      <Tooltip content="Видалити з історії">
                        <Button
                          variant="iconDanger"
                          aria-label={`Видалити накладну № ${record.data.invoiceNumber} з історії`}
                          onClick={() => onRequestDeleteHistory(record)}
                        >
                          <X size={16} strokeWidth={2} />
                        </Button>
                      </Tooltip>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <div className={styles.storagePanel}>
            <div className={styles.storageHeader}>
              <span>
                Сховище браузера: {formatBytes(storageUsage.usedBytes)} / ~
                {formatBytes(storageUsage.estimatedQuotaBytes)} (
                {storageUsage.usagePercent}%)
              </span>
              <span>Підказок товарів: {storageUsage.productsCount}</span>
            </div>
            <div className={styles.storageMeter} aria-hidden="true">
              <div
                className={clsx(
                  styles.storageMeterFill,
                  storageUsage.isCritical
                    ? styles.storageMeterCritical
                    : storageUsage.isNearLimit && styles.storageMeterWarning
                )}
                style={{ width: `${Math.max(storageUsage.usagePercent, 1)}%` }}
              />
            </div>
            {storageUsage.productsCount > 0 && (
              <div className={styles.storageActions}>
                <Button
                  variant="dangerOutline"
                  size="sm"
                  onClick={onRequestClearOldSuggestions}
                >
                  Очистити старі підказки (50%)
                </Button>
                <Button
                  variant="ghostDanger"
                  size="sm"
                  onClick={onRequestClearAllSuggestions}
                >
                  Очистити всі підказки
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
