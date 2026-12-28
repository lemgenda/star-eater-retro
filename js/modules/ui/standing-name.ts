/** What an account is called: a beta tester by the role, everybody else by the tier. */
import type { Tier } from '../../../shared/accounts-contract.ts';
import type { Role } from '../../../shared/roles.ts';
import { t } from './i18n.ts';

export const standingName = ({ role, tier }: { readonly role: Role; readonly tier: Tier }): string =>
  role === 'tester' ? t('auth.role.tester') : t(`auth.tier.${tier}`);
