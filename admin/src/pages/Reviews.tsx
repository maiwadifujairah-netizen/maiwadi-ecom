import { useState } from 'react';
import { Check, Mail, Phone, Star, Trash2, X } from 'lucide-react';
import { useFetch } from '../hooks/useFetch';
import { useUI } from '../context/UIContext';
import { api, errorMessage, SITE_URL } from '../services/api';
import { AdminHeader } from '../components/AdminUI';
import Pagination from '../components/Pagination';
import StatusBadge from '../components/StatusBadge';
import { EmptyState, ErrorState, Loading } from '../components/States';
import { formatDate, telHref } from '../utils/format';
import type { Paged, Review, ReviewStatus } from '../types';

const FILTERS: { value: '' | ReviewStatus; label: string }[] = [
  { value: 'PENDING', label: 'Pending' }, { value: 'APPROVED', label: 'Approved' }, { value: 'REJECTED', label: 'Rejected' }, { value: '', label: 'All' },
];

export default function AdminReviews() {
  const [status, setStatus] = useState<'' | ReviewStatus>('PENDING');
  const [page, setPage] = useState(1);
  const { data, loading, error, reload } = useFetch<Paged<Review>>(`/reviews/admin?page=${page}&status=${status}`);
  const { toast, confirm } = useUI();

  async function setReviewStatus(r: Review, s: 'APPROVED' | 'REJECTED') {
    try {
      await api.patch(`/reviews/${r._id}/status`, { status: s });
      toast(s === 'APPROVED' ? 'Review approved and published on the website' : 'Review rejected');
      reload();
    } catch (e) {
      toast(errorMessage(e), 'error');
    }
  }

  async function remove(r: Review) {
    if (!(await confirm({ title: 'Delete this review?', message: 'It is removed permanently.', confirmText: 'Delete', danger: true }))) return;
    try {
      await api.delete(`/reviews/${r._id}`);
      toast('Review deleted');
      reload();
    } catch (e) {
      toast(errorMessage(e), 'error');
    }
  }

  return (
    <>
      <AdminHeader title="Customer reviews" text="Reviews appear on the website only after you approve them." />
      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button key={f.label} onClick={() => { setStatus(f.value); setPage(1); }} className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${status === f.value ? 'bg-ocean text-white' : 'bg-white text-ink/70 ring-1 ring-slate-200 hover:ring-ocean'}`}>
            {f.label}
          </button>
        ))}
      </div>
      {loading && !data ? <Loading /> : error ? <ErrorState message={error} onRetry={reload} />
        : !data?.items.length ? <div className="card"><EmptyState title={status ? `No ${status.toLowerCase()} reviews` : 'No reviews yet'} /></div>
        : (
          <ul className="space-y-4">
            {data.items.map((r) => (
              <li key={r._id} className={`card p-5 ${r.status === 'PENDING' ? 'border-l-4 border-l-amber-400' : ''}`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold">{r.customerName}</p><StatusBadge status={r.status} />
                      <span className="flex" role="img" aria-label={`${r.rating} out of 5 stars`}>
                        {[1, 2, 3, 4, 5].map((n) => <Star key={n} className={`size-4 ${n <= r.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} aria-hidden="true" />)}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                      {r.email && <a href={`mailto:${r.email}`} className="inline-flex items-center gap-1.5 text-deep hover:text-ocean"><Mail className="size-3.5" /> {r.email}</a>}
                      {r.phone && <a href={telHref(r.phone)} className="inline-flex items-center gap-1.5 text-deep hover:text-ocean"><Phone className="size-3.5" /> {r.phone}</a>}
                      {r.product && <a href={`${SITE_URL}/products/${r.product.slug}`} target="_blank" rel="noopener" className="text-deep hover:text-ocean">Product: {r.product.name}</a>}
                    </div>
                  </div>
                  <p className="text-xs text-muted">{formatDate(r.createdAt, true)}</p>
                </div>
                <p className="mt-3 text-sm leading-relaxed whitespace-pre-line text-ink/80">{r.comment}</p>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {r.status !== 'APPROVED' && <button className="btn-primary btn-sm" onClick={() => setReviewStatus(r, 'APPROVED')}><Check className="size-4" /> Approve</button>}
                  {r.status !== 'REJECTED' && <button className="btn-outline btn-sm" onClick={() => setReviewStatus(r, 'REJECTED')}><X className="size-4" /> Reject</button>}
                  <button className="ml-auto rounded-lg p-2 text-red-600 hover:bg-red-50" onClick={() => remove(r)} aria-label="Delete review"><Trash2 className="size-4" /></button>
                </div>
              </li>
            ))}
          </ul>
        )}
      {data && <Pagination page={data.page} pages={data.pages} onChange={setPage} />}
    </>
  );
}
