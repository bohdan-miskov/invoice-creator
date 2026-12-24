import type { StorageUsageInfo } from "../types/invoice";
import { formatBytes } from "../utils/calculations";

interface StorageNoticeProps {
  usage: StorageUsageInfo;
  forceShow?: boolean;
  onClearOldSuggestions: () => void;
}

export function StorageNotice({
  usage,
  forceShow = false,
  onClearOldSuggestions,
}: StorageNoticeProps) {
  if (!usage.isNearLimit && !forceShow) {
    return null;
  }

  return (
    <div
      className={`storage-alert ${
        usage.isCritical || forceShow ? "storage-alert--critical" : ""
      }`}
      role="alert"
    >
      <div className="storage-alert-content">
        <strong>
          {usage.isCritical || forceShow
            ? "Локальне сховище браузера майже заповнене"
            : "Локальне сховище браузера заповнюється"}
        </strong>
        <span>
          Використано {formatBytes(usage.usedBytes)} з ~
          {formatBytes(usage.estimatedQuotaBytes)} ({usage.usagePercent}%).
          Збережено підказок товарів: {usage.productsCount}.
        </span>
      </div>
      {usage.productsCount > 0 && (
        <button
          type="button"
          className="btn-danger-outline"
          onClick={onClearOldSuggestions}
        >
          Очистити половину підказок
        </button>
      )}
    </div>
  );
}
