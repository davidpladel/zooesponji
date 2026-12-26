import type * as Phaser from 'phaser';
import type { Vec } from '../core/movement';
import { Staff, STAFF_FRAMES, type StaffMember } from '../core/staff';
import type { TiledMap } from '../core/tiledmap';
import { fromView, inView, parkFor } from './Crowd3d';
import { Figure, hasSheet, Wardrobe } from './Visitor3d';

interface Actor {
  member: StaffMember;
  figure: Figure;
  clothes: Wardrobe;
  antics: Wardrobe | null;
}

/** Los dos niños cuidadores, vestidos. Lo que hacen está en `core/staff.ts`. Al que le falte su hoja no sale; sin la de gracias, no las hace. */
export class StaffCrew {
  private readonly staff: Staff;
  private readonly actors: Actor[];

  constructor(private readonly scene: Phaser.Scene, map: TiledMap) {
    this.staff = new Staff(parkFor(scene, map));
    this.actors = this.staff.members.flatMap((member): Actor[] => {
      const { who, antics } = member.card;
      member.ready = false;
      member.playful = false;
      if (!hasSheet(`${who}-parque`, STAFF_FRAMES)) return [];
      const figure = new Figure(scene, member.pos.x, member.pos.y, [`${who}-parque`, `${who}-gracias`], () => member.frame);
      const playful = hasSheet(`${who}-gracias`, antics.flatMap((a) => Array.from({ length: 6 }, (_, i) => `${a}${i}`)));
      const clothes = new Wardrobe(scene, figure.base, [`${who}-parque`]);
      const extra = new Wardrobe(scene, figure.base, [`${who}-gracias`]);
      return [{ member, figure, clothes, antics: playful ? extra : null }];
    });
  }

  /** `answer`: le han saludado y está quieta y a pie: que lo devuelva. */
  update(delta: number, keeper: { at: Vec; free: boolean }, tutorial: boolean, answer: () => void): void {
    this.staff.update(delta, { keeper, seen: inView(this.scene), tutorial });
    if (this.staff.takeAnswer()) answer();
    for (const { member: m, figure, clothes, antics } of this.actors) {
      const distance = m.away ? Infinity : fromView(this.scene, m.pos);
      clothes.near(distance);
      antics?.near(distance);
      m.ready = clothes.ready;
      m.playful = antics?.ready === true;
      figure.put(m.pos.x, m.pos.y, m.ready && !m.away);
    }
  }

  /** Se vuelve al parque desde otra pantalla. */
  settle(): void {
    this.staff.settle();
  }

  /** Para pruebas. */
  report(): { who: string; x: number; y: number; doing: string; shown: boolean; frame: string; log: string[] }[] {
    return this.actors.map(({ member: m, figure }) => ({ who: m.card.who, x: m.pos.x, y: m.pos.y, doing: m.doing, shown: figure.base.visible, frame: m.frame.name, log: [...m.log] }));
  }
}
