import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PenLife } from '../../src/core/animal3d';
import { branchesIn, branchSpot } from '../../src/core/branches';
import { freeSpot, penSpace } from '../../src/core/flock';
import { rectContains } from '../../src/core/interaction';
import { readEnclosures, readProps, readWater, type TiledMap } from '../../src/core/tiledmap';
import { BRANCHES } from '../../src/data/branches';
import { SPECIES_3D } from '../../src/data/looks3d';

const load = (name: string): TiledMap => JSON.parse(readFileSync(`public/assets/maps/${name}.tmj`, 'utf8')) as TiledMap;
function savanna(name: string) {
  const map = load(name);
  const rect = readEnclosures(map).find((e) => e.penId === 'sabana')!;
  const props = readProps(map);
  return { rect, waters: readWater(map), space: penSpace(rect, props, 16, readWater(map)), branches: branchesIn(rect, props, BRANCHES.sabana!) };
}
const big = savanna('zoo-grande');
const REACH = SPECIES_3D.jirafa!.browses!.reach;
const spot = (from: { x: number; y: number }, eating: { x: number; y: number }[] = [], near: { x: number; y: number }[] = [], branches = big.branches) => branchSpot(big.space, branches, from, eating, near, REACH);

describe('dónde comen', () => {
  it('en el zoo grande hay tres árboles altos con dos ramas; en el de hoy, ninguno', () => {
    expect(big.branches).toHaveLength(6);
    expect(savanna('zoo').branches).toEqual([]);
  });

  it('a los tres árboles se llega: en suelo libre, fuera del agua, por fuera de la rama y mirando al tronco', () => {
    for (const tree of new Set(big.branches.map((b) => b.tree.x))) {
      const mine = big.branches.filter((b) => b.tree.x === tree);
      const at = [-60, 60].flatMap((x) => [20, 60].map((y) => ({ x: tree + x, y: mine[0]!.tree.y + y }))).filter((p) => freeSpot(p, big.space, 8)).flatMap((p) => spot(p, [], [], mine) ?? []);
      expect(at.length, `árbol en ${tree}`).toBeGreaterThan(0);
      for (const s of at) {
        expect(freeSpot(s.at, big.space, 8)).toBe(true);
        expect(big.waters.some((w) => rectContains(w, s.at))).toBe(false);
        expect(s.side).toBe(s.at.x < tree ? 'right' : 'left');
        // El morro, en la rama.
        expect(mine.some((b) => Math.abs(s.at.x + (s.side === 'right' ? REACH : -REACH) - b.x) < 1)).toBe(true);
      }
    }
  });

  it('dos jirafas no van al mismo árbol, ni una a un sitio donde ya hay alguien', () => {
    const from = { x: big.branches[0]!.tree.x, y: big.branches[0]!.tree.y + 40 };
    const first = spot(from)!;
    const treeOf = (s: { at: { x: number } }) => big.branches.reduce((a, b) => (Math.abs(b.x - s.at.x) < Math.abs(a.x - s.at.x) ? b : a)).tree.x;
    const second = spot(from, [first.at]);
    if (second) expect(treeOf(second)).not.toBe(treeOf(first));
    expect(spot(from, [], [first.at])?.at).not.toEqual(first.at);
    expect(spot(from, big.branches.map((b) => b.tree))).toBeNull();
  });
});

describe('lo que se ve', () => {
  const eat = (life: PenLife, side: 'left' | 'right' | null, ms: number, walking = false, calm = false) => {
    const seen: { name: string; flip: boolean }[] = [];
    for (let t = 0; t < ms; t += 20) seen.push(life.update(20, walking, 'left', false, calm, side));
    return seen;
  };
  it('mira la rama, agarra, masca y acaba en unos segundos', () => {
    const life = new PenLife(SPECIES_3D.jirafa!, 'jirafa', () => 0.5);
    life.browsing = true;
    const seen = eat(life, 'right', 12_000);
    const high = seen.filter((f) => f.name.startsWith('alto'));
    expect(new Set(high.map((f) => f.name))).toEqual(new Set(['alto0', 'alto1', 'alto2', 'alto3']));
    expect(high.every((f) => f.flip)).toBe(true);
    expect(high.length * 20).toBeGreaterThan(5000);
    expect(high.length * 20).toBeLessThan(8000);
    expect([life.sated, seen.some((f) => f.name.startsWith('bebe'))]).toEqual([true, false]);
  });
  it('si la llaman, lo deja; y en el agua sigue bebiendo como siempre', () => {
    const life = new PenLife(SPECIES_3D.jirafa!, 'jirafa', () => 0.5);
    life.browsing = true;
    eat(life, 'left', 1500);
    expect(eat(life, 'left', 100, false, true).some((f) => f.name.startsWith('alto'))).toBe(false);
    expect(life.sated).toBe(true);
    life.browsing = false;
    eat(life, null, 100);
    expect(eat(life, 'left', 1500).some((f) => f.name.startsWith('bebe'))).toBe(true);
  });
  it('mientras su hoja no los traiga no se le piden: la hoja de hoy sigue valiendo', () => {
    const { browses, sheets } = SPECIES_3D.jirafa!;
    for (const f of browses!.frames) expect(sheets.paseo).not.toContain(f);
    expect(new Set(browses!.steps.map(([name]) => name))).toEqual(new Set(browses!.frames));
  });
});
