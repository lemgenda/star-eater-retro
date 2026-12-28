/**
 * Emails of the beta test in English and Croatian. Links carry their secret in
 * the URL fragment, like the account emails (email-templates.ts).
 */
import type { Locale } from '../../../../shared/locales.ts';
import type { EmailMessage } from './email.ts';

export type BetaMail = 'confirm' | 'known' | 'accepted' | 'promoted' | 'rejected';

interface Text {
  readonly subject: string;
  /** `{name}` is the nickname. */
  readonly body: string;
  /** The line above the link that withdraws; null when the mail has none. */
  readonly withdraw: string | null;
}

const TEXT: Readonly<Record<Locale, Readonly<Record<BetaMail, Text>>>> = {
  en: {
    confirm: {
      subject: 'Confirm your application to test Star Eater Retro',
      body: 'Open this link within 24 hours to send us your application. If you did not apply, ignore this email and we delete everything.',
      withdraw: null,
    },
    known: {
      subject: 'We already have your application to test Star Eater Retro',
      body: 'Somebody applied again with this address. Your first application still counts, and nothing changed.',
      withdraw: null,
    },
    accepted: {
      subject: 'You are in: welcome to the Star Eater Retro beta team',
      body: 'Congratulations, {name}! You are now a beta tester.\n\nOpen this link within 7 days to choose your password. Your account is ready, with the rank of Ace and the role of Beta Tester.',
      withdraw: 'To leave the beta test and delete your application, open this link:',
    },
    promoted: {
      subject: 'You are in: welcome to the Star Eater Retro beta team',
      body: 'Congratulations, {name}! You are now a beta tester.\n\nSign in as always: your account has the role of Beta Tester and at least the rank of Ace. Your nickname, progress and scores stay as they are.',
      withdraw: 'To leave the beta test and delete your application, open this link:',
    },
    rejected: {
      subject: 'Your application to test Star Eater Retro',
      body: 'Thank you for applying, {name}. The beta team is full, so we cannot offer you a place at the moment. The game is free to play for everyone, and we would be happy to see you there.\n\nWe delete your application in 30 days.',
      withdraw: 'To delete it now, open this link:',
    },
  },
  hr: {
    confirm: {
      subject: 'Potvrdi prijavu za testiranje igre Star Eater Retro',
      body: 'Otvori ovu poveznicu u roku od 24 sata da nam pošalješ prijavu. Ako prijava nije tvoja, zanemari ovaj email i sve ćemo obrisati.',
      withdraw: null,
    },
    known: {
      subject: 'Već imamo tvoju prijavu za testiranje igre Star Eater Retro',
      body: 'Netko se ponovno prijavio s ovom adresom. Tvoja prva prijava i dalje vrijedi i ništa se nije promijenilo.',
      withdraw: null,
    },
    accepted: {
      subject: 'Dobrodošlica u beta tim igre Star Eater Retro',
      body: 'Čestitamo, {name}! Od sada testiraš igru s nama.\n\nOtvori ovu poveznicu u roku od 7 dana i odaberi lozinku. Račun te čeka, s činom asa i ulogom beta testera.',
      withdraw: 'Ako želiš napustiti beta test i obrisati prijavu, otvori ovu poveznicu:',
    },
    promoted: {
      subject: 'Dobrodošlica u beta tim igre Star Eater Retro',
      body: 'Čestitamo, {name}! Od sada testiraš igru s nama.\n\nPrijavi se kao i uvijek: tvoj račun ima ulogu beta testera i najmanje čin asa. Nadimak, napredak i rezultati ostaju isti.',
      withdraw: 'Ako želiš napustiti beta test i obrisati prijavu, otvori ovu poveznicu:',
    },
    rejected: {
      subject: 'Tvoja prijava za testiranje igre Star Eater Retro',
      body: 'Hvala na prijavi, {name}. Beta tim je popunjen pa ti trenutačno ne možemo ponuditi mjesto. Igra je besplatna za sve i bit će nam drago da igraš.\n\nTvoju prijavu brišemo za 30 dana.',
      withdraw: 'Ako želiš da je obrišemo odmah, otvori ovu poveznicu:',
    },
  },
};

export interface BetaMailParts {
  readonly to: string;
  readonly locale: Locale;
  readonly nickname: string;
  /** The link the mail is about: to confirm, or to choose a password. */
  readonly link?: string;
  readonly withdraw?: string;
}

/** The application page with a secret for `action`. */
export function betaUrl(appUrl: string, locale: Locale, action: 'confirm' | 'withdraw', secret: string): string {
  return new URL(`${locale === 'hr' ? 'beta-hr.html' : 'beta.html'}#${action}=${secret}`, appUrl).href;
}

export function betaEmail(kind: BetaMail, parts: BetaMailParts): EmailMessage {
  const t = TEXT[parts.locale][kind];
  const blocks = [t.body.replace('{name}', parts.nickname)];
  if (parts.link !== undefined) blocks.push(parts.link);
  if (t.withdraw !== null && parts.withdraw !== undefined) blocks.push(`${t.withdraw}\n${parts.withdraw}`);
  return { to: parts.to, subject: t.subject, text: `${blocks.join('\n\n')}\n` };
}
