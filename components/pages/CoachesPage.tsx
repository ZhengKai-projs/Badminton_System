'use client';

import { useState, useEffect } from 'react';
import Modal from '../Modal';
import { useToast } from '../Toast';
import type { Coach } from '@/types';

export default function CoachesPage() {
  const [coaches, setCoaches] = useState<Coach[]>([]);
  const [sessionCounts, setSessionCounts] = useState<Record<number, number>>({});
  const [modalOpen, setModalOpen] = useState(false);
  const [editCoach, setEditCoach] = useState<Coach | null>(null);
  const { toast } = useToast();

  const [form, setForm] = useState({ name: '', email: '', phone: '', role: 'Coach' });

  const refresh = async () => {
    const [cRes, sRes] = await Promise.all([fetch('/api/coaches'), fetch('/api/sessions?start=2000-01-01&end=2099-12-31')]);
    const c: Coach[] = await cRes.json();
    const sessions = await sRes.json();
    setCoaches(c);
    const counts: Record<number, number> = {};
    for (const s of sessions) {
      for (const coach of (s.coaches ?? [])) {
        counts[coach.id] = (counts[coach.id] ?? 0) + 1;
      }
    }
    setSessionCounts(counts);
  };

  useEffect(() => { refresh(); }, []);

  const openAdd = () => { setEditCoach(null); setForm({ name: '', email: '', phone: '', role: 'Coach' }); setModalOpen(true); };
  const openEdit = (c: Coach) => { setEditCoach(c); setForm({ name: c.name, email: c.email, phone: c.phone, role: c.role }); setModalOpen(true); };

  const save = async () => {
    if (!form.name.trim()) return;
    if (editCoach) {
      await fetch(`/api/coaches/${editCoach.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
      toast('Coach updated');
    } else {
      await fetch('/api/coaches', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
      toast('Coach added');
    }
    setModalOpen(false);
    refresh();
  };

  const toggleActive = async (c: Coach) => {
    await fetch(`/api/coaches/${c.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ active: c.active ? 0 : 1 }) });
    toast(`${c.name} ${c.active ? 'deactivated' : 'activated'}`);
    refresh();
  };

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
        <button className="btn btn-primary" onClick={openAdd}>+ Add Coach</button>
      </div>

      <div className="coach-grid">
        {coaches.map(c => (
          <div key={c.id} className="coach-card">
            <div className="coach-avatar" style={{ background: c.color }}>{c.name[0]}</div>
            <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 2 }}>{c.name}</div>
            <div style={{ fontSize: 12, color: 'var(--text3)', marginBottom: 10 }}>{c.role}</div>
            <div style={{ marginBottom: 10 }}>
              <span className={`badge ${c.active ? 'badge-green' : 'badge-gray'}`}>{c.active ? 'Active' : 'Inactive'}</span>
            </div>
            {c.email && <div className="text-sm text-muted" style={{ marginBottom: 2 }}>✉ {c.email}</div>}
            {c.phone && <div className="text-sm text-muted" style={{ marginBottom: 10 }}>📱 {c.phone}</div>}
            <div className="coach-stats">
              <div className="coach-stat">
                <div className="coach-stat-val">{sessionCounts[c.id] ?? 0}</div>
                <div className="coach-stat-lbl">Sessions</div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6, marginTop: 12 }}>
              <button className="btn btn-secondary btn-sm" style={{ flex: 1 }} onClick={() => openEdit(c)}>Edit</button>
              <button className="btn btn-ghost btn-sm" onClick={() => toggleActive(c)}>{c.active ? 'Deactivate' : 'Activate'}</button>
            </div>
          </div>
        ))}
      </div>

      <Modal
        open={modalOpen}
        title={editCoach ? 'Edit Coach' : 'Add Coach'}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button className="btn btn-primary" onClick={save}>{editCoach ? 'Save' : 'Add Coach'}</button>
          </>
        }
      >
        <div className="form-row form-2col">
          <div className="form-group">
            <label>Name</label>
            <input type="text" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Full name" />
          </div>
          <div className="form-group">
            <label>Role</label>
            <select value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value }))}>
              {['Head Coach','Coach','Assistant Coach'].map(r => <option key={r}>{r}</option>)}
            </select>
          </div>
        </div>
        <div className="form-row form-2col">
          <div className="form-group">
            <label>Email</label>
            <input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="email@example.com" />
          </div>
          <div className="form-group">
            <label>Phone</label>
            <input type="text" value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} placeholder="9x xxx xxxx" />
          </div>
        </div>
      </Modal>
    </>
  );
}
