import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, RefreshCw, RotateCcw } from "lucide-react";
import { clearInvoiceDraft } from "../../utils/storage";
import { Button } from "../Button/Button";
import styles from "./ErrorBoundary.module.css";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: "",
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || "Невідома помилка інтерфейсу.",
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("Неперехоплена помилка додатку:", error, info.componentStack);
  }

  handleReload = (): void => {
    window.location.reload();
  };

  handleResetDraftAndReload = (): void => {
    clearInvoiceDraft();
    window.location.reload();
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <main className={styles.wrapper} role="alert">
        <section className={styles.card}>
          <div className={styles.header}>
            <span className={styles.icon} aria-hidden="true">
              <AlertTriangle size={22} strokeWidth={2} />
            </span>
            <div>
              <h1 className={styles.title}>Сталася несподівана помилка</h1>
              <p className={styles.subtitle}>
                Інтерфейс не зміг коректно відобразитися. Ваші збережені файли
                та історія накладних залишаються у браузері.
              </p>
            </div>
          </div>

          <p className={styles.description}>
            Спробуйте перезавантажити сторінку. Якщо помилка повторюється,
            можливо, пошкоджено локальну чернетку — скористайтеся кнопкою
            скидання чернетки нижче (історія та налаштування не видаляться).
          </p>

          {this.state.errorMessage && (
            <details className={styles.details}>
              <summary className={styles.summary}>Технічні деталі</summary>
              <code className={styles.errorCode}>
                {this.state.errorMessage}
              </code>
            </details>
          )}

          <div className={styles.actions}>
            <Button
              variant="primary"
              leftIcon={<RefreshCw size={16} strokeWidth={2} />}
              onClick={this.handleReload}
            >
              Перезавантажити сторінку
            </Button>
            <Button
              variant="dangerOutline"
              leftIcon={<RotateCcw size={16} strokeWidth={2} />}
              onClick={this.handleResetDraftAndReload}
            >
              Скинути чернетку і перезавантажити
            </Button>
          </div>
        </section>
      </main>
    );
  }
}
