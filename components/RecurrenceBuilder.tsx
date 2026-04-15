'use client';

import { useState, useEffect } from 'react';
import { RRule } from 'rrule';

const DAYS = [
  { label: 'Mo', value: RRule.MO },
  { label: 'Tu', value: RRule.TU },
  { label: 'We', value: RRule.WE },
  { label: 'Th', value: RRule.TH },
  { label: 'Fr', value: RRule.FR },
  { label: 'Sa', value: RRule.SA },
  { label: 'Su', value: RRule.SU },
];

interface Props {
  value: string | null;
  onChange: (rrule: string | null) => void;
  dtstart: Date;
}

export default function RecurrenceBuilder({ value, onChange, dtstart }: Props) {
  const [enabled, setEnabled] = useState(!!value);
  const [freq, setFreq] = useState<number>(RRule.WEEKLY);
  const [interval, setInterval] = useState(1);
  const [byweekday, setByweekday] = useState<number[]>([dtstart.getDay() === 0 ? 6 : dtstart.getDay() - 1]);
  const [endType, setEndType] = useState<'never' | 'count' | 'until'>('never');
  const [count, setCount] = useState(10);
  const [until, setUntil] = useState('');

  // Parse existing rrule into state
  useEffect(() => {
    if (!value) { setEnabled(false); return; }
    try {
      const rule = RRule.fromString(value);
      setEnabled(true);
      setFreq(rule.options.freq);
      setInterval(rule.options.interval ?? 1);
      if (rule.options.byweekday?.length) {
        setByweekday((rule.options.byweekday as number[]));
      }
      if (rule.options.count) { setEndType('count'); setCount(rule.options.count); }
      else if (rule.options.until) {
        setEndType('until');
        setUntil(rule.options.until.toISOString().split('T')[0]);
      }
    } catch { /* ignore */ }
  }, []);  // run once on mount

  const buildRRule = () => {
    const opts: ConstructorParameters<typeof RRule>[0] = {
      freq,
      interval,
      dtstart,
    };
    if (freq === RRule.WEEKLY && byweekday.length > 0) {
      opts.byweekday = byweekday;
    }
    if (endType === 'count') opts.count = count;
    if (endType === 'until' && until) opts.until = new Date(until);
    return new RRule(opts).toString();
  };

  const handleEnable = (checked: boolean) => {
    setEnabled(checked);
    onChange(checked ? buildRRule() : null);
  };

  const update = (patch: Partial<{ freq: number; interval: number; byweekday: number[]; endType: 'never'|'count'|'until'; count: number; until: string }>) => {
    const next = { freq, interval, byweekday, endType, count, until, ...patch };
    if (patch.freq !== undefined) setFreq(patch.freq);
    if (patch.interval !== undefined) setInterval(patch.interval);
    if (patch.byweekday !== undefined) setByweekday(patch.byweekday);
    if (patch.endType !== undefined) setEndType(patch.endType);
    if (patch.count !== undefined) setCount(patch.count);
    if (patch.until !== undefined) setUntil(patch.until);

    const opts: ConstructorParameters<typeof RRule>[0] = {
      freq: next.freq,
      interval: next.interval,
      dtstart,
    };
    if (next.freq === RRule.WEEKLY && next.byweekday.length > 0) {
      opts.byweekday = next.byweekday;
    }
    if (next.endType === 'count') opts.count = next.count;
    if (next.endType === 'until' && next.until) opts.until = new Date(next.until);
    onChange(new RRule(opts).toString());
  };

  const toggleDay = (dayIdx: number) => {
    const next = byweekday.includes(dayIdx)
      ? byweekday.filter((d) => d !== dayIdx)
      : [...byweekday, dayIdx];
    update({ byweekday: next.length ? next : byweekday });
  };

  return (
    <div className="space-y-3">
      <label className="flex items-center gap-2 cursor-pointer">
        <input type="checkbox" checked={enabled} onChange={(e) => handleEnable(e.target.checked)} className="w-4 h-4" />
        <span className="text-sm font-medium">Repeat</span>
      </label>

      {enabled && (
        <div className="pl-6 space-y-3 border-l-2 border-slate-200">
          {/* Frequency */}
          <div className="flex items-center gap-2">
            <span className="text-sm text-slate-600 w-16">Every</span>
            <input
              type="number" min={1} max={99} value={interval}
              onChange={(e) => update({ interval: Number(e.target.value) })}
              className="w-14 border border-slate-300 rounded px-2 py-1 text-sm"
            />
            <select
              value={freq}
              onChange={(e) => update({ freq: Number(e.target.value) })}
              className="border border-slate-300 rounded px-2 py-1 text-sm"
            >
              <option value={RRule.DAILY}>day(s)</option>
              <option value={RRule.WEEKLY}>week(s)</option>
              <option value={RRule.MONTHLY}>month(s)</option>
            </select>
          </div>

          {/* Day-of-week picker */}
          {freq === RRule.WEEKLY && (
            <div className="flex gap-1">
              {DAYS.map((d, i) => (
                <button
                  key={d.label}
                  type="button"
                  onClick={() => toggleDay(i)}
                  className={`w-8 h-8 text-xs rounded-full border ${
                    byweekday.includes(i)
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'border-slate-300 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          )}

          {/* End condition */}
          <div className="space-y-1">
            <span className="text-sm text-slate-600">Ends</span>
            <div className="space-y-1 pl-2">
              {(['never', 'count', 'until'] as const).map((type) => (
                <label key={type} className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="radio" name="endType" value={type}
                    checked={endType === type}
                    onChange={() => update({ endType: type })}
                  />
                  {type === 'never' && 'Never'}
                  {type === 'count' && (
                    <span className="flex items-center gap-1">
                      After
                      <input
                        type="number" min={1} max={999} value={count}
                        onChange={(e) => update({ count: Number(e.target.value) })}
                        className="w-14 border border-slate-300 rounded px-2 py-0.5 text-sm"
                        onClick={(e) => e.stopPropagation()}
                      />
                      occurrences
                    </span>
                  )}
                  {type === 'until' && (
                    <span className="flex items-center gap-1">
                      On date
                      <input
                        type="date" value={until}
                        onChange={(e) => update({ until: e.target.value })}
                        className="border border-slate-300 rounded px-2 py-0.5 text-sm"
                        onClick={(e) => e.stopPropagation()}
                      />
                    </span>
                  )}
                </label>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
