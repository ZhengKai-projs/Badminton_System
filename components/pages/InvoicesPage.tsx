'use client';

import { useState, useEffect } from 'react';
import Modal from '../Modal';
import { useToast } from '../Toast';
import type { Invoice } from '@/types';

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

interface InvoiceRow extends Invoice {
  coach_name: string;
  coach_color: string;
}

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [genModal, setGenModal] = useState(false);
  const [viewInv, setViewInv] = useState<InvoiceRow | null>(null);
  const [adjForm, setAdjForm] = useState({ adjustment: 0, adjustment_note: '' });
  const [genForm, setGenForm] = useState({ month: new Date().getMonth() + 1, year: new Date().getFullYear() });
  const { toast } = useToast();

  const refresh = () => fetch('/api/invoices').then(r => r.json()).then(setInvoices);
  useEffect(() => { refresh(); }, []);

  const generate = async () => {
    const res = await fetch('/api/invoices', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(genForm) });
    if (!res.ok) { const e = await res.json(); toast(e.error, 'error'); return; }
    toast(`${MONTHS[genForm.month - 1]} invoices generated`);
    setGenModal(false);
    refresh();
  };

  const generateLastMonth = async () => {
    const now = new Date();
    const month = now.getMonth() === 0 ? 12 : now.getMonth();
    const year = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
    const res = await fetch('/api/invoices', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ month, year }) });
    if (!res.ok) { const e = await res.json(); toast(e.error, 'error'); return; }
    toast(`${MONTHS[month - 1]} ${year} invoices generated`);
    refresh();
  };

  const updateStatus = async (id: number, status: string) => {
    await fetch(`/api/invoices/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }) });
    toast(status === 'sent' ? 'Marked as sent' : 'Marked as paid');
    refresh();
  };

  const openView = (inv: InvoiceRow) => {
    setViewInv(inv);
    setAdjForm({ adjustment: inv.adjustment, adjustment_note: inv.adjustment_note ?? '' });
  };

  const saveAdj = async () => {
    if (!viewInv) return;
    await fetch(`/api/invoices/${viewInv.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(adjForm) });
    toast('Invoice updated');
    setViewInv(null);
    refresh();
  };

  const deleteInv = async (id: number) => {
    if (!confirm('Delete this invoice?')) return;
    await fetch(`/api/invoices/${id}`, { method: 'DELETE' });
    toast('Invoice deleted');
    refresh();
  };

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginBottom: 16 }}>
        <button className="btn btn-secondary" onClick={generateLastMonth}>⚡ Generate Last Month</button>
        <button className="btn btn-primary" onClick={() => setGenModal(true)}>Generate Invoices…</button>
      </div>

      <div className="card">
        <div className="section-header">
          <div className="section-title">Coach Invoices</div>
        </div>
        {invoices.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '48px 24px', color: 'var(--text3)' }}>
            <div style={{ fontSize: 32, marginBottom: 12 }}>🧾</div>
            <div style={{ fontWeight: 500, color: 'var(--text2)', marginBottom: 6 }}>No invoices yet</div>
            <div className="text-sm">Generate invoices from completed sessions</div>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Coach</th><th>Period</th><th>Total</th><th>Adjustment</th><th>Final</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {invoices.map(inv => (
                  <tr key={inv.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div className="avatar" style={{ background: inv.coach_color, width: 28, height: 28, fontSize: 11 }}>{inv.coach_name[0]}</div>
                        {inv.coach_name}
                      </div>
                    </td>
                    <td>{MONTHS[inv.month - 1]} {inv.year}</td>
                    <td className="mono">${inv.total.toFixed(2)}</td>
                    <td className="mono" style={{ color: inv.adjustment >= 0 ? 'var(--accent)' : 'var(--danger)' }}>
                      {inv.adjustment !== 0 ? `${inv.adjustment > 0 ? '+' : ''}$${inv.adjustment.toFixed(2)}` : '—'}
                    </td>
                    <td className="mono" style={{ fontWeight: 700 }}>${(inv.total + inv.adjustment).toFixed(2)}</td>
                    <td>
                      <span className={`badge ${inv.status === 'paid' ? 'badge-green' : inv.status === 'sent' ? 'badge-blue' : 'badge-warn'}`}>{inv.status}</span>
                    </td>
                    <td style={{ display: 'flex', gap: 4 }}>
                      <button className="btn btn-secondary btn-sm" onClick={() => openView(inv)}>View</button>
                      {inv.status === 'draft' && <button className="btn btn-primary btn-sm" onClick={() => updateStatus(inv.id, 'sent')}>Send</button>}
                      {inv.status === 'sent'  && <button className="btn btn-ghost btn-sm" onClick={() => updateStatus(inv.id, 'paid')}>Paid</button>}
                      <button className="btn btn-danger btn-sm" onClick={() => deleteInv(inv.id)}>Del</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Generate modal */}
      <Modal open={genModal} title="Generate Invoices" onClose={() => setGenModal(false)}
        footer={<><button className="btn btn-secondary" onClick={() => setGenModal(false)}>Cancel</button><button className="btn btn-primary" onClick={generate}>Generate</button></>}>
        <p className="text-sm text-muted mb-16" style={{ marginBottom: 14 }}>
          Invoices are calculated from completed sessions in the selected month. Make sure sessions are marked as completed first.
        </p>
        <div className="form-row form-2col">
          <div className="form-group">
            <label>Month</label>
            <select value={genForm.month} onChange={e => setGenForm(f => ({ ...f, month: Number(e.target.value) }))}>
              {MONTHS.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label>Year</label>
            <select value={genForm.year} onChange={e => setGenForm(f => ({ ...f, year: Number(e.target.value) }))}>
              {[2024, 2025, 2026, 2027].map(y => <option key={y}>{y}</option>)}
            </select>
          </div>
        </div>
      </Modal>

      {/* View/edit invoice modal */}
      {viewInv && (
        <Modal open title={`Invoice — ${viewInv.coach_name} · ${MONTHS[viewInv.month - 1]} ${viewInv.year}`} onClose={() => setViewInv(null)}
          footer={<><button className="btn btn-secondary" onClick={() => setViewInv(null)}>Close</button><button className="btn btn-primary" onClick={saveAdj}>Save</button></>}>
          <div style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: 16, background: 'var(--surface2)', marginBottom: 14 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <div className="text-sm text-muted">Coach</div>
                <div style={{ fontWeight: 600, fontSize: 15 }}>{viewInv.coach_name}</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className="text-sm text-muted">Period</div>
                <div style={{ fontWeight: 600 }}>{MONTHS[viewInv.month - 1]} {viewInv.year}</div>
                <span className={`badge ${viewInv.status === 'paid' ? 'badge-green' : viewInv.status === 'sent' ? 'badge-blue' : 'badge-warn'}`}>{viewInv.status}</span>
              </div>
            </div>
          </div>
          <div className="form-row form-2col">
            <div className="form-group">
              <label>Adjustment (SGD)</label>
              <input type="number" value={adjForm.adjustment} step="0.01"
                onChange={e => setAdjForm(f => ({ ...f, adjustment: parseFloat(e.target.value) || 0 }))} />
            </div>
            <div className="form-group">
              <label>Adjustment note</label>
              <input type="text" value={adjForm.adjustment_note} placeholder="e.g. Deduction for absence"
                onChange={e => setAdjForm(f => ({ ...f, adjustment_note: e.target.value }))} />
            </div>
          </div>
          <div style={{ borderTop: '2px solid var(--border2)', paddingTop: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontWeight: 600 }}>Total Payable</span>
            <span className="mono" style={{ fontSize: 20, fontWeight: 700, color: 'var(--accent)' }}>
              ${(viewInv.total + adjForm.adjustment).toFixed(2)}
            </span>
          </div>
        </Modal>
      )}
    </>
  );
}
