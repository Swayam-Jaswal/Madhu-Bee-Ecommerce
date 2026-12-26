import { Children, cloneElement, useState } from 'react';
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
export function Table({ headers, children, empty, stack = headers.length > 3 }) {
  // Keep one set of controls and use the real column names as labels on narrow screens.
  const rows = stack
    ? Children.map(
        children,
        (row) =>
          row &&
          cloneElement(
            row,
            {},
            Children.map(row.props.children, (cell, i) =>
              cloneElement(cell, { 'data-label': headers[i] }),
            ),
          ),
      )
    : children;
  return (
    <div className="overflow-x-auto rounded-panel bg-surface shadow-ring">
      <table className={stack ? 'responsive-list' : undefined}>
        <thead>
          <tr>
            {headers.map((h) => (
              <th scope="col" key={h}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{rows}</tbody>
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
export function Upload({
  onAdd,
  multiple = false,
  remaining = 1,
  signature = false,
  onBusy,
  disabled = false,
}) {
  const [status, setStatus] = useState('');
  const [result, setResult] = useState('');
  const [error, setError] = useState('');
  async function upload(files) {
    if (!files.length || status || disabled) return;
    setError('');
    setResult('');
    if (files.length > remaining)
      return setError('You can add ' + remaining + ' more photo' + (remaining === 1 ? '.' : 's.'));
    if (
      files.some(
        (file) =>
          !['image/jpeg', 'image/webp', 'image/avif', 'image/png'].includes(file.type) ||
          !file.size ||
          file.size > 8388608,
      )
    )
      return setError(
        'Choose JPG, PNG, WebP or AVIF up to 8 MB each. For HEIC, export a JPEG first.',
      );
    onBusy?.(true);
    let count = 0,
      bytes = 0;
    try {
      for (const file of files) {
        setStatus('Uploading ' + (count + 1) + ' of ' + files.length + '…');
        const data = await api.post(
          signature ? '/admin/uploads/signatures' : '/admin/uploads/photos',
          file,
        );
        onAdd({ url: data.url, publicId: data.publicId });
        count++;
        bytes += data.bytes;
        setResult(
          count +
            ' uploaded · ' +
            Math.ceil(bytes / 1024) +
            ' KB' +
            (data.storage === 'local'
              ? ' · Stored on this computer only'
              : data.storage === 'temporary'
                ? ' · Temporary preview'
                : data.storage === 'mongodb'
                  ? ' · Private signature'
                  : ' · ImageKit'),
        );
      }
    } catch (e) {
      setError(e.message + (count ? ' Earlier uploads were kept.' : ''));
    } finally {
      setStatus('');
      onBusy?.(false);
    }
  }
  return (
    <div className="stack gap-2">
      <label className="stack cursor-pointer items-center gap-2 rounded-input border border-dashed border-input-border p-5 text-sm">
        <b aria-live="polite">
          {status ||
            (!remaining
              ? '12 photos added'
              : signature
                ? 'Upload signature'
                : multiple
                  ? 'Upload photos'
                  : 'Upload photo')}
        </b>
        <input
          className="max-w-full"
          type="file"
          disabled={disabled || !!status || !remaining}
          multiple={multiple}
          accept="image/jpeg,image/webp,image/avif,image/png"
          onChange={(e) => {
            upload([...e.target.files]);
            e.target.value = '';
          }}
        />
        <span className="text-xs text-muted text-center">
          JPG, PNG, WebP or AVIF · up to 8 MB each
          {multiple && ' · up to 12 photos. The first is the cover.'}
        </span>
      </label>
      {result && (
        <small role="status" className="text-muted">
          {result}
        </small>
      )}
      {error && (
        <p role="alert" className="text-error">
          {error}
        </p>
      )}
    </div>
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
