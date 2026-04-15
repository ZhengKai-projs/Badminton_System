'use client';

import Modal from './Modal';
import type { RecurrenceScope } from '@/types';

interface Props {
  open: boolean;
  mode: 'edit' | 'delete';
  onConfirm: (scope: RecurrenceScope) => void;
  onCancel: () => void;
}

const SCOPES: { scope: RecurrenceScope; editLabel: string; deleteLabel: string }[] = [
  { scope: 'one',       editLabel: 'Just this session',              deleteLabel: 'Just this session' },
  { scope: 'following', editLabel: 'This and all following sessions', deleteLabel: 'This and all following sessions' },
  { scope: 'all',       editLabel: 'All sessions in the series',     deleteLabel: 'All sessions in the series' },
];

export default function RecurrenceEditDialog({ open, mode, onConfirm, onCancel }: Props) {
  const title = mode === 'delete' ? 'Delete recurring session' : 'Edit recurring session';

  return (
    <Modal open={open} title={title} onClose={onCancel} maxWidth={400}
      footer={<button className="btn btn-secondary" onClick={onCancel}>Cancel</button>}>
      <p className="text-sm text-muted" style={{ marginBottom: 14 }}>
        {mode === 'delete' ? 'Which sessions do you want to delete?' : 'Which sessions do you want to edit?'}
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {SCOPES.map(({ scope, editLabel, deleteLabel }) => (
          <button
            key={scope}
            className="btn btn-secondary"
            style={{ justifyContent: 'flex-start', textAlign: 'left', padding: '10px 14px' }}
            onClick={() => onConfirm(scope)}
          >
            {mode === 'delete' ? deleteLabel : editLabel}
          </button>
        ))}
      </div>
    </Modal>
  );
}
