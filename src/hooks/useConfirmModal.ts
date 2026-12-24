import { useCallback, useState, type ReactNode } from "react";
import type { ConfirmModalVariant } from "../components/ConfirmModal/ConfirmModal";

export interface ConfirmModalConfig {
  variant: ConfirmModalVariant;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
}

export function useConfirmModal() {
  const [modalState, setModalState] = useState<ConfirmModalConfig | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const openModal = useCallback((config: ConfirmModalConfig) => {
    setModalState(config);
    setIsModalOpen(true);
  }, []);

  const closeModal = useCallback(() => {
    setIsModalOpen(false);
  }, []);

  return {
    modalState,
    isModalOpen,
    openModal,
    closeModal,
  };
}
