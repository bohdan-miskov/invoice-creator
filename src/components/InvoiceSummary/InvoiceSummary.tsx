import clsx from "clsx";
import type { InvoiceTotals } from "../../types/invoice";
import { formatMoney } from "../../utils/calculations";
import { sumToWordsUA } from "../../utils/sumToWordsUa";
import styles from "./InvoiceSummary.module.css";

interface InvoiceSummaryProps {
  totals: InvoiceTotals;
  hasDiscount: boolean;
}

export function InvoiceSummary({ totals, hasDiscount }: InvoiceSummaryProps) {
  const words =
    totals.validRowsCount > 0 ? sumToWordsUA(totals.totalFinal) : "";

  return (
    <div className={styles.summary} aria-live="polite">
      <div className={styles.rows}>
        <div className={styles.line}>
          <span>Заповнених позицій:</span>
          <strong>{totals.validRowsCount}</strong>
        </div>

        {hasDiscount && (
          <>
            <div className={styles.line}>
              <span>Сума без знижки:</span>
              <span>{formatMoney(totals.totalBeforeDiscount)} грн</span>
            </div>
            <div className={clsx(styles.line, styles.discount)}>
              <span>Загальна знижка:</span>
              <span>-{formatMoney(totals.totalDiscount)} грн</span>
            </div>
          </>
        )}

        <div className={clsx(styles.line, styles.total)}>
          <span>Разом до сплати:</span>
          <strong>{formatMoney(totals.totalFinal)} грн</strong>
        </div>
      </div>

      {words && <div className={styles.words}>{words}</div>}
    </div>
  );
}
