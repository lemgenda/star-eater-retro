import { describe, expect, it, vi } from 'vitest';
import {
  SHOOTER_ROLES,
  StarEaterBcRecorder,
  StarEaterOnnxBot,
  agentActionToSnapshot,
  snapshotToAgentAction,
} from '../../js/ai-agent-bridge.ts';
import { extractWorldObservation, type AgentObservation } from '../../js/modules/ai/world-view.ts';
import { spawnCollectable } from '../../js/modules/collectables/collectable-effects.ts';
import { spawnProjectile } from '../../js/modules/combat/spawn.ts';
import { spawnEnemyOfType } from '../../js/modules/enemies/director.ts';
import { NO_INPUT } from '../../js/modules/world/types.ts';
import { newWorld } from '../helpers/world.ts';

const HIDDEN = 256;
const IDLE = { move_dir: 0, aim_x: 1, aim_y: 0, fire: 0, dash: 0, ion: 0, beam: 0 };
const VERSION_1 = ['ego', 'entities', 'h_in'];
const VERSION_2 = ['ego', 'entities', 'status', 'role_id', 'h_in'];

type Values = Float32Array | BigInt64Array;

class Tensor {
  readonly type: string;
  readonly data: Values;
  readonly dims: readonly number[];
  constructor(type: 'float32' | 'int64', data: Values, dims: readonly number[]) {
    this.type = type;
    this.data = data;
    this.dims = dims;
  }
}

/** An ONNX runtime double: records the inputs and answers `outputs`. */
function runtime(outputs: Record<string, number[]>, inputNames = VERSION_1) {
  const feeds: Record<string, { data: Values; dims: readonly number[] }>[] = [];
  return {
    feeds,
    module: {
      Tensor,
      InferenceSession: {
        create: () =>
          Promise.resolve({
            inputNames,
            run: (input: Record<string, { data: Values; dims: readonly number[] }>) => {
              // The bot reuses its state array, so keep the values as they were sent.
              feeds.push(Object.fromEntries(Object.entries(input).map(([k, t]) => [k, { data: t.data.slice(), dims: t.dims }])));
              return Promise.resolve(
                Object.fromEntries(Object.entries(outputs).map(([k, v]) => [k, { data: Float32Array.from(v), dims: [1, v.length] }])),
              );
            },
          }),
      },
    },
  };
}

function emptyField(mode: 'campaign' | 'endless' = 'campaign') {
  const w = newWorld({ mode });
  w.enemies.length = 0;
  w.projectiles.length = 0;
  w.collectables.length = 0;
  w.player.pos = { x: w.config.rules.arena.width / 2, y: w.config.rules.arena.height / 2 };
  return w;
}

describe('world observation', () => {
  it('describes an empty field as 16 ship values and 32 masked rows', () => {
    const obs = extractWorldObservation(emptyField());
    expect(obs.ego).toHaveLength(16);
    expect(obs.ego.slice(0, 2)).toEqual([0, 0]);
    expect(obs.ego[6]).toBe(1);
    expect(obs.entities).toHaveLength(32);
    expect(obs.entities.every((row) => row.length === 8)).toBe(true);
    expect(obs.entity_mask.every((m) => m === 0)).toBe(true);
  });

  it('lists the nearest things first and marks what each one is', () => {
    const w = emptyField();
    const { x, y } = w.player.pos;
    spawnEnemyOfType(w, 'rammer.teal', false).pos = { x: x + 300, y };
    spawnProjectile(w, { kind: 'burst', pos: { x: x + 50, y }, angle: 0, speed: 0, fromBoss: false });
    spawnCollectable(w, 'greenStar', { x: x + 150, y });
    const obs = extractWorldObservation(w);
    expect(obs.entity_mask.slice(0, 4)).toEqual([1, 1, 1, 0]);
    // Columns 4 and 5: 0,1 is a shot, -1,0 a collectable and 1,0 an enemy.
    expect(obs.entities.slice(0, 3).map((row) => row.slice(4, 6))).toEqual([[0, 1], [-1, 0], [1, 0]]);
  });

  it('keeps the 32 nearest things on a crowded field', () => {
    const w = emptyField();
    for (let i = 40; i > 0; i--) spawnCollectable(w, 'greenStar', { x: w.player.pos.x + i * 5, y: w.player.pos.y });
    const obs = extractWorldObservation(w);
    expect(obs.entity_mask.every((m) => m === 1)).toBe(true);
    const distances = obs.entities.map((row) => row[0] ?? Number.NaN);
    expect(distances).toEqual([...distances].sort((a, b) => a - b));
  });

  it('reads the hull and shield of an Endless ship', () => {
    const w = emptyField('endless');
    const pool = w.player.health;
    if (pool === null) throw new Error('no health pool');
    pool.hull = pool.hullMax / 2;
    pool.shield = pool.shieldMax / 4;
    expect(extractWorldObservation(w).ego.slice(6, 8)).toEqual([0.5, 0.25]);
  });
});

describe('actions', () => {
  it('turns every movement direction into input and back', () => {
    for (let dir = 0; dir <= 8; dir++) {
      const snap = agentActionToSnapshot({ ...IDLE, move_dir: dir });
      expect(snapshotToAgentAction(snap, 0).move_dir).toBe(dir);
    }
  });

  it('carries fire and the shield, and keeps the direction in range', () => {
    const snap = agentActionToSnapshot({ ...IDLE, move_dir: 99, fire: 1, dash: 1 });
    expect(snap).toMatchObject({ moveX: -0.7071, moveY: -0.7071, fireHeld: true, shieldPressed: true, ionPressed: false, beamHeld: false });
    expect(agentActionToSnapshot({ ...IDLE, move_dir: -1 })).toEqual(NO_INPUT);
  });

  it('records each power as its own action, with the aim along the ship', () => {
    expect(snapshotToAgentAction({ ...NO_INPUT, ionPressed: true, fireHeld: true }, 0)).toEqual({ ...IDLE, fire: 1, ion: 1 });
    expect(snapshotToAgentAction({ ...NO_INPUT, shieldPressed: true, beamHeld: true }, 0)).toEqual({ ...IDLE, dash: 1, beam: 1 });
    expect(snapshotToAgentAction({ ...NO_INPUT, moveX: 0.1 }, 0)).toEqual(IDLE);
  });
});

describe('model runner', () => {
  const observation = (): AgentObservation => extractWorldObservation(emptyField());

  it('refuses to act before a model is loaded', async () => {
    await expect(new StarEaterOnnxBot().act(observation())).rejects.toThrow('must be called before');
  });

  it('draws each move as often as the model rates it', async () => {
    const { module } = runtime({ move_logits: [0, 5, 5, 0, 0, 0, 0, 0, 0] });
    const moveAt = async (draw: number): Promise<number> => {
      const bot = new StarEaterOnnxBot(HIDDEN, () => draw);
      await bot.load('model.onnx', module);
      return (await bot.act(observation())).move_dir;
    };
    expect([await moveAt(0), await moveAt(0.25), await moveAt(0.75), await moveAt(1)]).toEqual([0, 1, 2, 8]);
  });

  it('is loaded only once it has a model', async () => {
    const bot = new StarEaterOnnxBot(HIDDEN);
    expect(bot.isLoaded()).toBe(false);
    await bot.load('model.onnx', runtime({}).module);
    expect(bot.isLoaded()).toBe(true);
  });

  it('picks the likeliest move and thresholds fire and dash', async () => {
    const { module, feeds } = runtime({
      move_logits: [0, 1, 5, 2, 0, 0, 0, 0, 0],
      aim_xy: [0.5, -0.5],
      fire_logit: [0.1],
      dash_logit: [-0.1],
      value: [2],
      h_out: Array.from({ length: HIDDEN }, () => 0.25),
    });
    const bot = new StarEaterOnnxBot(HIDDEN, () => 0.5);
    await bot.load('model.onnx', module);
    expect(await bot.act(observation())).toEqual({ move_dir: 2, aim_x: 0.5, aim_y: -0.5, fire: 1, dash: 0, ion: 0, beam: 0, value: 2 });
    expect(Object.keys(feeds[0] ?? {})).toEqual(VERSION_1);
    expect(feeds[0]?.['ego']?.dims).toEqual([1, 16]);
    expect(feeds[0]?.['entities']?.dims).toEqual([1, 32, 8]);
    expect(feeds[0]?.['h_in']?.dims).toEqual([1, 1, HIDDEN]);
  });

  it('gives a model of version 2 the state of the run and its role, and lets it use both weapons', async () => {
    const { module, feeds } = runtime({ ion_logit: [0.2], beam_logit: [3], dash_logit: [-1] }, VERSION_2);
    const bot = new StarEaterOnnxBot(HIDDEN);
    await bot.load('model.onnx', module);
    bot.setRole('hunter');
    const obs = observation();
    expect(await bot.act(obs)).toMatchObject({ fire: 0, dash: 0, ion: 1, beam: 1 });
    expect(feeds[0]?.['status']).toEqual({ data: Float32Array.from(obs.status), dims: [1, 21] });
    expect(feeds[0]?.['role_id']).toEqual({ data: BigInt64Array.of(4n), dims: [1] });
  });

  it('numbers the roles as the training does', () => {
    expect(SHOOTER_ROLES).toEqual(['campaign', 'autopilot', 'shepherd', 'ant', 'hunter', 'assassin', 'admiral', 'berserker', 'sentinel', 'pirate']);
  });

  it('refuses a model that asks for something unknown', async () => {
    const bot = new StarEaterOnnxBot(HIDDEN);
    await expect(bot.load('model.onnx', runtime({}, ['ego', 'pixels']).module)).rejects.toThrow('"pixels"');
    expect(bot.isLoaded()).toBe(false);
  });

  it('carries its memory to the next step and forgets it at a new episode', async () => {
    const { module, feeds } = runtime({ h_out: Array.from({ length: HIDDEN }, () => 0.25) });
    const bot = new StarEaterOnnxBot(HIDDEN);
    await bot.load('model.onnx', module);
    await bot.act(observation());
    await bot.act(observation());
    bot.resetEpisode();
    await bot.act(observation());
    expect(feeds.map((f) => f['h_in']?.data[0])).toEqual([0, 0.25, 0]);
  });

  it('stands still, aiming ahead, when the model answers nothing', async () => {
    const { module } = runtime({});
    const bot = new StarEaterOnnxBot(HIDDEN);
    await bot.load('model.onnx', module);
    expect(await bot.act({ ...observation(), entities: [[1, 2]] })).toEqual({ ...IDLE, value: 0 });
  });

  it('remembers its role', () => {
    const bot = new StarEaterOnnxBot();
    expect(bot.getRole()).toBe('autopilot');
    bot.setRole('admiral');
    expect(bot.getRole()).toBe('admiral');
  });
});

describe('trajectory recorder', () => {
  it('records only while active and numbers the frames from 0', () => {
    const recorder = new StarEaterBcRecorder();
    const obs = extractWorldObservation(emptyField());
    recorder.record(obs, IDLE, 0, false);
    expect(recorder.getFrameCount()).toBe(0);
    recorder.start();
    expect(recorder.isRecording()).toBe(true);
    recorder.record(obs, IDLE, 0.5, false);
    recorder.record(obs, IDLE, 1, true);
    recorder.stop();
    recorder.record(obs, IDLE, 9, false);
    const frames = recorder.toJsonLines().split('\n').map((line): unknown => JSON.parse(line));
    expect(frames).toMatchObject([{ step: 0, reward: 0.5, done: false }, { step: 1, reward: 1, done: true }]);
    recorder.start();
    expect(recorder.getFrameCount()).toBe(0);
  });

  it('offers the recording as a file and releases it', () => {
    const link = { href: '', download: '', click: vi.fn() };
    vi.stubGlobal('document', { createElement: () => link });
    const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:recording');
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockReturnValue(undefined);
    try {
      new StarEaterBcRecorder().downloadJsonLines();
      expect(link).toMatchObject({ href: 'blob:recording', download: 'stareater_bc_trajectory.jsonl' });
      expect(link.click).toHaveBeenCalledOnce();
      expect(revoke).toHaveBeenCalledWith('blob:recording');
    } finally {
      create.mockRestore();
      revoke.mockRestore();
      vi.unstubAllGlobals();
    }
  });
});
