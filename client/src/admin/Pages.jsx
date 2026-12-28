import { useState } from 'react';
import { useBeforeUnload, useBlocker } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { AdminPage } from './components/AdminPage';
import { Field, Panel, Upload, problem, useSave } from './Shared';
import { Load, useGet } from '@/components/Store';
import { api } from '@/lib/api';
import { pages, policyPaths } from '../../../shared/pages';

function Editor({ page, initial, changePage }) {
  const [saved, setSaved] = useState(initial);
  const [values, setValues] = useState(initial.values);
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  const save = useSave();
  const pending = busy || save.isPending;
  const dirty = Object.keys(values).some((k) => values[k] !== saved.values[k]);
  const discard = () => !dirty || window.confirm('Discard your unsaved page changes?');
  useBeforeUnload((event) => {
    if (dirty || pending) event.preventDefault();
  });
  useBlocker(() => pending || !discard());
  const title = pages[page].title;
  const publish = (event) => {
    event.preventDefault();
    if (!dirty || pending) return;
    save.mutate(async () => {
      const result = await api.put('/admin/pages/' + page, { version: saved.version, values });
      qc.setQueryData(['store', '/settings/pages/' + page], result);
      setSaved(result);
      setValues(result.values);
    });
  };
  return (
    <AdminPage
      title="Website pages"
      subtitle="Choose a page to edit. Publishing updates the shop for everyone."
      actions={
        <a
          className="pill outline-btn"
          target="_blank"
          rel="noreferrer"
          href={page === 'home' ? '/' : '/' + page}
        >
          View live page ↗
        </a>
      }
    >
      <form onSubmit={publish} className="stack max-w-3xl">
        <div className="panel row sticky top-[72px] md:top-1 z-10 bg-surface">
          <Field
            label="Page"
            value={page}
            disabled={pending}
            options={Object.entries(pages).map(([id, p]) => [id, p.title])}
            onChange={(id) => {
              if (discard()) changePage(id);
            }}
          />
          {dirty && (
            <button
              type="button"
              className="link min-h-11"
              disabled={pending}
              onClick={() => {
                if (discard()) setValues(saved.values);
              }}
            >
              Discard
            </button>
          )}
          <button className="pill" disabled={pending || !dirty}>
            {save.isPending ? 'Publishing…' : 'Publish changes'}
          </button>
        </div>
        {save.error && (
          <p role="alert" className="text-error">
            {problem(save.error)}
          </p>
        )}
        <Panel title={title}>
          {(policyPaths.includes(page) || page === 'faq') && (
            <p className="text-muted">
              Review draft wording before launch. Delivery times and grievance contact come from
              Settings.
            </p>
          )}
          <fieldset className="stack min-w-0" disabled={pending}>
            {Object.entries(pages[page].fields).map(([key, field]) => {
              const edit = (value) => setValues((old) => ({ ...old, [key]: value }));
              if (field.image)
                return (
                  <div className="stack gap-3" key={key}>
                    <b>{field.label}</b>
                    <div className="grid sm:grid-cols-[130px_minmax(0,1fr)] items-center gap-4">
                      <img
                        src={values[key]}
                        className="size-32 rounded-image object-cover"
                        alt={field.label}
                      />
                      <Upload onBusy={setBusy} onAdd={(photo) => edit(photo.url)} />
                    </div>
                    {values[key] !== field.value && (
                      <button
                        className="link self-start"
                        type="button"
                        onClick={() => edit(field.value)}
                      >
                        Use original photo
                      </button>
                    )}
                  </div>
                );
              return (
                <Field
                  key={key}
                  label={field.label}
                  type={field.multiline ? 'textarea' : 'text'}
                  value={values[key]}
                  onChange={edit}
                  maxLength={field.max}
                  required
                />
              );
            })}
          </fieldset>
        </Panel>
      </form>
    </AdminPage>
  );
}
export default function Pages() {
  const [page, setPage] = useState('about');
  const q = useGet('/settings/pages/' + page);
  if (!q.data) return <Load query={q} />;
  return <Editor key={page} page={page} initial={q.data} changePage={setPage} />;
}
