/**
 * Text of the account emails in English and Croatian. Links carry the
 * secret in the URL fragment (`#auth=<purpose>:<secret>`), so it never
 * reaches server logs or a Referer header.
 */
import type { EmailTokenPurpose } from '../../../../shared/accounts-contract.ts';
import type { EmailMessage } from './email.ts';

export type MailLocale = 'en' | 'hr';

const TEXT: Readonly<Record<MailLocale, Readonly<Record<EmailTokenPurpose, { subject: string; body: string }>>>> = {
  en: {
    setup: {
      subject: 'Finish creating your Star Eater Retro account',
      body: 'Open this link within 15 minutes to choose your nickname and password. It works once.',
    },
    login: {
      subject: 'Your Star Eater Retro sign-in link',
      body: 'Open this link within 15 minutes to sign in. It works once.',
    },
    reset: {
      subject: 'Reset your Star Eater Retro password',
      body: 'Open this link within 15 minutes to set a new password. It works once and signs you out everywhere else.',
    },
    'email-change': {
      subject: 'Confirm your new Star Eater Retro email address',
      body: 'Open this link within 15 minutes to confirm this address. It works once.',
    },
  },
  hr: {
    setup: {
      subject: 'Dovrši izradu računa za Star Eater Retro',
      body: 'Otvori ovu poveznicu u roku od 15 minuta i odaberi nadimak i lozinku. Radi samo jednom.',
    },
    login: {
      subject: 'Tvoja poveznica za prijavu u Star Eater Retro',
      body: 'Otvori ovu poveznicu u roku od 15 minuta za prijavu. Radi samo jednom.',
    },
    reset: {
      subject: 'Nova lozinka za Star Eater Retro',
      body: 'Otvori ovu poveznicu u roku od 15 minuta i postavi novu lozinku. Radi samo jednom i odjavljuje te sa svih drugih uređaja.',
    },
    'email-change': {
      subject: 'Potvrdi novu email adresu za Star Eater Retro',
      body: 'Otvori ovu poveznicu u roku od 15 minuta i potvrdi ovu adresu. Radi samo jednom.',
    },
  },
};

const IGNORE: Readonly<Record<MailLocale, string>> = {
  en: 'If you did not ask for this, ignore this email; nothing changes.',
  hr: 'Ako ovo nisi zatražio ili zatražila, zanemari ovaj email; ništa se ne mijenja.',
};

export function linkUrl(appUrl: string, purpose: EmailTokenPurpose, secret: string): string {
  return `${appUrl.replace(/#.*$/, '')}#auth=${purpose}:${secret}`;
}

export function linkEmail(to: string, purpose: EmailTokenPurpose, url: string, locale: MailLocale): EmailMessage {
  const t = TEXT[locale][purpose];
  return { to, subject: t.subject, text: `${t.body}\n\n${url}\n\n${IGNORE[locale]}\n` };
}

export type NoticeKind = 'email-changed' | 'password-changed' | 'account-deleted';

const NOTICES: Readonly<Record<MailLocale, Readonly<Record<NoticeKind, { subject: string; body: string }>>>> = {
  en: {
    'email-changed': {
      subject: 'Your Star Eater Retro email address was changed',
      body: 'The email address of your account was just changed, and this address is no longer used.',
    },
    'password-changed': {
      subject: 'Your Star Eater Retro password was changed',
      body: 'The password of your account was just changed, and your other devices were signed out.',
    },
    'account-deleted': {
      subject: 'Your Star Eater Retro account was deleted',
      body: 'Your account and its data were deleted as you asked. Leaderboard scores now show as a deleted pilot.',
    },
  },
  hr: {
    'email-changed': {
      subject: 'Email adresa za Star Eater Retro je promijenjena',
      body: 'Email adresa tvog računa upravo je promijenjena i ova se adresa više ne koristi.',
    },
    'password-changed': {
      subject: 'Lozinka za Star Eater Retro je promijenjena',
      body: 'Lozinka tvog računa upravo je promijenjena, a ostali uređaji su odjavljeni.',
    },
    'account-deleted': {
      subject: 'Račun za Star Eater Retro je obrisan',
      body: 'Tvoj račun i njegovi podaci obrisani su kako si zatražio ili zatražila. Rezultati na ljestvici sada se prikazuju kao obrisani pilot.',
    },
  },
};

const NOT_YOU: Readonly<Record<MailLocale, string>> = {
  en: 'If this was not you, reset your password at once from the sign-in form, or reply to the contact address in the privacy notice.',
  hr: 'Ako to nisi bio ili bila ti, odmah postavi novu lozinku iz obrasca za prijavu ili se javi na kontaktnu adresu iz obavijesti o privatnosti.',
};

/** A security notice with no link, so it cannot be used for phishing look-alikes. */
export function noticeEmail(to: string, kind: NoticeKind, locale: MailLocale): EmailMessage {
  const n = NOTICES[locale][kind];
  const tail = kind === 'account-deleted' ? '' : `\n\n${NOT_YOU[locale]}`;
  return { to, subject: n.subject, text: `${n.body}${tail}\n` };
}
