import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { KEEP_OFF } from '../../src/core/group';
import { worldToTile, type Vec } from '../../src/core/movement';
import { readParkMap } from '../../src/core/parkMap';
import { CALM_MS, HelloBag, HELLO_REST_MS, Staff, STAFF_ANTICS, STAFF_FRAMES, type StaffMember, type StaffNow } from '../../src/core/staff';
import type { TiledMap } from '../../src/core/tiledmap';
import { rectContains } from '../../src/core/interaction';
import { STAFF } from '../../src/data/visitors3d';

const seeded = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const maps = Object.fromEntries(['zoo', 'zoo-grande'].map((n) => [n, readParkMap(JSON.parse(readFileSync(`public/assets/maps/${n}.tmj`, 'utf8')) as TiledMap, 0.68, [])]));
const map = maps.zoo!;
const MS = 40;
const FAR: Vec = { x: -5000, y: -5000 };
const nowOf = (at: Vec = FAR, rest: Partial<StaffNow> = {}): StaffNow => ({ keeper: { at, free: true }, seen: () => true, tutorial: false, ...rest });
const staffOf = (seed = 3): { staff: Staff; tall: StaffMember; short: StaffMember } => {
  const staff = new Staff(map, seeded(seed));
  const [tall, short] = staff.members as [StaffMember, StaffMember];
  return { staff, tall, short };
};
const run = (staff: Staff, ms: number, now: () => StaffNow, each?: () => void): void => {
  for (let t = 0; t < ms; t += MS) {
    staff.update(MS, now());
    each?.();
  }
};
const hellos = (m: StaffMember): string[] => m.log.filter((l) => l === 'hola' || l === 'gesto');
const beside = (m: StaffMember): StaffNow => nowOf({ x: m.pos.x + 30, y: m.pos.y });
/** Ella se acerca un segundo largo y se va; `rest`, lo que tarda en volver. */
const visit = (staff: Staff, m: StaffMember, rest = HELLO_REST_MS): boolean => {
  const before = hellos(m).length;
  run(staff, 2500, () => beside(m));
  run(staff, rest, () => nowOf());
  return hellos(m).length > before;
};
/** Sin gracias ni cruces de por medio. */
const quietly = (m: StaffMember): void => { m.playful = false; };

describe('saludar a la cuidadora', () => {
  it('la primera vez, siempre; y uno solo mientras siga al lado, aunque pasen 45 s', () => {
    for (const who of [0, 1]) {
      const { staff } = staffOf();
      const m = staff.members[who]!;
      run(staff, 90_000, () => beside(m));
      expect(hellos(m)).toHaveLength(1);
    }
  });
  it('se para, se vuelve hacia ella y luego sigue con lo suyo; ella lo devuelve solo quieta y a pie', () => {
    const { staff, tall } = staffOf();
    staff.update(MS, beside(tall));
    expect(tall).toMatchObject({ doing: 'saluda', facing: 'right' });
    expect(tall.frame).toMatchObject({ name: expect.stringMatching(/^hola-lado/), flip: true });
    expect(staff.takeAnswer()).toBe(true);
    expect(staff.takeAnswer()).toBe(false);
    const was = { ...tall.pos };
    run(staff, 900, () => beside(tall));
    expect(tall.pos).toEqual(was);
    run(staff, 400, () => beside(tall));
    expect(tall.doing).not.toBe('saluda');
    const other = staffOf();
    other.staff.update(MS, nowOf({ x: other.tall.pos.x, y: other.tall.pos.y - 40 }, { keeper: { at: { x: other.tall.pos.x, y: other.tall.pos.y - 40 }, free: false } }));
    expect(other.tall.frame.name).toMatch(/^hola-arriba/);
    expect(other.staff.takeAnswer()).toBe(false);
  });
  it('si vuelve antes de 45 s no saluda ni gasta bolsa; entre 64 y 120 px no cuenta como otra vez', () => {
    const { staff, tall } = staffOf();
    quietly(tall);
    expect(visit(staff, tall, 5000)).toBe(true);
    for (let i = 0; i < 3; i++) expect(visit(staff, tall, 3000)).toBe(false);
    run(staff, HELLO_REST_MS, () => nowOf());
    // La bolsa sigue con el «no» que quedaba.
    expect(visit(staff, tall)).toBe(false);
    const again = staffOf();
    quietly(again.tall);
    let t = 0;
    run(again.staff, 120_000, () => nowOf({ x: again.tall.pos.x + (Math.floor((t += MS) / 2000) % 2 ? 50 : 100), y: again.tall.pos.y }));
    expect(hellos(again.tall)).toHaveLength(1);
  });
  it('200 acercamientos con 20 semillas: la mitad, nunca tres iguales seguidos y el primero, sí', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const bag = new HelloBag(seeded(seed));
      const all = Array.from({ length: 200 }, () => bag.draw());
      expect(all[0]).toBe(true);
      expect(Math.abs(all.filter(Boolean).length - 100)).toBeLessThanOrEqual(1);
      expect(all.some((v, i) => v === all[i + 1] && v === all[i + 2])).toBe(false);
    }
  });
  it('salen las dos formas, sin repetir la misma dos veces seguidas aunque haya un «no» en medio', () => {
    const { staff, tall } = staffOf();
    quietly(tall);
    const said = Array.from({ length: 14 }, () => visit(staff, tall));
    expect(said).toContain(false);
    const kinds = hellos(tall);
    expect(kinds.length).toBeGreaterThanOrEqual(6);
    kinds.forEach((k, i) => expect(k).toBe(i % 2 ? 'gesto' : 'hola'));
  });
  it('si la ven los dos a la vez, saluda uno y, medio segundo después, el otro', () => {
    const { staff, tall, short } = staffOf();
    short.pos = { x: tall.pos.x + 60, y: tall.pos.y };
    const when: Record<string, number> = {};
    let t = 0;
    run(staff, 2500, () => nowOf({ x: tall.pos.x + 30, y: tall.pos.y }), () => { t += MS; for (const m of [tall, short]) if (hellos(m).length > 0) when[m.card.who] ??= t; });
    expect(when['cuidador-bajo']! - when['cuidador-alto']!).toBeGreaterThanOrEqual(480);
    expect(when['cuidador-bajo']! - when['cuidador-alto']!).toBeLessThan(800);
  });
  it('fuera de la pantalla no saluda, y al volver de otra pantalla espera 3 s', () => {
    const { staff, tall } = staffOf();
    run(staff, 3000, () => ({ ...beside(tall), seen: () => false }));
    expect(hellos(tall)).toHaveLength(0);
    staff.settle();
    run(staff, CALM_MS - 100, () => beside(tall));
    expect(hellos(tall)).toHaveLength(0);
    run(staff, 300, () => beside(tall));
    expect(hellos(tall)).toHaveLength(1);
  });
});

describe('entre ellos', () => {
  const meet = () => {
    const s = staffOf();
    s.short.pos = { x: s.tall.pos.x + 20, y: s.tall.pos.y };
    quietly(s.tall);
    quietly(s.short);
    return s;
  };
  it('chocan la mano una vez, cada uno vuelto hacia el otro; otra, pasados 60 s', () => {
    const { staff, tall, short } = meet();
    staff.update(MS, nowOf());
    expect([tall.doing, short.doing]).toEqual(['choca', 'choca']);
    expect([tall.facing, short.facing]).toEqual(['right', 'left']);
    staff.update(MS, nowOf());
    expect([tall.frame.flip, short.frame.flip]).toEqual([true, false]);
    const again = (ms: number): void => run(staff, ms, () => { short.pos = { x: tall.pos.x + 20, y: tall.pos.y }; return nowOf(); });
    again(50_000);
    expect(tall.log.filter((l) => l === 'choca')).toHaveLength(1);
    again(15_000);
    expect(tall.log.filter((l) => l === 'choca')).toHaveLength(2);
  });
  it('ella llega en pleno choque: lo acaban y luego la saluda; si ya se ha ido, el «sí» queda para la próxima', () => {
    const a = meet();
    a.staff.update(MS, nowOf());
    run(a.staff, 1000, () => beside(a.tall));
    expect(a.tall.doing).toBe('choca');
    run(a.staff, 900, () => beside(a.tall));
    expect(hellos(a.tall)).toHaveLength(1);
    const b = meet();
    b.staff.update(MS, nowOf());
    run(b.staff, 400, () => beside(b.tall));
    run(b.staff, 5000, () => nowOf());
    expect(hellos(b.tall)).toHaveLength(0);
    expect(b.tall.owed).toBe(true);
    expect(visit(b.staff, b.tall)).toBe(true);
    // Y la bolsa sigue donde estaba: tras el «sí» debido, le toca el «no».
    expect(visit(b.staff, b.tall)).toBe(false);
  });
  it('si falta la hoja de uno, no hay choque y el otro sigue igual', () => {
    const { staff, tall, short } = meet();
    short.ready = false;
    run(staff, 3000, () => nowOf());
    expect(tall.log).toEqual([]);
    expect(visit(staff, tall)).toBe(true);
    expect(hellos(short)).toHaveLength(0);
  });
});

describe('las gracias', () => {
  it('una cada 25 a 50 s, sin repetir hasta que salen las cuatro, y nunca los dos a la vez', () => {
    const { staff, tall, short } = staffOf(9);
    run(staff, 900_000, () => nowOf(), () => { if (tall.doing === 'gracia') expect(short.doing).not.toBe('gracia'); });
    for (const m of [tall, short]) {
      const done = m.log.filter((l) => l in STAFF_ANTICS);
      expect(done.length).toBeGreaterThan(12);
      expect(done.length).toBeLessThanOrEqual(36);
      for (let i = 0; i + 4 <= done.length; i += 4) expect(new Set(done.slice(i, i + 4))).toEqual(new Set(m.card.antics));
      expect(done.some((l, i) => l === done[i + 1])).toBe(false);
    }
  });
  it('se corta para saludarla; si no toca saludar, sigue', () => {
    const { staff, tall } = staffOf();
    tall.antic();
    staff.update(MS, beside(tall));
    expect(tall.doing).toBe('saluda');
    run(staff, 60_000, () => nowOf());
    tall.antic();
    staff.update(MS, beside(tall));
    expect(tall.doing).toBe('gracia');
  });
  it('sin su hoja, o lejos de la pantalla, no hay gracias; lo demás, sí', () => {
    const { staff, tall, short } = staffOf();
    tall.playful = false;
    run(staff, 120_000, () => nowOf(FAR, { seen: (p) => Math.hypot(p.x - short.pos.x, p.y - short.pos.y) > 1 }));
    for (const m of [tall, short]) expect(m.log.filter((l) => l in STAFF_ANTICS)).toEqual([]);
    expect(visit(staff, tall)).toBe(true);
  });
  it('duran de 2 a 4 s', () => {
    for (const steps of Object.values(STAFF_ANTICS)) {
      const ms = steps.reduce((s, [, m]) => s + m, 0);
      expect(ms).toBeGreaterThanOrEqual(2000);
      expect(ms).toBeLessThanOrEqual(4000);
    }
  });
});

describe('su trabajo', () => {
  it.each(['zoo', 'zoo-grande'])('en %s: cada uno en su zona, se visitan en 150 s como mucho (más lo que tarden en llegar) y nunca parados en puertas, carteles ni granjas', (name) => {
    const m = maps[name]!;
    const staff = new Staff(m, seeded(4));
    const outside: Record<string, number> = {};
    let frames = 0, bad = 0;
    for (let t = 0; t < 600_000; t += 60) {
      staff.update(60, nowOf());
      frames++;
      for (const s of staff.members) {
        const zone = staff.zoneOf(worldToTile(s.pos, 16));
        if (zone !== s.card.zone) outside[s.card.who] = (outside[s.card.who] ?? 0) + 1;
        if (s.doing !== 'anda' && [...m.doors, ...m.signs].some((d) => Math.hypot(d.x - s.pos.x, d.y - s.pos.y) < KEEP_OFF - 9)) bad++;
        if (m.pens.some((p) => rectContains(p.rect, s.pos))) bad++;
      }
    }
    expect(bad).toBe(0);
    expect(Object.values(outside).reduce((a, b) => a + b, 0)).toBeGreaterThan(0);
    for (const n of Object.values(outside)) expect(n / frames).toBeLessThan(0.45);
  });
  it('todo dibujo que piden está en su hoja', () => {
    const { staff, tall, short } = staffOf(12);
    const asked = new Set<string>();
    let t = 0;
    run(staff, 300_000, () => ((t += MS) % 60_000 < 3000 ? beside(tall) : nowOf()), () => [tall, short].forEach((m) => asked.add(m.frame.name)));
    const antics = STAFF.flatMap((c) => c.antics.flatMap((a) => Array.from({ length: 6 }, (_, i) => `${a}${i}`)));
    for (const n of asked) expect([...STAFF_FRAMES, ...antics]).toContain(n);
    expect(new Set(STAFF_FRAMES).size).toBe(64);
  });
});

describe('el tutorial', () => {
  it('se van sin distraer, se quitan al salir de la pantalla y vuelven al acabar, donde no se ve', () => {
    const { staff, tall } = staffOf();
    const at = { ...tall.pos };
    const seen = (p: Vec): boolean => Math.hypot(p.x - at.x, p.y - at.y) < 200;
    const teach = nowOf({ x: at.x + 20, y: at.y }, { tutorial: true, seen });
    staff.update(MS, teach);
    expect(tall.away).toBe(false);
    run(staff, 60_000, () => teach, () => { if (!tall.away) expect(tall.doing === 'anda' || tall.doing === 'trabaja').toBe(true); });
    expect(tall.away).toBe(true);
    expect(tall.log).toEqual([]);
    run(staff, 200, () => nowOf(FAR, { seen }), () => { if (!tall.away) expect(seen(tall.pos)).toBe(false); });
    expect(tall.away).toBe(false);
  });
});
