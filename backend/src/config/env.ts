import './loadEnv.js';

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing required env var ${name}`);
  return v;
}

export const env = {
  isProd: process.env.NODE_ENV === 'production',
  port: Number(process.env.PORT) || 5000,
  mongoUri: required('MONGODB_URI'),
  // Database inside the cluster; without it an Atlas URI with no /path silently uses "test"
  mongoDb: process.env.MONGODB_DB || 'maiwadi',
  jwtSecret: required('JWT_SECRET'),
  // Frontend + admin origins allowed by CORS (trailing slashes stripped: browsers send origins without one)
  clientUrls: (process.env.CLIENT_URL || 'http://localhost:5173,http://localhost:5174').split(',').map((s) => s.trim().replace(/\/+$/, '')).filter(Boolean),
  // 'lax' when apps reach the API same-site (dev on localhost, or via a /api rewrite); 'none' for cross-site API calls
  cookieSameSite: (process.env.COOKIE_SAMESITE === 'none' ? 'none' : 'lax') as 'lax' | 'none',
  // Google Web OAuth client ID (same one the website + admin use). Unset = Google sign-in disabled.
  googleClientId: process.env.GOOGLE_CLIENT_ID?.trim() || '',
  // Public base URL of this API (e.g. https://mai-wadi-api.onrender.com), used for links in emails
  backendPublicUrl: (process.env.BACKEND_PUBLIC_URL || `http://localhost:${Number(process.env.PORT) || 5000}`).replace(/\/+$/, ''),
  // Admin panel origin, for the "Open Reviews" link in emails
  adminPanelUrl: (process.env.ADMIN_PANEL_URL || 'http://localhost:5174').replace(/\/+$/, ''),
  adminNotificationEmail: process.env.ADMIN_NOTIFICATION_EMAIL?.trim() || '',
  smtp: {
    host: process.env.SMTP_HOST?.trim() || '',
    port: Number(process.env.SMTP_PORT) || 587,
    user: process.env.SMTP_USER?.trim() || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM?.trim() || process.env.SMTP_USER?.trim() || '',
  },
  cloudinary: {
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  },
  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID,
    keySecret: process.env.RAZORPAY_KEY_SECRET,
  },
};

export const cloudinaryEnabled = Boolean(env.cloudinary.cloud_name && env.cloudinary.api_key && env.cloudinary.api_secret);
export const mailEnabled = Boolean(env.smtp.host && env.smtp.from && env.adminNotificationEmail);
export const razorpayEnabled = Boolean(env.razorpay.keyId && env.razorpay.keySecret);

if (env.isProd && env.jwtSecret.length < 32) throw new Error('JWT_SECRET must be at least 32 characters in production');
