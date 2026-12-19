import type { Request, Response } from 'express';
import crypto from 'node:crypto';
import { z } from 'zod';
import { env, mailEnabled } from '../config/env.js';
import { Product, Review, REVIEW_STATUSES } from '../models/index.js';
import { mailer, escapeHtml as esc } from '../services/mail.js';
import { HttpError, paging } from '../utils/http.js';

const sha256 = (s: string) => crypto.createHash('sha256').update(s).digest('hex');

const schema = z.object({
  customerName: z.string().trim().min(2, 'Please enter your name').max(80),
  rating: z.coerce.number().int().min(1, 'Please choose a rating').max(5),
  comment: z.string().trim().min(10, 'Review should be at least 10 characters').max(2000),
  email: z.union([z.email('Please enter a valid email').max(120), z.literal('')]).optional().default(''),
  phone: z.string().trim().max(30).optional().default(''),
  product: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid product').nullish(),
});

export const submitReview = async (req: Request, res: Response) => {
  const data = schema.parse(req.body);
  const product = data.product ? await Product.findById(data.product).select('name').lean() : null;
  if (data.product && !product) throw new HttpError(400, 'Product not found');
  const token = crypto.randomBytes(32).toString('base64url');
  const review = await Review.create({ ...data, product: product?._id ?? null, approvalToken: sha256(token) });
  // Email failure must not lose the review: it is saved and visible in the admin panel either way
  notifyAdmin(review, product?.name, token).catch((e) => console.error('Review email failed:', e));
  res.status(201).json({ ok: true });
};

async function notifyAdmin(r: InstanceType<typeof Review>, productName: string | undefined, token: string) {
  if (!mailEnabled) return console.warn('Review saved; email skipped (set SMTP_HOST, SMTP_FROM/SMTP_USER and ADMIN_NOTIFICATION_EMAIL)');
  const link = (action: string) => `${env.backendPublicUrl}/api/reviews/moderate?token=${token}&action=${action}`;
  const btn = (href: string, label: string, bg: string) =>
    `<a href="${href}" style="display:inline-block;padding:12px 22px;margin:0 8px 8px 0;border-radius:10px;background:${bg};color:#fff;font-weight:700;text-decoration:none">${label}</a>`;
  const stars = '★'.repeat(r.rating) + '☆'.repeat(5 - r.rating);
  const row = (k: string, v: string) => (v ? `<tr><td style="padding:4px 12px 4px 0;color:#64748b">${k}</td><td style="padding:4px 0">${esc(v)}</td></tr>` : '');
  await mailer.send({
    to: env.adminNotificationEmail,
    subject: `New ${r.rating}★ review from ${r.customerName} — awaiting approval`,
    html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#0b1e47">
      <h2 style="color:#0a5fb4;margin:0 0 4px">New customer review</h2>
      <p style="margin:0 0 16px;color:#64748b">It will appear on the website only after you approve it.</p>
      <p style="font-size:22px;color:#f59e0b;margin:0 0 8px" aria-label="${r.rating} out of 5 stars">${stars}</p>
      <blockquote style="margin:0 0 16px;padding:12px 16px;background:#f1f7fd;border-left:4px solid #0a5fb4;border-radius:6px;white-space:pre-line">${esc(r.comment)}</blockquote>
      <table style="font-size:14px;margin-bottom:20px">${row('Name', r.customerName)}${row('Email', r.email ?? '')}${row('Phone', r.phone ?? '')}${row('Product', productName ?? '')}${row('Submitted', r.createdAt.toUTCString())}</table>
      ${btn(link('approve'), 'Approve &amp; Publish Live', '#059669')}${btn(link('reject'), 'Reject', '#dc2626')}
      <p style="font-size:13px;margin-top:16px"><a href="${env.adminPanelUrl}/reviews" style="color:#0a5fb4">Open Reviews in the Admin Panel</a></p>
    </div>`,
  });
}

export const listApproved = async (req: Request, res: Response) => {
  const product = String(req.query.product ?? '');
  const filter: Record<string, unknown> = { status: 'APPROVED', ...(/^[a-f\d]{24}$/i.test(product) && { product }) };
  const items = await Review.find(filter).sort({ createdAt: -1 }).limit(30)
    .select('customerName rating comment product createdAt').populate('product', 'name slug').lean();
  res.json(items);
};

export const listAdmin = async (req: Request, res: Response) => {
  const { page, limit, skip } = paging(req.query);
  const status = String(req.query.status);
  const filter: Record<string, unknown> = (REVIEW_STATUSES as readonly string[]).includes(status) ? { status } : {};
  const [items, total] = await Promise.all([
    Review.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate('product', 'name slug').lean(),
    Review.countDocuments(filter),
  ]);
  res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
};

// Any decision, from the panel or the email, retires the email token
const decide = (filter: Record<string, unknown>, status: 'APPROVED' | 'REJECTED') =>
  Review.findOneAndUpdate(filter, { status, $unset: { approvalToken: 1 } }, { returnDocument: 'after' }).populate('product', 'name slug');

export const updateStatus = async (req: Request, res: Response) => {
  const { status } = z.object({ status: z.enum(['APPROVED', 'REJECTED']) }).parse(req.body);
  const review = await decide({ _id: req.params.id }, status);
  if (!review) throw new HttpError(404, 'Review not found');
  res.json(review);
};

export const deleteReview = async (req: Request, res: Response) => {
  if (!(await Review.findByIdAndDelete(req.params.id))) throw new HttpError(404, 'Review not found');
  res.json({ ok: true });
};

/**
 * One-time links from the admin email. GET only shows a confirm button and changes nothing, because mail
 * security scanners (e.g. Outlook Safe Links) open every link in an email; the POST from that button decides.
 */
const page = (title: string, body: string, color = '#0a5fb4') =>
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head>
  <body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#f1f7fd;font-family:Arial,sans-serif;color:#0b1e47">
  <main style="max-width:440px;margin:24px;padding:32px;background:#fff;border-radius:18px;box-shadow:0 18px 48px -28px rgba(11,30,71,.35);text-align:center">
  <h1 style="margin:0 0 12px;font-size:22px;color:${color}">${title}</h1>${body}
  <p style="margin-top:20px;font-size:14px"><a href="${env.adminPanelUrl}/reviews" style="color:#0a5fb4">Open Reviews in the Admin Panel</a></p></main></body></html>`;

const moderateInput = (req: Request) => {
  const token = String(req.query.token ?? '');
  const action = req.query.action === 'approve' ? 'approve' : req.query.action === 'reject' ? 'reject' : null;
  return { token, action, hash: token.length >= 20 ? sha256(token) : '' };
};
const used = page('Link no longer valid', '<p>This review was already approved, rejected or deleted, or the link is incorrect.</p>', '#64748b');

export const moderateForm = async (req: Request, res: Response) => {
  const { action, hash } = moderateInput(req);
  const review = action && hash ? await Review.findOne({ approvalToken: hash }).lean() : null;
  if (!review) return res.status(410).send(used);
  const approve = action === 'approve';
  res.send(page(approve ? 'Approve this review?' : 'Reject this review?',
    `<p style="font-size:20px;color:#f59e0b;margin:0">${'★'.repeat(review.rating)}${'☆'.repeat(5 - review.rating)}</p>
    <p style="white-space:pre-line">“${esc(review.comment)}”</p><p style="color:#64748b">— ${esc(review.customerName)}</p>
    <form method="post"><button style="margin-top:8px;padding:12px 26px;border:0;border-radius:10px;background:${approve ? '#059669' : '#dc2626'};color:#fff;font-size:16px;font-weight:700;cursor:pointer">${approve ? 'Approve &amp; Publish Live' : 'Reject review'}</button></form>`));
};

export const moderate = async (req: Request, res: Response) => {
  const { action, hash } = moderateInput(req);
  const review = action && hash ? await decide({ approvalToken: hash }, action === 'approve' ? 'APPROVED' : 'REJECTED') : null;
  if (!review) return res.status(410).send(used);
  res.send(action === 'approve'
    ? page('Review Approved &amp; Published Live', `<p>${esc(review.customerName)}'s review is now shown on the website.</p>`, '#059669')
    : page('Review Rejected', `<p>${esc(review.customerName)}'s review will not be shown on the website.</p>`, '#dc2626'));
};
