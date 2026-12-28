/** Opens the test ships for beta testers with enough hours of play, and tells each of them once by email. */
import * as z from 'zod';
import { LOCALES, type Locale } from '../../../../shared/locales.ts';
import { TEST_SHIP_HOURS } from '../../../../shared/test-ships.ts';
import type { AccountDeps, SqlDatabase } from '../env.ts';
import { log } from '../services/log.ts';
import { EmailSendError, type EmailMessage } from './email.ts';

const TEXT: Readonly<Record<Locale, { readonly subject: string; readonly body: string }>> = {
  en: {
    subject: 'New for you in Star Eater Retro: test ships',
    body: `Hello {name},

you have played {hours} hours as a beta tester. Thank you! Your hangar now has something only testers get: test ships.

What it is
Open the hangar and look for "Test ship" at the top. With - and + you set the whole ship, every part and every weapon, to a level from 1 to 10. "Own" brings your own ship back.

How to use it
1. Choose a level and start Survival. The run starts at once.
2. Play a few runs with a weak ship (level 1 to 3), a middle one (4 to 7) and a strong one (8 to 10).
3. Watch for what does not feel right: levels that are too hard or too easy, bosses that take too long or fall too fast, upgrades you do not notice, and slow or jerky play with a strong ship.
4. Tell us at once: pause the game and press "Report a problem". The report names the level of the ship by itself.

Good to know
Runs with a test ship are practice. They are not saved and set no high score, and your own ship, upgrades and saved runs stay as they are. Your play time still counts. We count how far each ship level comes, to set the difficulty right.

Play here:`,
  },
  hr: {
    subject: 'Novo za tebe u igri Star Eater Retro: probni brodovi',
    body: `Bok, {name}!

Iza tebe je {hours} sati igranja u beta timu. Hvala ti! U tvom hangaru sada je nešto što imaju samo testeri: probni brodovi.

Što je to
Otvori hangar i na vrhu potraži "Probni brod". Tipkama - i + cijeli brod, svaki dio i svako oružje, postavljaš na razinu od 1 do 10. "Moj" vraća tvoj vlastiti brod.

Kako ga koristiti
1. Odaberi razinu i pokreni preživljavanje. Igra počinje odmah.
2. Odigraj nekoliko igara sa slabim brodom (razina 1 do 3), srednjim (4 do 7) i jakim (8 do 10).
3. Obrati pažnju na ono što ne djeluje dobro: preteške ili prelagane razine, bossove koji traju predugo ili padaju prebrzo, nadogradnje koje se ne primjećuju te sporu ili isprekidanu igru s jakim brodom.
4. Javi nam odmah: pauziraj igru i pritisni "Prijavi problem". Prijava sama navodi razinu broda.

Dobro je znati
Igre s probnim brodom su za vježbu. Ne spremaju se i ne ulaze u najbolje rezultate, a tvoj brod, nadogradnje i spremljene igre ostaju kakvi jesu. Vrijeme igranja i dalje se broji. Brojimo dokle stiže koja razina broda kako bismo dobro podesili težinu.

Igraj ovdje:`,
  },
};

function unlockEmail(to: string, locale: Locale, nickname: string, appUrl: string): EmailMessage {
  const { subject, body } = TEXT[locale];
  return { to, subject, text: `${body.replace('{name}', nickname).replace('{hours}', TEST_SHIP_HOURS.toString())}\n\n${appUrl}\n` };
}

const rowSchema = z.object({ id: z.string(), email: z.string(), nickname: z.string(), locale: z.enum(LOCALES).nullable() });

/**
 * For one account after its play time grew, or for everybody in the daily job,
 * which sends again what failed. Returns how many emails went out.
 */
export async function unlockTestShips(db: SqlDatabase, mail: Pick<AccountDeps, 'email' | 'appUrl'>, userId: string | null = null): Promise<number> {
  await db
    .prepare(
      `UPDATE users SET test_ships = 1
       WHERE test_ships = 0 AND tester_since IS NOT NULL AND role = 'player' AND status = 'active' AND (? IS NULL OR id = ?)
         AND (SELECT SUM(p.active_s) FROM play_sessions p WHERE p.user_id = users.id AND p.started_at >= users.tester_since) >= ?`,
    )
    .bind(userId, userId, TEST_SHIP_HOURS * 3600)
    .run();
  const { results } = await db
    .prepare(
      `SELECT u.id, u.email, u.nickname, p.locale FROM users u LEFT JOIN profiles p ON p.user_id = u.id
       WHERE u.test_ships = 1 AND u.tester_since IS NOT NULL AND u.status = 'active' AND u.nickname IS NOT NULL AND (? IS NULL OR u.id = ?)`,
    )
    .bind(userId, userId)
    .all();
  let sent = 0;
  for (const row of results.map((raw) => rowSchema.parse(raw))) {
    // Taken first, so two reports at the same moment send one email.
    const taken = await db.prepare('UPDATE users SET test_ships = 2 WHERE id = ? AND test_ships = 1').bind(row.id).run();
    if (taken.meta.changes !== 1) continue;
    try {
      await mail.email.send(unlockEmail(row.email, row.locale ?? 'en', row.nickname, mail.appUrl));
      sent++;
    } catch (error) {
      await db.prepare('UPDATE users SET test_ships = 1 WHERE id = ?').bind(row.id).run();
      if (!(error instanceof EmailSendError)) throw error;
      log('warning', 'testShips.emailFailed', { error: error.message });
    }
  }
  return sent;
}
