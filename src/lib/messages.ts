// Messages shown after a form round-trip. Pages receive only a short code in the URL
// (?e=... or ?m=...), never free text, so nothing a visitor types is ever reflected.

export const ERRORS: Record<string, string> = {
  missing: 'Please fill in all required fields.',
  too_long: 'One of the fields is too long.',
  bad_email: 'Please enter a valid email address.',
  invalid_option: 'Please choose a valid option.',
  captcha: 'Please complete the "I am human" check and try again.',
  rate: 'Too many attempts. Please wait a few minutes and try again.',
  credentials: 'Email or password is incorrect.',
  code: 'That code is incorrect or has expired. Check the latest email, or start again.',
  code_expired: 'That code has expired or was used too many times. Please sign in again to get a new one.',
  code_locked: 'Too many wrong codes for this account. Please try again tomorrow, or contact info@shivshield.com.',
  resend_wait: 'Please wait a minute before asking for another code.',
  consent: 'Please accept the terms and privacy policy to continue.',
  adult: 'Please confirm that you are 18 or older.',
  too_short: 'Your password must be at least 12 characters. A short sentence is easy to remember and hard to guess.',
  same_as_email: 'Your password cannot be your email address.',
  breached: 'That password has appeared in a known data breach. Please choose a different one.',
  mismatch: 'The two passwords do not match.',
  current_password: 'Your current password is incorrect.',
  email_down: 'We could not send the email just now. Please try again in a few minutes, or contact info@shivshield.com.',
  server: 'Something went wrong on our side. Please try again, or email info@shivshield.com.',
  cancelled: 'Payment was cancelled. You have not been charged.',
  payment_unavailable: 'Online payment is not switched on yet. Please book a demo or contact us to enrol.',
  unavailable: 'This course cannot be bought online yet. Join the waitlist instead.',
  signin: 'Please sign in to continue.',
  forbidden: 'You do not have access to that page.',
  file_type: 'That file type is not allowed. Upload PDF, Office, ZIP, text or image files.',
  file_size: 'That file is too large.',
  stream_off: 'Video storage is not connected yet. Add the Cloudflare Stream settings first.',
  not_found: 'We could not find that student account.',
};

export const NOTICES: Record<string, string> = {
  signed_out: 'You have been signed out.',
  reset: 'Your password has been changed. Please sign in with your new password.',
  password_changed: 'Your password has been changed and your other devices have been signed out.',
  sessions_revoked: 'All your other devices have been signed out.',
  code_sent: 'If a new code can be sent, it is on its way. You can ask for one once a minute, up to 3 times. Check your inbox (and the spam folder).',
  delete_requested: 'Your account has been deleted. We have kept only the records Indian tax law requires.',
  paid: 'Payment received. Your course is ready below.',
  uploaded: 'Upload complete.',
  saved: 'Saved.',
  enrolled: 'Access granted.',
  refunded: 'Order marked as refunded. The course was removed unless another paid order for it remains.',
};

export function messageFrom(url: URL): { error?: string; notice?: string } {
  const e = url.searchParams.get('e');
  const m = url.searchParams.get('m');
  return {
    error: e && ERRORS[e] ? ERRORS[e] : undefined,
    notice: m && NOTICES[m] ? NOTICES[m] : undefined,
  };
}
