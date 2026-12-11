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
