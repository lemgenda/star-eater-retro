/** The application page of the beta test (beta.html, beta-hr.html). */
import { ApiTransport } from './modules/accounts/api-transport.ts';
import { ApplicationPage } from './modules/beta/application-page.ts';
import { detach } from './modules/core/detach.ts';

const url = import.meta.env.VITE_LEADERBOARD_URL ?? '';
const page = new ApplicationPage(url === '' ? null : new ApiTransport(url));
const { hash } = location;
// The secret of the link does not stay in the address.
if (hash.includes('=')) history.replaceState(null, '', location.pathname + location.search);
detach(page.open(hash), 'beta.openRejected');
