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
    setStorageUsage(getLocalStorageUsage());
  }, []);

  const syncAfterGeneration = useCallback(
    (
      nextProducts: string[],
      nextHistory: SavedInvoiceRecord[],
      quotaExceeded: boolean
    ) => {
      setProducts(nextProducts);
      setHistory(nextHistory);
      setQuotaHit(quotaExceeded);
      setStorageUsage(getLocalStorageUsage());
    },
    []
  );

  const deleteHistoryRecord = useCallback((id: string) => {
    const nextHistory = removeInvoiceFromHistory(id);
    setHistory(nextHistory);
    setQuotaHit(false);
    setStorageUsage(getLocalStorageUsage());
  }, []);

  const clearOldSuggestions = useCallback((): number => {
    const { products: nextProducts, removedCount } =
      clearOldProductSuggestions(0.5);
    setProducts(nextProducts);
    setQuotaHit(false);
    setStorageUsage(getLocalStorageUsage());
    return removedCount;
  }, []);

  const clearAllSuggestions = useCallback((): number => {
    const { products: nextProducts, removedCount } =
      clearAllProductSuggestions();
    setProducts(nextProducts);
    setQuotaHit(false);
    setStorageUsage(getLocalStorageUsage());
    return removedCount;
  }, []);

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
