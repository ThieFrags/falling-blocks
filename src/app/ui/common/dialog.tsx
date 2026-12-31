/** окно поверх игры */
import { useLayoutEffect, useRef } from 'react';
import type { ReactNode, RefObject } from 'react';
import { dropFocus } from '../../common/dom';
import { closeDialog } from '../state';

interface DialogProps {
  id: string;
  title: string;
  closeLabel?: string; // подпись крестика; без неё крестика нет
  aside?: ReactNode; // рядом с заголовком
  footer?: ReactNode;
  page?: number | string; // сменилась: прокрутить наверх
  focus?: RefObject<HTMLElement | null>; // что выбрать при открытии, иначе первую кнопку
  canCancel?: () => boolean; // закрывать ли по Esc
  children: ReactNode;
}

// Открыто, пока его рисуют: closeDialog убирает его со страницы, и браузер сам снимает фокус.
export function Dialog({
  id,
  title,
  closeLabel,
  aside,
  footer,
  page,
  focus,
  canCancel,
  children,
}: DialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    dialog.current!.showModal();
    focus?.current?.focus();
  }, [focus]);

  useLayoutEffect(() => {
    dialog.current!.scrollTop = 0;
  }, [page]);

  // По Esc окно закрывает сам браузер и возвращает фокус на кнопку, которая его открыла:
  // без blur пробел нажал бы её снова.
  const handleClose = () => {
    dropFocus();
    closeDialog();
  };

  return (
    <dialog
      id={id}
      aria-labelledby={`${id}Title`}
      ref={dialog}
      onClose={handleClose}
      onCancel={e => {
        if (canCancel && !canCancel()) e.preventDefault();
      }}
    >
      <div className="dialog-head">
        <h2 id={`${id}Title`}>{title}</h2>
        {aside}
        {closeLabel && (
          <button className="btn small" type="button" aria-label={closeLabel} onClick={closeDialog}>
            ✕
          </button>
        )}
      </div>
      {children}
      {footer && <div className="dialog-foot">{footer}</div>}
    </dialog>
  );
}
