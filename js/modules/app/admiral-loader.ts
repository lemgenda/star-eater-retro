/**
 * Fetches the trained Admiral of LemNet, about 2 MB, when an admin first plays
 * against it. The file comes from the site itself and runs in plain TypeScript,
 * so the security policy of the site stays as it is.
 */
import { admiralModel, readWeights, type AdmiralModel } from '../ai/admiral-model.ts';
import { trainedAdmiral } from '../ai/trained-admiral.ts';
import { randomSeed, Rng } from '../core/rng.ts';
import type { Admiral } from '../lemnet/lemnet-state.ts';

/** Relative: the site lies in a folder of its host. */
const FILE = './models/lemnet_admiral.bin';
/** After this long the run begins with the fixed rules. */
const PATIENCE = 15_000;

let model: AdmiralModel | null = null;

/** An Admiral for the next run. The model stays once it is there; after a failure the next run tries again. */
export async function loadAdmiral(get: typeof fetch = fetch): Promise<Admiral> {
  if (model === null) {
    // The file has no hash in its name: ask whether it is still the newest.
    const answer = await get(FILE, { cache: 'no-cache', signal: AbortSignal.timeout(PATIENCE) });
    if (!answer.ok) throw new Error(`The trained Admiral is not there: ${String(answer.status)}`);
    model = admiralModel(readWeights(await answer.arrayBuffer()));
  }
  return trainedAdmiral(model, new Rng(randomSeed()));
}
