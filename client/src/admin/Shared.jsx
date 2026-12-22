import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { paiseToRupeesInput as rupees, rupeesToPaise } from '@/lib/money';
export function useSave() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (fn) => fn(),
    onSuccess: () => {
      toast('Saved');
      qc.invalidateQueries();
    },
    onError: (e) => toast.error(problem(e)),
  });
}
export const problem = (e) =>
  Object.entries(e?.details ?? {})
    .map(([k, v]) => k + ' · ' + v)
    .join(', ') || e?.message;
export function useFilters() {
  const [params, set] = useSearchParams();
  return [
    Object.fromEntries(params),
    (data) => {
      const next = new URLSearchParams(params);
      next.delete('page');
      for (const [k, v] of Object.entries(data))
        if (v) next.set(k, v);
        else next.delete(k);
      set(next, { replace: true });
    },
    params.toString(),
  ];
}
export function Pager({ data, change }) {
  const { page, limit, total, totalPages } = data;
  if (!total) return null;
  return (
    <div className="between text-sm text-muted">
      <span>
        Showing {(page - 1) * limit + 1}–{Math.min(total, page * limit)} of {total}
      </span>
      <div className="flex gap-2 [&_button]:border [&_button]:rounded-full [&_button]:border-input-border [&_button]:px-4 [&_button]:py-2">
        <button disabled={page === 1} onClick={() => change({ page: page - 1 })}>
          ← Previous
        </button>
        <button disabled={page >= totalPages} onClick={() => change({ page: page + 1 })}>
          Next →
        </button>
      </div>
    </div>
  );
}
export function Table({ headers, children, empty }) {
  return (
    <div className="overflow-x-auto rounded-panel bg-surface shadow-ring">
      <table>
        <thead>
          <tr>
            {headers.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
      {empty && <p className="p-10 text-center text-muted">{empty}</p>}
    </div>
  );
}
export function Panel({ title, n, children, action }) {
  return (
    <section className="panel stack">
      <div className="between">
        <h2 className="flex items-center gap-3 font-display text-[22px]">
          {n && (
            <span className="grid size-7 place-items-center rounded-full bg-wax font-sans text-[13px] font-semibold text-amber">
              {n}
            </span>
          )}
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}
export function Field({ label, value, onChange, type = 'text', options, ...props }) {
  const input = {
    ...props,
    className: 'box w-full font-normal',
    value: value ?? '',
    onChange: (e) =>
      onChange(
        type === 'number'
          ? e.target.value === ''
            ? null
            : Number(e.target.value)
          : e.target.value,
      ),
  };
  return (
    <label className="stack gap-2 text-[13px] font-medium">
      {label}
      {options ? (
        <select {...input}>
          {options.map((o) => {
            const [v, t] = Array.isArray(o) ? o : [o, o];
            return (
              <option value={v} key={v}>
                {t}
              </option>
            );
          })}
        </select>
      ) : type === 'textarea' ? (
        <textarea rows={4} {...input} />
      ) : (
        <input type={type} {...input} />
      )}
    </label>
  );
}
export function Toggle({ label, value, onChange }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 text-sm font-medium">
      <input
        type="checkbox"
        className="switch"
        checked={!!value}
        onChange={(e) => onChange(e.target.checked)}
      />
      {label}
    </label>
  );
}
export function Money({ value, onChange, ...props }) {
  const [draft, set] = useState(null);
  return (
    <Field
      {...props}
      inputMode="decimal"
      value={draft ?? rupees(value)}
      onChange={(v) => {
        if (/^\d{0,7}(\.\d{0,2})?$/.test(v)) {
          set(v);
          onChange(rupeesToPaise(v));
        }
      }}
      onBlur={() => set(null)}
    />
  );
}
export function Upload({ onAdd, multiple = false }) {
  const [status, set] = useState('');
  async function upload(files) {
    try {
      const info = await api.get('/admin/uploads/signature');
      const results = [];
      for (const file of files) {
        if (
          !['image/jpeg', 'image/webp', 'image/avif', 'image/png'].includes(file.type) ||
          file.size > 8388608
        )
          throw Error('Choose JPG, PNG, WebP or AVIF up to 8 MB.');
        const form = new FormData();
        for (const [k, v] of Object.entries({
          file,
          api_key: info.apiKey,
          timestamp: info.timestamp,
          signature: info.signature,
          folder: info.folder,
        }))
          form.append(k, v);
        set('Uploading ' + (results.length + 1) + ' of ' + files.length + '…');
        const r = await fetch(
          'https://api.cloudinary.com/v1_1/' + info.cloudName + '/image/upload',
          { method: 'POST', body: form },
        );
        if (!r.ok) throw Error('Photo upload failed. Please try again.');
        const data = await r.json();
        results.push({ url: data.secure_url, publicId: data.public_id, alt: '' });
      }
      onAdd(results);
    } catch (e) {
      toast.error(e.message);
    } finally {
      set('');
    }
  }
  return (
    <label className="stack cursor-pointer items-center gap-2 rounded-input border border-dashed border-input-border p-5 text-sm">
      <b>{status || 'Upload photo' + (multiple ? 's' : '')}</b>
      <input
        className="max-w-full"
        type="file"
        disabled={!!status}
        multiple={multiple}
        accept="image/jpeg,image/webp,image/avif,image/png"
        onChange={(e) => {
          upload([...e.target.files]);
          e.target.value = '';
        }}
      />
      <span className="text-xs text-muted">
        Square photos, at least 1600 × 1600 px · up to 8 MB
      </span>
    </label>
  );
}
export const slugify = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
export const replaceAt = (array, i, v) => array.map((x, j) => (i === j ? v : x));
export const removeAt = (array, i) => array.filter((_, j) => j !== i);
export function Reorder({ items, index: i, onChange }) {
  function move(j) {
    const copy = items.slice();
    copy.splice(j, 0, ...copy.splice(i, 1));
    onChange(copy);
  }
  return (
    <div className="flex gap-4 text-lg">
      <button type="button" aria-label="Move up" disabled={!i} onClick={() => move(i - 1)}>
        ↑
      </button>
      <button
        type="button"
        aria-label="Move down"
        disabled={i === items.length - 1}
        onClick={() => move(i + 1)}
      >
        ↓
      </button>
      <button type="button" aria-label="Remove" onClick={() => onChange(removeAt(items, i))}>
        ×
      </button>
    </div>
  );
}
