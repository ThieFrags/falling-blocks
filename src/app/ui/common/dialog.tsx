/** окно поверх игры */
import { useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';

interface DialogProps {
  id: string;
  title: string;
  closeLabel: string;
  onClose: () => void;
  children: ReactNode;
}

// Открыто, пока его рисуют. Закрывает сам браузер: по Esc или через close(), а onClose убирает его со страницы.
export function Dialog({ id, title, closeLabel, onClose, children }: DialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => dialog.current!.showModal(), []);

  const handleClose = () => {
    // браузер вернул фокус на кнопку, открывшую окно: без этого пробел нажал бы её снова
    (document.activeElement as HTMLElement | null)?.blur();
    onClose();
  };

  return (
    <dialog id={id} aria-labelledby={`${id}Title`} ref={dialog} onClose={handleClose}>
      <div className="dialog-head">
        <h2 id={`${id}Title`}>{title}</h2>
        <button
          className="btn small"
          type="button"
          aria-label={closeLabel}
          onClick={() => dialog.current!.close()}
        >
          ✕
        </button>
      </div>
      {children}
    </dialog>
  );
}
