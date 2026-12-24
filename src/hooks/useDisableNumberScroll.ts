import { useEffect } from "react";

// Prevent mouse wheel scrolling from accidentally changing focused number inputs
export function useDisableNumberScroll(): void {
  useEffect(() => {
    function handleWheel() {
      const active = document.activeElement;
      if (active instanceof HTMLInputElement && active.type === "number") {
        active.blur();
      }
    }

    document.addEventListener("wheel", handleWheel, {
      passive: true,
      capture: true,
    });
    return () =>
      document.removeEventListener("wheel", handleWheel, { capture: true });
  }, []);
}
