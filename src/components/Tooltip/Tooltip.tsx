import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import clsx from "clsx";
import styles from "./Tooltip.module.css";

export type TooltipPlacement = "top" | "bottom" | "left" | "right";

interface TooltipProps {
  content: ReactNode;
  placement?: TooltipPlacement;
  delay?: number;
  disabled?: boolean;
  className?: string;
  children: ReactNode;
}

interface TooltipCoords {
  top: number;
  left: number;
  resolvedPlacement: TooltipPlacement;
}

const GAP_PX = 8;
const EDGE_PADDING_PX = 8;

function getEffectiveZoom(el: Element): number {
  const cssZoom = (el as Element & { currentCSSZoom?: number })
    .currentCSSZoom;
  if (typeof cssZoom === "number" && cssZoom > 0) {
    return cssZoom;
  }
  const computed = parseFloat(getComputedStyle(document.documentElement).zoom);
  return Number.isFinite(computed) && computed > 0 ? computed : 1;
}

function computePosition(
  triggerRect: DOMRect,
  tooltipRect: DOMRect,
  preferred: TooltipPlacement,
  zoom: number
): TooltipCoords {
  const viewportW = window.innerWidth / zoom;
  const viewportH = window.innerHeight / zoom;

  const tTop = triggerRect.top / zoom;
  const tBottom = triggerRect.bottom / zoom;
  const tLeft = triggerRect.left / zoom;
  const tRight = triggerRect.right / zoom;
  const tCenterX = (tLeft + tRight) / 2;
  const tCenterY = (tTop + tBottom) / 2;

  const tipW = tooltipRect.width / zoom;
  const tipH = tooltipRect.height / zoom;

  let resolvedPlacement = preferred;

  const fitsTop = tTop - GAP_PX - tipH >= EDGE_PADDING_PX;
  const fitsBottom = tBottom + GAP_PX + tipH <= viewportH - EDGE_PADDING_PX;
  const fitsLeft = tLeft - GAP_PX - tipW >= EDGE_PADDING_PX;
  const fitsRight = tRight + GAP_PX + tipW <= viewportW - EDGE_PADDING_PX;

  if (preferred === "top" && !fitsTop && fitsBottom) {
    resolvedPlacement = "bottom";
  } else if (preferred === "bottom" && !fitsBottom && fitsTop) {
    resolvedPlacement = "top";
  } else if (preferred === "left" && !fitsLeft && fitsRight) {
    resolvedPlacement = "right";
  } else if (preferred === "right" && !fitsRight && fitsLeft) {
    resolvedPlacement = "left";
  }

  let top = 0;
  let left = 0;

  if (resolvedPlacement === "top") {
    top = tTop - GAP_PX - tipH;
    left = tCenterX - tipW / 2;
  } else if (resolvedPlacement === "bottom") {
    top = tBottom + GAP_PX;
    left = tCenterX - tipW / 2;
  } else if (resolvedPlacement === "left") {
    top = tCenterY - tipH / 2;
    left = tLeft - GAP_PX - tipW;
  } else {
    top = tCenterY - tipH / 2;
    left = tRight + GAP_PX;
  }

  const maxLeft = Math.max(EDGE_PADDING_PX, viewportW - tipW - EDGE_PADDING_PX);
  const maxTop = Math.max(EDGE_PADDING_PX, viewportH - tipH - EDGE_PADDING_PX);

  left = Math.min(Math.max(left, EDGE_PADDING_PX), maxLeft);
  top = Math.min(Math.max(top, EDGE_PADDING_PX), maxTop);

  return { top, left, resolvedPlacement };
}

export function Tooltip({
  content,
  placement = "top",
  delay = 220,
  disabled = false,
  className,
  children,
}: TooltipProps) {
  const tooltipId = useId();
  const triggerRef = useRef<HTMLSpanElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const showTimerRef = useRef<number | null>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState<TooltipCoords | null>(null);

  const clearTimer = useCallback(() => {
    if (showTimerRef.current !== null) {
      window.clearTimeout(showTimerRef.current);
      showTimerRef.current = null;
    }
  }, []);

  const hide = useCallback(() => {
    clearTimer();
    setIsOpen(false);
    setCoords(null);
  }, [clearTimer]);

  const scheduleShow = useCallback(() => {
    if (disabled || !content) return;
    clearTimer();
    if (delay <= 0) {
      setIsOpen(true);
      return;
    }
    showTimerRef.current = window.setTimeout(() => {
      showTimerRef.current = null;
      setIsOpen(true);
    }, delay);
  }, [clearTimer, content, delay, disabled]);

  useEffect(() => () => clearTimer(), [clearTimer]);

  useLayoutEffect(() => {
    if (!isOpen || !triggerRef.current || !tooltipRef.current) return;

    const update = () => {
      if (!triggerRef.current || !tooltipRef.current) return;
      const zoom = getEffectiveZoom(triggerRef.current);
      const next = computePosition(
        triggerRef.current.getBoundingClientRect(),
        tooltipRef.current.getBoundingClientRect(),
        placement,
        zoom
      );
      setCoords(next);
    };

    update();
  }, [isOpen, placement, content]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        hide();
      }
    };

    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, hide]);

  const shouldRender = isOpen && !disabled && Boolean(content);

  return (
    <span
      ref={triggerRef}
      className={clsx(styles.trigger, className)}
      aria-describedby={shouldRender ? tooltipId : undefined}
      onPointerEnter={(e) => {
        if (e.pointerType !== "touch") {
          scheduleShow();
        }
      }}
      onPointerLeave={hide}
      onPointerDown={hide}
      onFocusCapture={scheduleShow}
      onBlurCapture={hide}
    >
      {children}
      {shouldRender &&
        createPortal(
          <div
            ref={tooltipRef}
            id={tooltipId}
            role="tooltip"
            className={clsx(
              styles.tooltip,
              coords && styles.visible,
              coords && styles[coords.resolvedPlacement]
            )}
            style={
              coords
                ? { top: `${coords.top}px`, left: `${coords.left}px` }
                : { top: "-9999px", left: "-9999px" }
            }
          >
            {content}
          </div>,
          document.body
        )}
    </span>
  );
}
