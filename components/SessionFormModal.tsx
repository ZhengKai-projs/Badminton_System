'use client';

import { useState, useEffect } from 'react';
import Modal from './Modal';
import RecurrenceBuilder from './RecurrenceBuilder';
import RecurrenceEditDialog from './RecurrenceEditDialog';
import type { CalEvent, Coach, ClassType, TeamMember, SessionFormData, RecurrenceScope } from '@/types';

interface Props {
  open: boolean;
  event: CalEvent | null;
  initialDate?: string;
  coaches: Coach[];
  classTypes: ClassType[];
  members: TeamMember[];
  onSave: (data: SessionFormData, scope?: RecurrenceScope, originalStart?: string) => Promise<void>;
  onDelete?: (scope: RecurrenceScope, originalStart?: string) => Promise<void>;
  onClose: () => void;
}

export default function SessionFormModal({ open, event, initialDate, coaches, classTypes, members, onSave, onDelete, onClose }: Props) {
  const [date, setDate] = useState('');
  const [startTime, setStartTime] = useState('14:00');
  const [endTime, setEndTime] = useState('16:00');
  const [venue, setVenue] = useState('');
  const [classTypeId, setClassTypeId] = useState<number | ''>('');
  const [coachIds, setCoachIds] = useState<number[]>([]);
  const [memberIds, setMemberIds] = useState<number[]>([]);
  const [status, setStatus] = useState<string>('scheduled');
  const [remarks, setRemarks] = useState('');
  const [rrule, setRrule] = useState<string | null>(null);
  const [recurDialog, setRecurDialog] = useState<{ mode: 'edit' | 'delete' } | null>(null);
  const [saving, setSaving] = useState(false);
  const [conflict, setConflict] = useState(false);

  const isEdit = !!event;
  const isRecurring = !!(event?.isRecurring || event?.masterId);

  useEffect(() => {
    if (!open) return;
    if (event) {
      setDate(event.date);
      setStartTime(event.startTime);
      setEndTime(event.endTime);
      setVenue(event.venue ?? '');
      setClassTypeId(event.classType?.id ?? '');
      setCoachIds(event.coaches.map(c => c.id));
      setMemberIds(event.members.map(m => m.id));
      setStatus(event.status);
      setRemarks(event.remarks ?? '');
      setRrule(null);
    } else {
      setDate(initialDate ?? new Date().toISOString().slice(0, 10));
      setStartTime('14:00');
      setEndTime('16:00');
      setVenue('');
      setClassTypeId('');
      setCoachIds([]);
      setMemberIds([]);
      setStatus('scheduled');
      setRemarks('');
      setRrule(null);
    }
    setConflict(false);
  }, [open, event, initialDate]);

  if (!open) return null;

  const formData = (): SessionFormData => ({
    date,
    start_time: startTime,
    end_time: endTime,
    venue: venue || undefined,
    class_type_id: classTypeId ? Number(classTypeId) : null,
    coach_ids: coachIds,
    member_ids: memberIds,
    status,
    remarks: remarks || undefined,
    rrule,
  });

  const handleSave = () => {
    if (!date || !startTime || !endTime) return;
    if (isRecurring) { setRecurDialog({ mode: 'edit' }); return; }
    doSave();
  };

  const doSave = async (scope?: RecurrenceScope) => {
    setSaving(true);
    try {
      await onSave(formData(), scope, event?.originalStart ?? undefined);
      onClose();
    } finally { setSaving(false); }
  };

  const doDelete = async (scope?: RecurrenceScope) => {
    setSaving(true);
    try {
      await onDelete?.(scope ?? 'one', event?.originalStart ?? undefined);
      onClose();
    } finally { setSaving(false); }
  };

  const handleRecurConfirm = async (scope: RecurrenceScope) => {
    setRecurDialog(null);
    if (recurDialog?.mode === 'delete') await doDelete(scope);
    else await doSave(scope);
  };

  const toggleCoach = (id: number) => setCoachIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  const toggleMember = (id: number) => setMemberIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);

  const footer = (
    <>
      <div style={{ flex: 1 }}>
        {isEdit && (
          <button className="btn btn-danger btn-sm" disabled={saving}
            onClick={() => isRecurring ? setRecurDialog({ mode: 'delete' }) : doDelete()}>
            Delete
          </button>
        )}
      </div>
      <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
      <button className="btn btn-primary" disabled={saving || !date} onClick={handleSave}>
        {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create session'}
      </button>
    </>
  );

  return (
    <>
      <Modal open={open} title={isEdit ? 'Edit Session' : 'New Session'} onClose={onClose} footer={footer}>
        {conflict && (
          <div className="conflict-banner">⚠ <strong>Conflict detected</strong> — a coach is already assigned at this time.</div>
        )}

        <div className="form-row form-2col">
          <div className="form-group">
            <label>Date</label>
            <input type="date" value={date} onChange={e => setDate(e.target.value)} />
          </div>
          <div className="form-group">
            <label>Venue / Location</label>
            <input type="text" value={venue} onChange={e => setVenue(e.target.value)} placeholder="e.g. Fuchun Pri, Court 3" />
          </div>
        </div>

        <div className="form-row form-3col">
          <div className="form-group">
            <label>Start time</label>
            <input type="time" value={startTime} onChange={e => setStartTime(e.target.value)} />
          </div>
          <div className="form-group">
            <label>End time</label>
            <input type="time" value={endTime} onChange={e => setEndTime(e.target.value)} />
          </div>
          <div className="form-group">
            <label>Class type</label>
            <select value={classTypeId} onChange={e => setClassTypeId(e.target.value ? Number(e.target.value) : '')}>
              <option value="">— None —</option>
              {classTypes.map(ct => (
                <option key={ct.id} value={ct.id}>{ct.name} (${ct.rate})</option>
              ))}
            </select>
          </div>
        </div>

        <div className="form-group mb-16" style={{ marginBottom: 14 }}>
          <label>Assign coaches</label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, padding: '8px 10px', border: '1px solid var(--border2)', borderRadius: 'var(--radius-sm)', background: 'var(--bg)' }}>
            {coaches.filter(c => c.active).map(c => (
              <label key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 5, cursor: 'pointer', fontSize: 13 }}>
                <input type="checkbox" checked={coachIds.includes(c.id)} onChange={() => toggleCoach(c.id)} />
                <span style={{ width: 10, height: 10, borderRadius: '50%', background: c.color, display: 'inline-block' }} />
                {c.name}
              </label>
            ))}
            {coaches.filter(c => c.active).length === 0 && <span className="text-muted text-sm">No active coaches</span>}
          </div>
        </div>

        <div className="form-row form-2col">
          <div className="form-group">
            <label>Status</label>
            <select value={status} onChange={e => setStatus(e.target.value)}>
              <option value="scheduled">Scheduled</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
          <div className="form-group">
            <label>Remarks</label>
            <input type="text" value={remarks} onChange={e => setRemarks(e.target.value)} placeholder="Optional notes" />
          </div>
        </div>

        {members.length > 0 && (
          <div className="form-group mb-16" style={{ marginBottom: 14 }}>
            <label>Assigned members</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, padding: '8px 10px', border: '1px solid var(--border2)', borderRadius: 'var(--radius-sm)', background: 'var(--bg)' }}>
              {members.map(m => (
                <label key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 5, cursor: 'pointer', fontSize: 13 }}>
                  <input type="checkbox" checked={memberIds.includes(m.id)} onChange={() => toggleMember(m.id)} />
                  {m.name}
                </label>
              ))}
            </div>
          </div>
        )}

        {!isEdit && (
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 14, marginTop: 4 }}>
            <RecurrenceBuilder value={rrule} onChange={setRrule} dtstart={date ? new Date(`${date}T${startTime}:00`) : new Date()} />
          </div>
        )}
      </Modal>

      <RecurrenceEditDialog
        open={!!recurDialog}
        mode={recurDialog?.mode ?? 'edit'}
        onConfirm={handleRecurConfirm}
        onCancel={() => setRecurDialog(null)}
      />
    </>
  );
}
