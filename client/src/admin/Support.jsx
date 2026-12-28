import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useBeforeUnload, useBlocker, useLocation, useParams } from 'react-router';
import { ArrowRight, Inbox, RefreshCw, Send } from 'lucide-react';
import { toast } from 'sonner';
import { AdminPage } from './components/AdminPage';
import { Field, Pager, Panel, problem, useFilters } from './Shared';
import { Load, useGet } from '@/components/Store';
import { api } from '@/lib/api';
import { formatDateTime } from '@/lib/dates';
import { ticketStatuses, supportAddress, maxReplyLength } from '../../../shared/support';

const path = '/admin/support';
const tabs = { all: 'All', unread: 'Unread', ...ticketStatuses };
const colours = {
  open: 'bg-wax text-amber',
  in_progress: 'bg-status-shipped-bg text-status-shipped-fg',
  resolved: 'bg-status-delivered-bg text-status-delivered-fg',
};
function Status({ status }) {
  return (
    <span className={'rounded-full px-3 py-1 text-xs font-semibold ' + colours[status]}>
      {ticketStatuses[status]}
    </span>
  );
}
function refreshInbox(qc) {
  return qc.invalidateQueries({
    predicate: ({ queryKey: [scope, url] }) =>
      scope === 'store' && (url === path + '/counts' || url.startsWith(path + '?')),
  });
}

export function SupportInbox({ counts }) {
  const [filters, change, search] = useFilters();
  const q = useGet(path + '?' + search, {
    placeholderData: (previous) => previous,
    staleTime: 0,
    refetchInterval: 60000,
  });
  const qc = useQueryClient();
  const status = filters.status || 'all';
  if (!q.data) return <Load query={q} />;
  return (
    <AdminPage
      title="Support"
      subtitle="Enquiries from the website contact form"
      actions={
        <button
          className="pill outline-btn"
          disabled={q.isFetching}
          onClick={() => refreshInbox(qc)}
        >
          <RefreshCw size={15} /> Refresh
        </button>
      }
    >
      <div className="tabs" aria-label="Filter enquiries">
        {Object.entries(tabs).map(([key, label]) => (
          <button
            key={key}
            aria-pressed={status === key}
            onClick={() => change({ status: key === 'all' ? '' : key })}
          >
            {label} {counts.data?.[key]}
          </button>
        ))}
      </div>
      <div className="row">
        <Field
          label="Search enquiries by name, email, order or reference"
          type="search"
          placeholder="Search enquiries"
          maxLength={120}
          value={filters.q}
          onChange={(q) => change({ q })}
        />
        {filters.orderNumber && (
          <button className="pill outline-btn" onClick={() => change({ orderNumber: null })}>
            {filters.orderNumber} ×
          </button>
        )}
        {search && (
          <Link className="link self-center" to={path}>
            Clear filters
          </Link>
        )}
      </div>
      {(q.isRefetchError || counts.isError) && (
        <p role="alert">Unable to refresh the inbox. Please try again.</p>
      )}
      <div
        className="rounded-panel bg-surface shadow-ring divide-y divide-line"
        aria-busy={q.isFetching}
      >
        {q.data.items.map((item) => (
          <Link
            key={item.id}
            to={path + '/' + item.id}
            state={{ search }}
            className="group flex gap-3 rounded-panel p-4 sm:p-5 hover:bg-wax/50"
          >
            <span
              className={'mt-1.5 size-2 shrink-0 rounded-full ' + (item.unread ? 'bg-amber' : '')}
            >
              {item.unread && <span className="sr-only">Unread</span>}
            </span>
            <div className="min-w-0 flex-1 stack gap-2 wrap-anywhere">
              <div className="between gap-2">
                <div className="flex gap-2 flex-wrap items-center">
                  <span className={item.unread ? 'font-bold' : 'font-medium'}>{item.name}</span>
                  <Status status={item.status} />
                </div>
                <span className="text-xs text-muted">{formatDateTime(item.updatedAt)}</span>
              </div>
              <p className="line-clamp-2">{item.message}</p>
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
                <span>{item.reference}</span>
                {item.orderNumber && <span>Order {item.orderNumber}</span>}
                <span>{item.email}</span>
              </div>
            </div>
            <ArrowRight className="self-center text-amber hidden sm:block" size={17} />
          </Link>
        ))}
        {!q.data.total && (
          <div className="stack items-center text-center py-14 px-5 gap-3">
            <Inbox className="text-amber" size={32} />
            <h2 className="font-display text-2xl">
              {search ? 'No matching enquiries' : 'Your inbox is empty'}
            </h2>
            {search ? (
              <Link className="link" to={path}>
                Show all enquiries
              </Link>
            ) : (
              <p className="text-muted">
                When someone uses Contact us, their message will appear here.
              </p>
            )}
          </div>
        )}
      </div>
      <Pager data={q.data} change={change} />
      <p className="text-muted text-sm wrap-anywhere">
        Check the business Gmail inbox for direct email and customer follow-ups sent to{' '}
        {supportAddress}.
      </p>
    </AdminPage>
  );
}

const deliveryLabels = {
  sent: 'Sent via Resend',
  preview: 'Preview only',
  sending: 'Sending…',
  unconfirmed: 'Send unconfirmed',
};
function Conversation({ ticket, reload }) {
  const qc = useQueryClient();
  const location = useLocation();
  const url = path + '/' + ticket.id;
  const back = path + (location.state?.search ? '?' + location.state.search : '');
  const [text, setText] = useState('');
  const [resolve, setResolve] = useState(false);
  const read = useRef(false);
  const mutation = useMutation({
    mutationFn: ({ reply, status }) =>
      reply
        ? api.post(url + '/replies', { text, resolve, revision: ticket.revision })
        : api.patch(url, { status, revision: ticket.revision }),
    onSuccess(result, action) {
      qc.setQueryData(['store', url], result);
      refreshInbox(qc);
      if (action.reply) {
        setText('');
        setResolve(false);
        toast(result.preview ? 'Preview saved. No email was sent.' : 'Reply sent');
      } else toast('Status updated');
    },
    onError(error, action) {
      if (!action.reply) toast.error(problem(error));
      reload();
      refreshInbox(qc);
    },
  });
  // Opening an enquiry clears its shared unread indicator. Never mutate on GET.
  useEffect(() => {
    if (read.current || !ticket.unread) return;
    read.current = true;
    api
      .patch(url, { unread: false })
      .then(() => refreshInbox(qc))
      .catch(() => toast.error('Could not mark this enquiry as read.'));
  }, [qc, ticket.unread, url]);
  const pending = mutation.isPending || ticket.sending;
  useBeforeUnload((event) => {
    if (text.trim() || mutation.isPending) event.preventDefault();
  });
  useBlocker(
    () => mutation.isPending || (!!text.trim() && !window.confirm('Discard your unsent reply?')),
  );
  const latest = ticket.replies.at(-1);
  return (
    <AdminPage
      title={ticket.reference}
      compactTitle
      badge={<Status status={ticket.status} />}
      back={
        <Link className="link self-start" to={back}>
          ← Support inbox
        </Link>
      }
      actions={
        <div className="tabs">
          {Object.entries(ticketStatuses).map(([status, label]) => (
            <button
              key={status}
              aria-pressed={ticket.status === status}
              disabled={pending || ticket.status === status}
              onClick={() => mutation.mutate({ status })}
            >
              {label}
            </button>
          ))}
        </div>
      }
    >
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_290px] items-start wrap-anywhere">
        <div className="stack xl:col-start-2 xl:row-start-1">
          <Panel title="Customer">
            <div className="stack gap-1">
              <strong>{ticket.name}</strong>
              <span>{ticket.email}</span>
              {ticket.phone && (
                <a className="link" href={'tel:+91' + ticket.phone}>
                  {ticket.phone}
                </a>
              )}
            </div>
            {ticket.orderNumber &&
              (ticket.orderId ? (
                <Link className="link" to={'/admin/orders/' + ticket.orderId}>
                  View order {ticket.orderNumber} →
                </Link>
              ) : (
                <p>
                  Order {ticket.orderNumber} doesn’t match this email. Confirm the details with the
                  customer.
                </p>
              ))}
            <p className="text-xs text-muted">
              Contact details are supplied by the sender. Check identity before sharing order
              information.
            </p>
          </Panel>
          {['alert', 'acknowledgement'].map(
            (key) =>
              ticket[key] === 'unconfirmed' && (
                <p key={key} className="rounded-input bg-wax p-4" role="status">
                  {key === 'alert' ? 'The admin notification' : 'The acknowledgement email'} could
                  not be confirmed. The original enquiry is saved.
                </p>
              ),
          )}
        </div>
        <div className="stack xl:col-start-1 xl:row-start-1">
          <Panel title="Conversation">
            <div className="stack gap-2">
              <div className="between">
                <strong>{ticket.name}</strong>
                <span className="text-xs text-muted">{formatDateTime(ticket.createdAt)}</span>
              </div>
              <p className="whitespace-pre-wrap leading-relaxed">{ticket.message}</p>
            </div>
            {ticket.replies.map((reply) => (
              <div key={reply.id} className="stack gap-2 bg-wax rounded-input p-4">
                <div className="between">
                  <strong>{reply.author} · Support</strong>
                  <span className="text-xs text-muted">{formatDateTime(reply.attemptedAt)}</span>
                </div>
                <p className="whitespace-pre-wrap leading-relaxed">{reply.text}</p>
                <span className="text-xs font-semibold">{deliveryLabels[reply.delivery]}</span>
              </div>
            ))}
          </Panel>
          <Panel title="Reply by email">
            <form
              className="stack gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                if (!pending && text.trim()) mutation.mutate({ reply: true });
              }}
            >
              <div className="text-sm text-muted">
                <p>From {supportAddress}</p>
                <p>To {ticket.email}</p>
              </div>
              {ticket.preview && (
                <p className="bg-wax p-3 rounded-input">
                  Preview mode. Replies stay on this server.
                </p>
              )}
              {latest?.delivery === 'unconfirmed' && (
                <div className="stack gap-2">
                  <p role="alert">
                    Check Resend before retrying the last message. It may already have been sent.
                  </p>
                  {!text && (
                    <button
                      type="button"
                      className="link self-start"
                      onClick={() => setText(latest.text)}
                    >
                      Use previous reply
                    </button>
                  )}
                </div>
              )}
              <label className="stack gap-2 font-medium">
                Your reply
                <textarea
                  className="box font-normal max-md:text-base"
                  placeholder="Write a reply…"
                  rows={6}
                  value={text}
                  maxLength={maxReplyLength}
                  required
                  disabled={pending}
                  onChange={(e) => setText(e.target.value)}
                />
              </label>
              <div className="between">
                <label className="flex items-center gap-2">
                  <input
                    className="size-4"
                    type="checkbox"
                    disabled={pending}
                    checked={resolve}
                    onChange={(e) => setResolve(e.target.checked)}
                  />
                  Resolve after replying
                </label>
                <span className="text-xs text-muted">
                  {text.length} / {maxReplyLength}
                </span>
              </div>
              {mutation.error && mutation.variables?.reply && (
                <p className="text-error" role="alert">
                  {problem(mutation.error)}
                </p>
              )}
              <button disabled={pending || !text.trim()} className="pill self-start">
                <Send size={16} />
                {pending ? 'Please wait…' : ticket.preview ? 'Save preview' : 'Send reply'}
              </button>
              <p className="text-xs text-muted">
                Customer email replies go to the business Gmail inbox.
              </p>
            </form>
          </Panel>
        </div>
      </div>
    </AdminPage>
  );
}

export function SupportTicket() {
  const { id } = useParams();
  const q = useGet(path + '/' + id, {
    staleTime: 0,
    refetchOnWindowFocus: false,
    refetchInterval: (query) => (query.state.data?.sending ? 5000 : false),
  });
  if (!q.data) return <Load query={q} />;
  return <Conversation key={id} ticket={q.data} reload={q.refetch} />;
}
