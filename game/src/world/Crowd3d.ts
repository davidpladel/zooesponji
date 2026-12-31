import type * as Phaser from 'phaser';
import { park3d } from '../art/art';
import { TILE_SIZE } from '../config';
import { benchOf, seatDepth, type Bench } from '../core/benches';
import { Crowd, type Petting } from '../core/crowd3d';
import type { Member, Party } from '../core/group';
import { rectContains, rectsDistance, type Rect } from '../core/interaction';
import type { Vec } from '../core/movement';
import type { WalkGrid } from '../core/pathfinding';
import { readParkMap } from '../core/parkMap';
import type { TiledMap } from '../core/tiledmap';
import { HAND_FRAMES, visitorFrameFor, visitorFramesFor, VisitorLife } from '../core/visitor3d';
import type { PenId } from '../data/pens';
import { partiesFor, VISITORS_MAX } from '../data/visitors3d';
import { ratioOf } from './standing';
import { Figure, hasSheet, Wardrobe } from './Visitor3d';
import type { Seated } from './VisitorCrowd';

/** La cuidadora pasa a menos de esto: la saludan. */
const WAVE_NEAR = 40;
/** Como mucho, dos personas a la vez en pantalla con su gesto propio. */
const OWN_AT_ONCE = 2;

interface Actor {
  member: Member;
  party: Party;
  life: VisitorLife;
  figure: Figure;
}
interface Troupe {
  party: Party;
  actors: Actor[];
  clothes: Wardrobe;
  hands: Wardrobe | null;
}

/** El parque nuevo, para la gente: el mapa, y los bancos y adornos del parque dibujado. */
export const parkFor = (scene: Phaser.Scene, map: TiledMap): ReturnType<typeof readParkMap> => {
  const pieces = park3d()?.puestos ?? [];
  return readParkMap(map, ratioOf(scene), pieces.map(benchOf).filter((b): b is Bench => b !== null), pieces);
};

/** Lo que se ve, en px del mapa. */
export const inView = (scene: Phaser.Scene) => (at: Vec): boolean => rectContains(scene.cameras.main.worldView, at, TILE_SIZE);
export const fromView = (scene: Phaser.Scene, at: Vec): number => rectsDistance(scene.cameras.main.worldView, { x: at.x, y: at.y, width: 0, height: 0 });

/**
 * Los visitantes del parque nuevo. Quién va con quién y qué hace lo decide `core/crowd3d.ts`; aquí se visten. Un grupo sale cuando
 * están las hojas de todos: mientras tanto pasea sin verse. Sin dibujos (GitHub), no hay nadie.
 */
export class Crowd3d {
  private readonly crowd: Crowd;
  private readonly troupes: Troupe[];
  private readonly actors: Actor[];

  constructor(
    private readonly scene: Phaser.Scene,
    map: TiledMap,
    private readonly keeper: () => Vec,
    private readonly tutorial: () => boolean,
    private readonly beasts: () => Vec[],
  ) {
    const cards = partiesFor(VISITORS_MAX).filter((p) => p.rows.flat().every((c) => hasSheet(`${c.who}-parque`, visitorFramesFor(c.who))));
    this.crowd = new Crowd(parkFor(scene, map), cards);
    this.troupes = this.crowd.parties.map((party) => this.enter(party));
    this.actors = this.troupes.flatMap((t) => t.actors);
  }

  private enter(party: Party): Troupe {
    const actors = party.members.map((member): Actor => {
      const { who, height, chair } = member.card;
      const life = new VisitorLife(height, chair, Math.random, () => this.actors.filter((a) => a.life.showing && a.figure.base.visible && inView(this.scene)(a.member.pos)).length < OWN_AT_ONCE);
      const next = (delta: number) =>
        visitorFrameFor(who, life.update(delta, {
          walking: member.walking,
          facing: member.facing,
          px: member.px,
          pose: member.pose,
          cue: member.cue,
          aim: member.aim,
          hand: member.hand,
          keeperNear: Math.hypot(this.keeper().x - member.pos.x, this.keeper().y - member.pos.y) < WAVE_NEAR,
          calm: this.tutorial(),
        }));
      return { member, party, life, figure: new Figure(this.scene, member.pos.x, member.pos.y, [`${who}-parque`, `${who}-mano`], next) };
    });
    const row = party.card.couple === undefined ? [] : party.card.rows[party.card.couple]!;
    const holds = row.length === 2 && row.every((c) => hasSheet(`${c.who}-mano`, HAND_FRAMES));
    const owner = actors[0]!.figure.base;
    return {
      party,
      actors,
      clothes: new Wardrobe(this.scene, owner, party.members.map((m) => `${m.card.who}-parque`)),
      hands: holds ? new Wardrobe(this.scene, owner, row.map((c) => `${c.who}-mano`)) : null,
    };
  }

  setGrid(grid: WalkGrid): void {
    this.crowd.setGrid(grid);
  }

  setPetting(pettings: readonly Petting[]): void {
    this.crowd.setPetting(pettings);
  }

  update(delta: number): void {
    const seen = inView(this.scene);
    this.crowd.update(delta, { keeper: this.keeper(), seen, calm: this.tutorial(), beasts: this.beasts }, (party) => this.troupes.find((t) => t.party === party)?.hands?.ready === true);
    for (const { party, actors, clothes, hands } of this.troupes) {
      const distance = Math.min(...party.members.map((m) => fromView(this.scene, m.pos)));
      clothes.near(distance);
      hands?.update(clothes.ready && party.wantsHands);
      for (const { member: m, figure } of actors) {
        if (m.riding) continue;
        figure.put(m.pos.x, m.pos.y, clothes.ready, m.bench ? seatDepth(m.bench, m.pos) : 0);
      }
    }
  }

  /** Dónde está cada uno, según ande o esté parado: los animales reaccionan. */
  people(): { walking: Vec[]; standing: Vec[] } {
    const walking: Vec[] = [];
    const standing: Vec[] = [];
    for (const { member: m } of this.actors) if (!m.riding) (m.walking ? walking : standing).push({ ...m.pos });
    return { walking, standing };
  }

  /** Quien está parado junto a un caballo se sube, si monta y ya se le ve. */
  seat(at: Vec, radius: number): Seated | null {
    const found = this.crowd.rider(at, radius);
    const actor = found && this.actors.find((a) => a.member === found.member);
    if (!found || !actor?.figure.base.visible) return null;
    const { party, member } = found;
    party.mount(member);
    return { walker: actor.figure.walker, look: 0, who: member.card.who, release: (pos) => party.dismount(member, pos) };
  }

  insideCount(area: Rect): number {
    return this.actors.filter((a) => rectContains(area, a.member.pos)).length;
  }

  /** Para pruebas: el primero, que va suelto (o `who` y los suyos), aparece en `from` y entra a acariciar. */
  sendInside(from: Vec, penId: PenId, who?: string): boolean {
    const party = who === undefined ? this.crowd.parties[0] : this.crowd.parties.find((p) => p.members.some((m) => m.card.who === who));
    const pet = this.crowd.pettingOf(penId);
    if (!party || !pet || party.members.some((m) => m.riding)) return false;
    party.place(from);
    return this.crowd.order(party, { pet });
  }

  /** Para pruebas: ese visitante (y los suyos) va a sentarse a un banco libre cerca de `from`. */
  sendToBench(who: string): boolean {
    const party = this.crowd.parties.find((p) => p.members.some((m) => m.card.who === who));
    const bench = this.crowd.usableBenches[0];
    if (!party || !bench) return false;
    party.place(bench.at);
    return this.crowd.order(party, { bench: bench.bench });
  }

  /** Para pruebas: cada visitante, con quién va, dónde está y qué dibujo lleva. */
  report(): { who: string; party: number; x: number; y: number; facing: string; walking: boolean; pose: string; shown: boolean; frame: string | null }[] {
    return this.actors.map(({ member: m, party, figure }) => ({
      who: m.card.who, party: this.crowd.parties.indexOf(party), x: m.pos.x, y: m.pos.y, facing: m.facing, walking: m.walking, pose: m.riding ? 'monta' : m.pose,
      shown: figure.base.visible, frame: (figure.base.getData('dibujo3d') as string | undefined) ?? null,
    }));
  }
}
