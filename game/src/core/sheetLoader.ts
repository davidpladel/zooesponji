/** Carga hojas de dibujos al hacer falta: dos peticiones de la misma comparten la carga, y una que falla se puede reintentar. */
export class SheetLoader {
  private readonly pending = new Map<string, Promise<boolean>>();
  /** `load`: carga una hoja (o ve que ya está) y dice si se puede usar. */
  constructor(private readonly load: (name: string) => Promise<boolean>) {}

  /** ¿Están todas listas para usarse? Nunca falla: si algo va mal, `false`. */
  async ensure(names: readonly string[]): Promise<boolean> {
    const all = await Promise.all(names.map((name) => this.one(name)));
    return all.every(Boolean);
  }

  private one(name: string): Promise<boolean> {
    const going = this.pending.get(name);
    if (going) return going;
    const started = this.load(name)
      .catch(() => false)
      .finally(() => this.pending.delete(name));
    this.pending.set(name, started);
    return started;
  }
}
