import clsx from "clsx";
import { AlertTriangle } from "lucide-react";
import type { StorageUsageInfo } from "../../types/invoice";
import { formatBytes } from "../../utils/calculations";
import btn from "../../styles/buttons.module.css";
import styles from "./StorageNotice.module.css";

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
      className={clsx(
        styles.alert,
        (usage.isCritical || forceShow) && styles.critical
      )}
      role="alert"
    >
      <div className={styles.lead}>
        <AlertTriangle size={18} strokeWidth={2} className={styles.icon} />
        <div className={styles.content}>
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
      </div>
      {usage.productsCount > 0 && (
        <button
          type="button"
          className={clsx(btn.dangerOutline, btn.sm)}
          onClick={onClearOldSuggestions}
        >
          Очистити половину підказок
        </button>
      )}
    </div>
  );
}
