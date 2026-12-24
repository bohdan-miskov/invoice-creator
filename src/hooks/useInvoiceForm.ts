import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ActiveLoadedBanner } from "../components/InvoiceForm/InvoiceForm";
import type {
  InvoiceFormData,
  LoadMode,
  ParsedInvoicePreview,
  ProductItem,
  ProductItemField,
} from "../types/invoice";
import { calculateInvoiceTotals, isItemEmpty } from "../utils/calculations";
import { getTodayDateString } from "../utils/date";
import {
  clearInvoiceDraft,
  loadAppSettings,
  loadInvoiceDraft,
  loadInvoiceNumber,
  saveInvoiceDraft,
} from "../utils/storage";

let nextItemId = 1;

function createEmptyItem(): ProductItem {
  return {
    id: nextItemId++,
    productName: "",
    qty: "",
    measurementUnit: "",
    price: "",
    discount: "",
  };
}

function createInitialFormData(): InvoiceFormData {
  const settings = loadAppSettings();
  return {
    fileName: settings.defaultFileName,
    supplier: settings.defaultSupplier,
    buyer: settings.defaultBuyer,
    invoiceNumber: loadInvoiceNumber(),
    invoiceDate: getTodayDateString(),
    hasDiscount: false,
  };
}

function createInitialState(): {
  formData: InvoiceFormData;
  items: ProductItem[];
  restoredDraft: boolean;
} {
  const draft = loadInvoiceDraft();
  if (!draft) {
    return {
      formData: createInitialFormData(),
      items: [createEmptyItem()],
      restoredDraft: false,
    };
  }

  return {
    formData: {
      fileName: draft.fileName,
      supplier: draft.supplier,
      buyer: draft.buyer,
      invoiceNumber: draft.invoiceNumber,
      invoiceDate: draft.invoiceDate,
      hasDiscount: draft.hasDiscount,
    },
    items:
      draft.items.length > 0
        ? draft.items.map((item) => ({
            id: nextItemId++,
            productName: item.productName,
            qty: item.qty,
            measurementUnit: item.measurementUnit,
            price: item.price,
            discount: item.discount,
          }))
        : [createEmptyItem()],
    restoredDraft: true,
  };
}

function isDefaultFormState(
  formData: InvoiceFormData,
  items: ProductItem[]
): boolean {
  const settings = loadAppSettings();
  return (
    formData.fileName === settings.defaultFileName &&
    formData.supplier === settings.defaultSupplier &&
    formData.buyer === settings.defaultBuyer &&
    !formData.hasDiscount &&
    items.length === 1 &&
    isItemEmpty(items[0])
  );
}

const DRAFT_SAVE_DEBOUNCE_MS = 250;

export function useInvoiceForm(onDraftSaved?: () => void) {
  const [state, setState] = useState(createInitialState);
  const { formData, items, restoredDraft } = state;
  const skipNextDraftSaveRef = useRef(false);

  const [activeBanner, setActiveBanner] = useState<ActiveLoadedBanner | null>(
    null
  );
  const [pendingFocusItemId, setPendingFocusItemId] = useState<number | null>(
    null
  );

  const totals = useMemo(
    () => calculateInvoiceTotals(items, formData.hasDiscount),
    [items, formData.hasDiscount]
  );

  // Auto-save form draft with debounce
  useEffect(() => {
    if (skipNextDraftSaveRef.current) {
      skipNextDraftSaveRef.current = false;
      return;
    }

    const timer = window.setTimeout(() => {
      if (isDefaultFormState(formData, items)) {
        clearInvoiceDraft();
      } else {
        saveInvoiceDraft({
          ...formData,
          items: items.map((item) => ({
            productName: item.productName,
            qty: item.qty,
            measurementUnit: item.measurementUnit,
            price: item.price,
            discount: item.discount,
          })),
        });
      }
      onDraftSaved?.();
    }, DRAFT_SAVE_DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timer);
    };
  }, [formData, items, onDraftSaved]);

  const handleFieldChange = useCallback(
    <K extends keyof InvoiceFormData>(field: K, value: InvoiceFormData[K]) => {
      setState((prev) => ({
        ...prev,
        formData: { ...prev.formData, [field]: value },
      }));
    },
    []
  );

  const handleItemChange = useCallback(
    (id: number, field: ProductItemField, value: string) => {
      setState((prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          item.id === id ? { ...item, [field]: value } : item
        ),
      }));
    },
    []
  );

  const handleAddRow = useCallback(() => {
    const newItem = createEmptyItem();
    setState((prev) => ({
      ...prev,
      items: [...prev.items, newItem],
    }));
    setPendingFocusItemId(newItem.id);
  }, []);

  const handleDuplicateRow = useCallback((id: number) => {
    const newId = nextItemId++;
    setState((prev) => {
      const idx = prev.items.findIndex((item) => item.id === id);
      if (idx === -1) return prev;
      const source = prev.items[idx];
      const clone: ProductItem = {
        ...source,
        id: newId,
      };
      const nextItems = [...prev.items];
      nextItems.splice(idx + 1, 0, clone);
      return {
        ...prev,
        items: nextItems,
      };
    });
    setPendingFocusItemId(newId);
  }, []);

  const handleMoveRow = useCallback((id: number, direction: "up" | "down") => {
    setState((prev) => {
      const idx = prev.items.findIndex((item) => item.id === id);
      if (idx === -1) return prev;
      const targetIdx = direction === "up" ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= prev.items.length) return prev;
      const nextItems = [...prev.items];
      const [moved] = nextItems.splice(idx, 1);
      nextItems.splice(targetIdx, 0, moved);
      return {
        ...prev,
        items: nextItems,
      };
    });
  }, []);

  const clearPendingFocus = useCallback(() => {
    setPendingFocusItemId(null);
  }, []);

  const deleteItemById = useCallback((id: number) => {
    setState((prev) => {
      if (prev.items.length <= 1) return prev;
      return {
        ...prev,
        items: prev.items.filter((item) => item.id !== id),
      };
    });
  }, []);

  const resetForm = useCallback(() => {
    skipNextDraftSaveRef.current = true;
    clearInvoiceDraft();
    setState({
      formData: createInitialFormData(),
      items: [createEmptyItem()],
      restoredDraft: false,
    });
    setActiveBanner(null);
    onDraftSaved?.();
  }, [onDraftSaved]);

  const applyLoadedInvoice = useCallback(
    (preview: ParsedInvoicePreview, mode: LoadMode): string => {
      const nextInvoiceNumber =
        mode === "duplicate" ? loadInvoiceNumber() : preview.data.invoiceNumber;
      const nextInvoiceDate =
        mode === "duplicate" ? getTodayDateString() : preview.data.invoiceDate;

      setState({
        formData: {
          fileName: preview.data.fileName,
          supplier: preview.data.supplier,
          buyer: preview.data.buyer,
          invoiceNumber: nextInvoiceNumber,
          invoiceDate: nextInvoiceDate,
          hasDiscount: preview.data.hasDiscount,
        },
        items:
          preview.data.items.length > 0
            ? preview.data.items.map((item) => ({
                id: nextItemId++,
                productName: item.productName,
                qty: item.qty,
                measurementUnit: item.measurementUnit,
                price: item.price,
                discount: item.discount,
              }))
            : [createEmptyItem()],
        restoredDraft: false,
      });

      setActiveBanner({
        mode,
        invoiceNumber: preview.data.invoiceNumber || "—",
      });

      return nextInvoiceNumber;
    },
    []
  );

  return {
    formData,
    items,
    totals,
    restoredDraft,
    pendingFocusItemId,
    clearPendingFocus,
    activeBanner,
    setActiveBanner,
    handleFieldChange,
    handleItemChange,
    handleAddRow,
    handleDuplicateRow,
    handleMoveRow,
    deleteItemById,
    resetForm,
    applyLoadedInvoice,
  };
}
