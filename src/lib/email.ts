// Transactional email (sign-in codes, password resets, receipts) through Resend.
// Plain text only: nothing a recipient's mail client could execute.

export interface Mail {
  to: string;
  subject: string;
  text: string;
  replyTo?: string;
}

export class EmailNotConfigured extends Error {}

/**
 * Sends through Resend. DEV_LOG_EMAILS prints the email to the log instead, but only when the
 * request's hostname (passed in by the caller) is local, so the flag does nothing in production.
 */
export async function sendEmail(env: Env, mail: Mail, hostname = ''): Promise<void> {
  if (env.RESEND_API_KEY && env.EMAIL_FROM) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: env.EMAIL_FROM,
        to: [mail.to],
        subject: mail.subject,
        text: mail.text,
        ...(mail.replyTo ? { reply_to: mail.replyTo } : {}),
      }),
    });
    if (!res.ok) throw new Error(`Email provider returned ${res.status}`);
    return;
  }
  if (env.DEV_LOG_EMAILS === 'true' && (hostname === 'localhost' || hostname === '127.0.0.1')) {
    // Local development only. Never set DEV_LOG_EMAILS in production.
    console.log(JSON.stringify({ event: 'dev.email', to: mail.to, subject: mail.subject, text: mail.text }));
    return;
  }
  throw new EmailNotConfigured('No email provider configured');
}

/**
 * Runs email work after the response is sent (waitUntil) when the runtime offers it, otherwise
 * before returning. Either way the response does not depend on whether the account exists or
 * the email went out. Errors are logged, never thrown.
 */
export async function sendLater(locals: App.Locals, work: () => Promise<unknown>): Promise<void> {
  const task = work().catch((err) => {
    console.error(JSON.stringify({ event: 'email.send_failed', error: err instanceof Error ? err.message : String(err) }));
  });
  const ctx = locals.runtime?.ctx;
  if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(task);
  else await task;
}

const SIGNATURE = '\n\nShivShield\nhttps://shivshield.com\n\nIf you did not request this, you can ignore this email. Your account is safe.';

export function codeEmail(to: string, code: string, purpose: 'login' | 'reset'): Mail {
  const action = purpose === 'login' ? 'finish signing in' : 'reset your password';
  return {
    to,
    subject: purpose === 'login' ? `${code} is your ShivShield sign-in code` : `${code} is your ShivShield password reset code`,
    text:
      `Your code is: ${code}\n\nEnter it on the ShivShield page to ${action}. It expires in 10 minutes and can only be used once.` +
      `\n\nShivShield will never ask you for this code by phone, WhatsApp or email.` +
      SIGNATURE,
  };
}

export function existingAccountEmail(to: string): Mail {
  return {
    to,
    subject: 'Someone tried to create a ShivShield account with your email',
    text:
      'Someone tried to register a new ShivShield account with this email address, but you already have one.' +
      '\n\nIf it was you, sign in at https://shivshield.com/login or reset your password at https://shivshield.com/forgot-password.' +
      SIGNATURE,
  };
}

export function passwordChangedEmail(to: string): Mail {
  return {
    to,
    subject: 'Your ShivShield password was changed',
    text:
      'The password for your ShivShield account was just changed, and all other devices were signed out.' +
      '\n\nIf this was not you, reset your password now at https://shivshield.com/forgot-password and email info@shivshield.com.' +
      SIGNATURE,
  };
}

export function receiptEmail(to: string, opts: { orderId: string; item: string; amount: string; date: string }): Mail {
  return {
    to,
    subject: `Your ShivShield receipt (${opts.orderId})`,
    text:
      `Thank you for your purchase.\n\nOrder: ${opts.orderId}\nItem: ${opts.item}\nAmount paid: ${opts.amount}\nDate: ${opts.date}` +
      `\n\nStart learning at https://shivshield.com/account\nRefund policy: https://shivshield.com/refund-policy` +
      '\n\nShivShield\nhttps://shivshield.com',
  };
}
