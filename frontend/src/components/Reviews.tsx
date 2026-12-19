import { useState, type FormEvent } from 'react';
import { CheckCircle2, Quote, Send, Star } from 'lucide-react';
import { useFetch } from '../hooks/useFetch';
import { api, errorMessage } from '../services/api';
import { EMAIL_RE } from '../pages/Contact';
import { Spinner } from './States';
import type { Product, Review } from '../types';

type Form = { customerName: string; rating: number; comment: string; email: string; phone: string; product: string };
const EMPTY: Form = { customerName: '', rating: 0, comment: '', email: '', phone: '', product: '' };
type Errors = Partial<Record<keyof Form, string>>;

function validate(f: Form) {
  const e: Errors = {};
  if (f.customerName.trim().length < 2) e.customerName = 'Please enter your name';
  if (!f.rating) e.rating = 'Please choose a rating';
  if (f.comment.trim().length < 10) e.comment = 'Review should be at least 10 characters';
  if (f.email && !EMAIL_RE.test(f.email.trim())) e.email = 'Please enter a valid email';
  if (f.phone && !/^[+\d][\d\s-]{6,19}$/.test(f.phone.trim())) e.phone = 'Please enter a valid phone number';
  return e;
}

const Stars = ({ value, className = 'size-4' }: { value: number; className?: string }) => (
  <span className="flex gap-0.5" role="img" aria-label={`${value} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map((n) => <Star key={n} aria-hidden="true" className={`${className} ${n <= Math.round(value) ? 'fill-amber-400 text-amber-400' : 'fill-slate-200 text-slate-200'}`} />)}
  </span>
);

/**
 * Approved reviews + "Write a review" form. New reviews stay hidden until an admin approves them.
 * `product` (product page): shows that product's reviews and attaches new ones to it; otherwise `products` fills an optional picker.
 */
export default function Reviews({ products = [], product }: { products?: Product[]; product?: Product }) {
  const { data: reviews } = useFetch<Review[]>(product ? `/reviews/approved?product=${product._id}` : '/reviews/approved', true);
  const [form, setForm] = useState<Form>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [serverError, setServerError] = useState('');
  const set = (k: keyof Form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const avg = reviews?.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0;

  async function submit(e: FormEvent) {
    e.preventDefault();
    const errs = validate(form);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setState('sending');
    setServerError('');
    try {
      await api.post('/reviews', { ...form, product: product?._id ?? (form.product || null) });
      setState('sent');
      setForm(EMPTY);
    } catch (err) {
      setServerError(errorMessage(err));
      setState('idle');
    }
  }

  const field = (k: 'customerName' | 'email' | 'phone', label: string, props: Record<string, unknown> = {}) => (
    <div>
      <label htmlFor={`rv-${k}`} className="label">{label}</label>
      <input id={`rv-${k}`} className="input" value={form[k]} onChange={set(k)} aria-invalid={Boolean(errors[k])} aria-describedby={errors[k] ? `rv-${k}-err` : undefined} {...props} />
      {errors[k] && <p id={`rv-${k}-err`} className="field-error">{errors[k]}</p>}
    </div>
  );

  return (
    <section id="reviews" className="container-x section-y grid gap-8 lg:grid-cols-[1.2fr_1fr] lg:gap-12">
      <div>
        <span className="eyebrow flex items-center gap-3">Reviews <span className="h-px w-10 bg-ocean" aria-hidden="true" /></span>
        <h2 className="section-title mt-3">What our <span className="text-ocean">customers say</span></h2>
        {reviews?.length ? (
          <>
            <div className="mt-4 flex items-center gap-3 text-sm text-muted">
              <Stars value={avg} className="size-5" /> <span><b className="text-ink">{avg.toFixed(1)}</b> from {reviews.length} review{reviews.length > 1 ? 's' : ''}</span>
            </div>
            <ul className="mt-6 grid gap-4 sm:grid-cols-2">
              {reviews.map((r) => (
                <li key={r._id} className="card flex flex-col p-5">
                  <div className="flex items-center justify-between gap-3"><Stars value={r.rating} /><Quote className="size-5 text-ocean/25" aria-hidden="true" /></div>
                  <p className="mt-3 flex-1 text-sm leading-relaxed whitespace-pre-line text-ink/80">{r.comment}</p>
                  <p className="mt-4 text-sm font-bold text-ink">{r.customerName}</p>
                  <p className="text-xs text-muted">{r.product && !product ? `${r.product.name} · ` : ''}{new Date(r.createdAt).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}</p>
                </li>
              ))}
            </ul>
          </>
        ) : <p className="mt-4 max-w-md text-muted">{product ? `No reviews of ${product.name} yet. Be the first to review it.` : 'No reviews yet. Be the first to tell us about your MAI WADI experience.'}</p>}
      </div>

      <div className="card h-fit p-6 sm:p-8 lg:sticky lg:top-28">
        {state === 'sent' ? (
          <div className="flex flex-col items-center py-10 text-center" role="status">
            <CheckCircle2 className="size-14 text-emerald-500" />
            <h3 className="mt-4 text-2xl font-bold">Thank you!</h3>
            <p className="mt-2 text-muted">Your review has been submitted and will be published after approval.</p>
            <button className="btn-outline mt-6" onClick={() => setState('idle')}>Write another review</button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="grid gap-5">
            <h3 className="text-2xl font-bold">Write a review</h3>
            {field('customerName', 'Name', { autoComplete: 'name' })}
            <fieldset>
              <legend className="label">Rating</legend>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <label key={n} className="cursor-pointer rounded-md p-0.5 has-focus-visible:ring-2 has-focus-visible:ring-ocean">
                    <input type="radio" name="rating" value={n} checked={form.rating === n} onChange={() => setForm((f) => ({ ...f, rating: n }))} className="sr-only" />
                    <span className="sr-only">{n} star{n > 1 ? 's' : ''}</span>
                    <Star aria-hidden="true" className={`size-8 transition ${n <= form.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300 hover:text-amber-300'}`} />
                  </label>
                ))}
              </div>
              {errors.rating && <p className="field-error">{errors.rating}</p>}
            </fieldset>
            <div>
              <label htmlFor="rv-comment" className="label">Your review</label>
              <textarea id="rv-comment" rows={4} className="input resize-y" value={form.comment} onChange={set('comment')} aria-invalid={Boolean(errors.comment)} maxLength={2000} />
              {errors.comment && <p className="field-error">{errors.comment}</p>}
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              {field('email', 'Email (optional)', { type: 'email', autoComplete: 'email' })}
              {field('phone', 'Phone (optional)', { type: 'tel', autoComplete: 'tel' })}
            </div>
            {product ? <p className="-mt-2 text-sm text-muted">Reviewing <b className="text-ink">{product.name}</b></p> : products.length > 0 && (
              <div>
                <label htmlFor="rv-product" className="label">Product (optional)</label>
                <select id="rv-product" className="input" value={form.product} onChange={set('product')}>
                  <option value="">General review</option>
                  {products.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
                </select>
              </div>
            )}
            <p className="-mt-2 text-xs text-muted">Your email and phone are never shown publicly.</p>
            {serverError && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700" role="alert">{serverError}</p>}
            <button type="submit" className="btn-primary" disabled={state === 'sending'}>
              {state === 'sending' ? <><Spinner className="size-4" /> Submitting…</> : <>Submit review <Send className="size-4" /></>}
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
