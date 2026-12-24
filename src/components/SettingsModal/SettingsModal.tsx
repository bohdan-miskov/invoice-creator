import { useId, useState, type FormEvent } from "react";
import clsx from "clsx";
import { RotateCcw, Settings } from "lucide-react";
import type { AppSettings } from "../../types/invoice";
import { DEFAULT_APP_SETTINGS } from "../../utils/storage";
import {
  applyUiScale,
  MAX_UI_SCALE,
  MIN_UI_SCALE,
  UI_SCALE_PRESETS,
} from "../../utils/uiScale";
import { Button } from "../Button/Button";
import { Modal } from "../Modal/Modal";
import styles from "./SettingsModal.module.css";

interface SettingsModalProps {
  isOpen: boolean;
  settings: AppSettings;
  onSave: (next: AppSettings) => void;
  onClose: () => void;
}

interface SettingsFormContentProps {
  titleId: string;
  initialSettings: AppSettings;
  onSave: (next: AppSettings) => void;
  onClose: () => void;
}

function SettingsFormContent({
  titleId,
  initialSettings,
  onSave,
  onClose,
}: SettingsFormContentProps) {
  const [step, setStep] = useState(String(initialSettings.invoiceNumberStep));
  const [defaultFileName, setDefaultFileName] = useState(
    initialSettings.defaultFileName
  );
  const [defaultSupplier, setDefaultSupplier] = useState(
    initialSettings.defaultSupplier
  );
  const [defaultBuyer, setDefaultBuyer] = useState(
    initialSettings.defaultBuyer
  );
  const [uiScale, setUiScale] = useState(initialSettings.uiScale);

  function updateScale(nextScale: number) {
    setUiScale(nextScale);
    applyUiScale(nextScale);
  }

  function handleResetDefaults() {
    setStep(String(DEFAULT_APP_SETTINGS.invoiceNumberStep));
    setDefaultFileName(DEFAULT_APP_SETTINGS.defaultFileName);
    setDefaultSupplier(DEFAULT_APP_SETTINGS.defaultSupplier);
    setDefaultBuyer(DEFAULT_APP_SETTINGS.defaultBuyer);
    updateScale(DEFAULT_APP_SETTINGS.uiScale);
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const parsedStep = parseInt(step, 10);
    const validStep =
      Number.isInteger(parsedStep) && parsedStep >= 1
        ? parsedStep
        : DEFAULT_APP_SETTINGS.invoiceNumberStep;

    onSave({
      invoiceNumberStep: validStep,
      defaultFileName:
        defaultFileName.trim() || DEFAULT_APP_SETTINGS.defaultFileName,
      defaultSupplier:
        defaultSupplier.trim() || DEFAULT_APP_SETTINGS.defaultSupplier,
      defaultBuyer: defaultBuyer.trim() || DEFAULT_APP_SETTINGS.defaultBuyer,
      uiScale,
    });
  }

  return (
    <form className={styles.content} onSubmit={handleSubmit}>
      <div className={styles.header}>
        <span className={styles.icon} aria-hidden="true">
          <Settings size={18} strokeWidth={2} />
        </span>
        <div>
          <h2 id={titleId} className={styles.title}>
            Налаштування
          </h2>
          <p className={styles.subtitle}>
            Застосовуються до нових та очищених накладних
          </p>
        </div>
      </div>

      <div className={styles.body}>
        <div className={styles.scaleCard}>
          <div className={styles.scaleHeader}>
            <div className={styles.scaleLabelGroup}>
              <label htmlFor="uiScaleRange" className={styles.fieldLabel}>
                Масштаб сторінки:
              </label>
              <span className={styles.scaleBadge}>{uiScale}%</span>
            </div>
            <div className={styles.presets}>
              {UI_SCALE_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={clsx(
                    styles.presetBtn,
                    uiScale === preset && styles.presetBtnActive
                  )}
                  onClick={() => updateScale(preset)}
                >
                  {preset}%
                </button>
              ))}
            </div>
          </div>
          <input
            id="uiScaleRange"
            type="range"
            min={MIN_UI_SCALE}
            max={MAX_UI_SCALE}
            step={5}
            className={styles.rangeInput}
            value={uiScale}
            onChange={(e) => updateScale(Number(e.target.value))}
          />
          <span className={styles.hint}>
            Пропорційно збільшує шрифти, іконки, кнопки, підказки та ширину
            форми. Змінюється одразу для зручного перегляду.
          </span>
        </div>

        <div className={styles.grid}>
          <label className={styles.field}>
            Крок автонумерації:
            <input
              type="number"
              min="1"
              step="1"
              value={step}
              onChange={(e) => setStep(e.target.value)}
              required
            />
            <span className={styles.hint}>
              На скільки збільшувати наступний № (наприклад, 1 або 43).
            </span>
          </label>

          <label className={styles.field}>
            Ім&apos;я файлу за замовчуванням:
            <input
              type="text"
              value={defaultFileName}
              onChange={(e) => setDefaultFileName(e.target.value)}
              required
            />
          </label>

          <label className={styles.field}>
            Постачальник за замовчуванням:
            <input
              type="text"
              value={defaultSupplier}
              onChange={(e) => setDefaultSupplier(e.target.value)}
              required
            />
          </label>

          <label className={styles.field}>
            Покупець за замовчуванням:
            <input
              type="text"
              value={defaultBuyer}
              onChange={(e) => setDefaultBuyer(e.target.value)}
              required
            />
          </label>
        </div>
      </div>

      <div className={styles.footer}>
        <Button
          variant="ghost"
          size="sm"
          leftIcon={<RotateCcw size={14} strokeWidth={2} />}
          onClick={handleResetDefaults}
        >
          Стандартні значення
        </Button>

        <div className={styles.actions}>
          <Button variant="secondary" onClick={onClose}>
            Скасувати
          </Button>
          <Button type="submit" variant="primary">
            Зберегти
          </Button>
        </div>
      </div>
    </form>
  );
}

export function SettingsModal({
  isOpen,
  settings,
  onSave,
  onClose,
}: SettingsModalProps) {
  const titleId = useId();

  function handleCancel() {
    applyUiScale(settings.uiScale);
    onClose();
  }

  return (
    <Modal isOpen={isOpen} onClose={handleCancel} size="lg" labelledBy={titleId}>
      {isOpen && (
        <SettingsFormContent
          titleId={titleId}
          initialSettings={settings}
          onSave={onSave}
          onClose={handleCancel}
        />
      )}
    </Modal>
  );
}
