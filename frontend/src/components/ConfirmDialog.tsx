import { useState, type ReactNode } from 'react';
import { Dialog } from './Dialog';
import { Button, ErrorAlert, errorMessage } from './ui';

interface ConfirmDialogProps {
  title: string;
  message: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}

/** "Are you sure?" dialog for destructive actions; shows the error if the action fails. */
export function ConfirmDialog({ title, message, confirmLabel, cancelLabel = 'Go back', onConfirm, onClose }: ConfirmDialogProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const confirm = async () => {
    setBusy(true);
    setError('');
    try {
      await onConfirm();
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <Dialog title={title} onClose={onClose} size="sm">
      <div className="space-y-5">
        <div className="text-sm text-stone-600">{message}</div>
        {error && <ErrorAlert message={error} />}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            {cancelLabel}
          </Button>
          <Button variant="danger" onClick={confirm} disabled={busy}>
            {busy ? 'Working…' : confirmLabel}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
