"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** A sheet over the tower. The browser keeps the keyboard inside it, and Esc or a tap beside it closes it. */
export default function Sheet({ name, className, onClose, children }: { name: string; className: string; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = box.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog ref={box} className={`tw-sheet ${className}`} aria-label={name} onClose={onClose} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div>
        <button className="tw-shut" aria-label="Close" onClick={onClose}>
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="m3.5 3.5 9 9m0-9-9 9" />
          </svg>
        </button>
        {children}
      </div>
    </dialog>
  );
}
