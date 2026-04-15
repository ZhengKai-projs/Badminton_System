'use client';

import { useState, useEffect } from 'react';
import Modal from '../Modal';
import { useToast } from '../Toast';
import type { ClassType } from '@/types';

const COLOR_OPTIONS = ['school','private','competition'];
const TYPE_OPTIONS  = ['school','private','competition'];

function ctBadge(color: string) {
  if (color === 'school') return 'badge-blue';
  if (color === 'private') return 'badge-green';
  return 'badge-warn';
}

export default function ClassTypesPage() {
  const [classTypes, setClassTypes] = useState<ClassType[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editCt, setEditCt] = useState<ClassType | null>(null);
  const [form, setForm] = useState({ name: '', type: 'school', rate: 80, color: 'school' });
  const { toast } = useToast();

  const refresh = () => fetch('/api/class-types').then(r => r.json()).then(setClassTypes);
  useEffect(() => { refresh(); }, []);

  const openAdd = () => { setEditCt(null); setForm({ name: '', type: 'school', rate: 80, color: 'school' }); setModalOpen(true); };
  const openEdit = (ct: ClassType) => { setEditCt(ct); setForm({ name: ct.name, type: ct.type, rate: ct.rate, color: ct.color }); setModalOpen(true); };

  const save = async () => {
    if (!form.name.trim()) return;
    if (editCt) {
      await fetch(`/api/class-types/${editCt.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
      toast('Class type updated');
    } else {
      await fetch('/api/class-types', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
      toast('Class type added');
    }
    setModalOpen(false);
    refresh();
  };

  const del = async (id: number) => {
    if (!confirm('Delete this class type? Sessions using it will lose their type.')) return;
    await fetch(`/api/class-types/${id}`, { method: 'DELETE' });
    toast('Deleted');
    refresh();
  };

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
        <button className="btn btn-primary" onClick={openAdd}>+ Add Class Type</button>
      </div>

      <div className="card mb-16" style={{ marginBottom: 14 }}>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Class Type</th><th>Category</th><th>Rate / session / coach</th><th>Calendar color</th><th>Actions</th></tr></thead>
            <tbody>
              {classTypes.map(ct => (
                <tr key={ct.id}>
                  <td style={{ fontWeight: 500 }}>{ct.name}</td>
                  <td>{ct.type}</td>
                  <td className="mono" style={{ fontWeight: 600, color: 'var(--accent)' }}>${ct.rate.toFixed(2)}</td>
                  <td><span className={`badge ${ctBadge(ct.color)}`}>{ct.color}</span></td>
                  <td>
                    <button className="btn btn-secondary btn-sm" onClick={() => openEdit(ct)} style={{ marginRight: 6 }}>Edit</button>
                    <button className="btn btn-danger btn-sm" onClick={() => del(ct.id)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Rate summary cards */}
      <div className="card">
        <div className="section-title" style={{ marginBottom: 12 }}>Rate summary</div>
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(classTypes.length, 4)}, 1fr)`, gap: 10 }}>
          {classTypes.map(ct => (
            <div key={ct.id} style={{ textAlign: 'center', padding: '14px', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)' }}>
              <div className="text-sm text-muted">{ct.name}</div>
              <div className="mono" style={{ fontSize: 22, fontWeight: 700, margin: '6px 0' }}>${ct.rate.toFixed(2)}</div>
              <span className={`badge ${ctBadge(ct.color)}`}>{ct.type}</span>
            </div>
          ))}
        </div>
      </div>

      <Modal open={modalOpen} title={editCt ? 'Edit Class Type' : 'New Class Type'} onClose={() => setModalOpen(false)}
        footer={<><button className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button><button className="btn btn-primary" onClick={save}>{editCt ? 'Save' : 'Create'}</button></>}>
        <div className="form-row">
          <div className="form-group">
            <label>Class name</label>
            <input type="text" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. School Project (2hr)" />
          </div>
        </div>
        <div className="form-row form-3col">
          <div className="form-group">
            <label>Category</label>
            <select value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value }))}>
              {TYPE_OPTIONS.map(t => <option key={t}>{t}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label>Rate (SGD)</label>
            <input type="number" value={form.rate} min={0} step={5} onChange={e => setForm(f => ({ ...f, rate: Number(e.target.value) }))} />
          </div>
          <div className="form-group">
            <label>Calendar color</label>
            <select value={form.color} onChange={e => setForm(f => ({ ...f, color: e.target.value }))}>
              {COLOR_OPTIONS.map(c => <option key={c}>{c}</option>)}
            </select>
          </div>
        </div>
      </Modal>
    </>
  );
}
