"use client";

import { useRef, type RefObject } from "react";

/**
 * Fokus po otwarciu okna. Na dotyku dostaje go samo okno, bo pole wysunęłoby
 * klawiaturę i zasłoniło treść; z myszą i klawiaturą od razu pole.
 */
export function useDialogFocus(field?: RefObject<HTMLElement | null>) {
  const popupRef = useRef<HTMLDivElement>(null);
  const initialFocus = () =>
    window.matchMedia("(pointer: coarse)").matches ? popupRef.current : (field?.current ?? true);
  return { ref: popupRef, initialFocus };
}
