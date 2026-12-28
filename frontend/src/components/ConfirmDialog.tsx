import { ReactNode, RefObject, useRef } from 'react';
import { Modal } from './Modal';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
  loading?: boolean;
  onConfirm: () => void | Promise<void>;
  onClose: () => void;
  children?: ReactNode;
  initialFocusRef?: RefObject<HTMLElement | null>;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Batal',
  tone = 'primary',
  loading = false,
  onConfirm,
  onClose,
  children,
  initialFocusRef,
}: ConfirmDialogProps) {
  const cancelButtonRef = useRef<HTMLButtonElement>(null);

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!loading) onClose();
      }}
      title={title}
      description={message}
      size="sm"
      closeDisabled={loading}
      closeOnBackdrop={!loading}
      showCloseButton={false}
      initialFocusRef={initialFocusRef || (tone === 'danger' ? cancelButtonRef : undefined)}
      footer={
        <div className="modal-actions">
          <button ref={cancelButtonRef} type="button" className="modal-button modal-button--secondary" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`modal-button modal-button--${tone}`}
            onClick={() => {
              void onConfirm();
            }}
            disabled={loading}
          >
            {loading ? 'Memproses...' : confirmLabel}
          </button>
        </div>
      }
    >
      {children}
    </Modal>
  );
}
