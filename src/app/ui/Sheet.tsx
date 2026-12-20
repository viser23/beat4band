import type { ComponentChildren } from 'preact';
import { X } from 'lucide-preact';
import { useEffect, useRef } from 'preact/hooks';

/** Bottom sheet built on the native modal <dialog> (focus trap, Escape, backdrop). */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ComponentChildren }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      class="sheet"
      aria-label={title}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div class="sheet-handle" aria-hidden="true" />
      <div class="sheet-head">
        <h2>{title}</h2>
        <button type="button" class="btn-icon" aria-label="Chiudi" onClick={onClose}>
          <X size={22} />
        </button>
      </div>
      {open && children}
    </dialog>
  );
}
