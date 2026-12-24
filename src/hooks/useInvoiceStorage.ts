import { useCallback, useState } from "react";
import type { SavedInvoiceRecord, StorageUsageInfo } from "../types/invoice";
import {
  clearAllProductSuggestions,
  clearOldProductSuggestions,
  getLocalStorageUsage,
  loadInvoiceHistory,
  loadProductsFromStorage,
  removeInvoiceFromHistory,
} from "../utils/storage";

export function useInvoiceStorage() {
  const [products, setProducts] = useState<string[]>(() =>
    loadProductsFromStorage()
  );
  const [history, setHistory] = useState<SavedInvoiceRecord[]>(() =>
    loadInvoiceHistory()
  );
  const [storageUsage, setStorageUsage] = useState<StorageUsageInfo>(() =>
    getLocalStorageUsage()
  );
  const [quotaHit, setQuotaHit] = useState(false);

  const refreshStorageUsage = useCallback(() => {
    const nextUsage = getLocalStorageUsage();
    setStorageUsage(nextUsage);
    if (!nextUsage.isCritical) {
      setQuotaHit(false);
    }
  }, []);

  const syncAfterGeneration = useCallback(
    (
      nextProducts: string[],
      nextHistory: SavedInvoiceRecord[],
      quotaExceeded: boolean
    ) => {
      setProducts(nextProducts);
      setHistory(nextHistory);
      if (quotaExceeded) {
        setQuotaHit(true);
      }
      refreshStorageUsage();
    },
    [refreshStorageUsage]
  );

  const deleteHistoryRecord = useCallback(
    (id: string) => {
      const nextHistory = removeInvoiceFromHistory(id);
      setHistory(nextHistory);
      refreshStorageUsage();
    },
    [refreshStorageUsage]
  );

  const clearOldSuggestions = useCallback((): number => {
    const { products: nextProducts, removedCount } =
      clearOldProductSuggestions(0.5);
    setProducts(nextProducts);
    refreshStorageUsage();
    return removedCount;
  }, [refreshStorageUsage]);

  const clearAllSuggestions = useCallback((): number => {
    const { products: nextProducts, removedCount } =
      clearAllProductSuggestions();
    setProducts(nextProducts);
    refreshStorageUsage();
    return removedCount;
  }, [refreshStorageUsage]);

  return {
    products,
    history,
    storageUsage,
    quotaHit,
    refreshStorageUsage,
    syncAfterGeneration,
    deleteHistoryRecord,
    clearOldSuggestions,
    clearAllSuggestions,
  };
}
