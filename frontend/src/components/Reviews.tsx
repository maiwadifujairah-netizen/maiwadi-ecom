import { useState, type FormEvent } from 'react';
import { Building2, CheckCircle2, Quote, Send, ShieldCheck, Star, Truck } from 'lucide-react';
import { useFetch } from '../hooks/useFetch';
import { api, errorMessage } from '../services/api';
import { EMAIL_RE } from '../pages/Contact';
import { Spinner } from './States';
import { WATER_HERO } from '../utils/brand';
import type { Product, Review } from '../types';

type Form = { customerName: string; rating: number; comment: string; email: string; phone: string };
const EMPTY: Form = { customerName: '', rating: 0, comment: '', email: '', phone: '' };
type Errors = Partial<Record<keyof Form, string>>;
const TRUST = [
  { icon: ShieldCheck, label: 'Pure & Quality Checked' },
  { icon: Truck, label: 'Fast Delivery in Fujairah' },
  { icon: Building2, label: 'Trusted by Homes & Offices' },
];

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
 * `product` (product page): shows that product's reviews and attaches new ones to it.
 */
export default function Reviews({ product }: { product?: Product }) {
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
      await api.post('/reviews', { ...form, product: product?._id ?? null });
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
    <section id="reviews" className="container-x section-y">
      {/* Approved reviews first, full width, so they never push the brand card down; divider below */}
      {reviews?.length ? (
        <div className="mb-12 border-b border-slate-200/70 pb-10 sm:mb-14">
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
            <h2 className="text-2xl font-bold sm:text-3xl">Client <span className="text-ocean">reviews</span></h2>
            <div className="flex items-center gap-3 text-sm text-muted">
              <Stars value={avg} className="size-5" /> <span><b className="text-ink">{avg.toFixed(1)}</b> from {reviews.length} review{reviews.length > 1 ? 's' : ''}</span>
            </div>
          </div>
          <ul className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {reviews.map((r) => (
              <li key={r._id} className="card flex flex-col p-5 sm:p-6">
                <div className="flex items-center justify-between gap-3"><Stars value={r.rating} /><Quote className="size-5 text-ocean/25" aria-hidden="true" /></div>
                <p className="mt-3 flex-1 text-sm leading-relaxed whitespace-pre-line text-ink/80">{r.comment}</p>
                <p className="mt-4 text-sm font-bold text-ink">{r.customerName}</p>
                <p className="text-xs text-muted">{r.product && !product ? `${r.product.name} · ` : ''}{new Date(r.createdAt).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}</p>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="grid items-start gap-6 lg:grid-cols-[1.2fr_1fr] lg:gap-10">
        {/* Stretches to the form's height on lg so the empty state fills the column instead of leaving blank space */}
        <div className="flex flex-col lg:self-stretch">
          <span className="eyebrow flex items-center gap-3">Reviews <span className="h-px w-10 bg-ocean" aria-hidden="true" /></span>
          <h2 className="section-title mt-3">What our <span className="text-ocean">customers say</span></h2>
          {/* Brand card: fills the column (flex-1) so it matches the form's height on lg; the cut-out can is never cropped */}
          <div className="mt-5 flex flex-1 items-center gap-4 overflow-hidden rounded-3xl bg-[linear-gradient(160deg,#f5faff_0%,#e4f1fc_100%)] p-5 shadow-[0_18px_48px_-30px_rgb(0_119_204/0.45)] ring-1 ring-ocean/10 sm:gap-6 sm:p-7">
            <div className="min-w-0 flex-1">
              {!reviews?.length && (
                <>
                  <span className="grid size-11 place-items-center rounded-full bg-white text-amber-400 shadow-sm ring-1 ring-ocean/10"><Star className="size-5 fill-amber-400" aria-hidden="true" /></span>
                  <p className="mt-3 text-lg font-bold text-ink">No reviews yet</p>
                  <p className="mt-1 max-w-sm text-sm leading-relaxed text-muted">
                    {product ? `Be the first to share your experience with ${product.name}.` : 'Be the first to share your experience with MAI WADI.'}
                  </p>
                </>
              )}
              <ul className={`grid gap-2 ${reviews?.length ? '' : 'mt-5'}`}>
                {TRUST.map(({ icon: Icon, label }) => (
                  <li key={label} className="flex items-center gap-2.5 rounded-xl bg-white/85 px-3 py-2.5 text-[13px] leading-tight font-medium text-ink/80 ring-1 ring-ocean/10">
                    <Icon className="size-4.5 shrink-0 text-ocean" strokeWidth={1.75} aria-hidden="true" /> {label}
                  </li>
                ))}
              </ul>
            </div>
            <div className="w-24 shrink-0 bg-[radial-gradient(closest-side,rgb(255_255_255/0.95),transparent)] sm:w-32 lg:w-36 xl:w-40">
              <img src={WATER_HERO.src} alt={WATER_HERO.alt} width={WATER_HERO.width} height={WATER_HERO.height} loading="lazy" decoding="async"
                className="h-auto w-full object-contain drop-shadow-[0_18px_22px_rgb(0_119_204/0.28)]" />
            </div>
          </div>
        </div>

        <div className="card h-fit p-5 sm:p-6 lg:sticky lg:top-28">
          {state === 'sent' ? (
            <div className="flex flex-col items-center py-8 text-center" role="status">
              <CheckCircle2 className="size-14 text-emerald-500" />
              <h3 className="mt-4 text-2xl font-bold">Thank you!</h3>
              <p className="mt-2 text-muted">Your review has been submitted and will be published after approval.</p>
              <button className="btn-outline mt-6" onClick={() => setState('idle')}>Write another review</button>
            </div>
          ) : (
            <form onSubmit={submit} noValidate className="grid gap-3.5">
              <h3 className="text-xl font-bold sm:text-2xl">Write a review</h3>
              <div className="grid gap-3.5 sm:grid-cols-2">
              {field('customerName', 'Name', { autoComplete: 'name' })}
              <fieldset>
                <legend className="label">Rating</legend>
                {/* Same height as the Name input beside it */}
                <div className="flex h-[46px] items-center gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <label key={n} className="cursor-pointer rounded-md p-0.5 has-focus-visible:ring-2 has-focus-visible:ring-ocean">
                      <input type="radio" name="rating" value={n} checked={form.rating === n} onChange={() => setForm((f) => ({ ...f, rating: n }))} className="sr-only" />
                      <span className="sr-only">{n} star{n > 1 ? 's' : ''}</span>
                      <Star aria-hidden="true" className={`size-7 transition ${n <= form.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300 hover:text-amber-300'}`} />
                    </label>
                  ))}
                </div>
                {errors.rating && <p className="field-error">{errors.rating}</p>}
              </fieldset>
              </div>
              <div>
                <label htmlFor="rv-comment" className="label">Your review</label>
                <textarea id="rv-comment" rows={3} className="input resize-y" value={form.comment} onChange={set('comment')} aria-invalid={Boolean(errors.comment)} maxLength={2000} />
                {errors.comment && <p className="field-error">{errors.comment}</p>}
              </div>
              <div className="grid gap-3.5 sm:grid-cols-2">
                {field('email', 'Email (optional)', { type: 'email', autoComplete: 'email' })}
                {field('phone', 'Phone (optional)', { type: 'tel', autoComplete: 'tel' })}
              </div>
              {product && <p className="text-sm text-muted">Reviewing <b className="text-ink">{product.name}</b></p>}
              <p className="-mt-1.5 text-xs text-muted">Your email and phone are never shown publicly.</p>
              {serverError && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700" role="alert">{serverError}</p>}
              <button type="submit" className="btn-primary" disabled={state === 'sending'}>
                {state === 'sending' ? <><Spinner className="size-4" /> Submitting…</> : <>Submit review <Send className="size-4" /></>}
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
