import type { InvoiceTotals } from "../types/invoice";
import { formatMoney } from "../utils/calculations";
import { sumToWordsUA } from "../utils/sumToWordsUa";

interface InvoiceSummaryProps {
  totals: InvoiceTotals;
  hasDiscount: boolean;
}

export function InvoiceSummary({ totals, hasDiscount }: InvoiceSummaryProps) {
  const words =
    totals.validRowsCount > 0 ? sumToWordsUA(totals.totalFinal) : "";

  return (
    <div className="invoice-summary" aria-live="polite">
      <div className="invoice-summary-rows">
        <div className="summary-line">
          <span>Заповнених позицій:</span>
          <strong>{totals.validRowsCount}</strong>
        </div>

        {hasDiscount && (
          <>
            <div className="summary-line">
              <span>Сума без знижки:</span>
              <span>{formatMoney(totals.totalBeforeDiscount)} грн</span>
            </div>
            <div className="summary-line summary-line--discount">
              <span>Загальна знижка:</span>
              <span>-{formatMoney(totals.totalDiscount)} грн</span>
            </div>
          </>
        )}

        <div className="summary-line summary-line--total">
          <span>Разом до сплати:</span>
          <strong>{formatMoney(totals.totalFinal)} грн</strong>
        </div>
      </div>

      {words && <div className="summary-words">{words}</div>}
    </div>
  );
}
