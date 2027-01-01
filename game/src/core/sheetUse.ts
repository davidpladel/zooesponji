import { SheetLoader } from './sheetLoader';

/** Ms que aguanta una hoja que ya no usa nadie: si se vuelve enseguida, no hay que cargarla otra vez. */
export const GRACE_MS = 1500;

/** Quién usa cada hoja: se carga al pedirla el primero y se suelta un rato después de dejarla el último. */
export class SheetUse {
  private readonly loader: SheetLoader;
  private readonly users = new Map<string, Set<object>>();
  private readonly leaving = new Map<string, ReturnType<typeof setTimeout>>();

  /** `load`: carga una hoja (o ve que ya está). `free`: la suelta; se llama solo cuando nadie la usa. */
  constructor(
    load: (name: string) => Promise<boolean>,
    private readonly free: (name: string) => void,
  ) {
    this.loader = new SheetLoader(load);
  }

  /** `user` empieza a usarlas. ¿Están todas listas? Suyas hasta `drop`, también mientras se cargan. */
  async hold(user: object, names: readonly string[]): Promise<boolean> {
    for (const name of names) {
      const users = this.users.get(name) ?? new Set();
      this.users.set(name, users.add(user));
      clearTimeout(this.leaving.get(name));
      this.leaving.delete(name);
    }
    const ok = await this.loader.ensure(names);
    // Ha podido dejarlas mientras llegaban.
    for (const name of names) this.leave(name);
    return ok;
  }

  /** `user` deja de usar esas hojas; sin decir cuáles, todas las suyas. */
  drop(user: object, names: readonly string[] = [...this.users.keys()]): void {
    for (const name of names) if (this.users.get(name)?.delete(user)) this.leave(name);
  }

  private leave(name: string): void {
    if ((this.users.get(name)?.size ?? 0) > 0 || this.leaving.has(name)) return;
    this.leaving.set(
      name,
      setTimeout(() => {
        this.leaving.delete(name);
        this.users.delete(name);
        this.free(name);
      }, GRACE_MS),
    );
  }
}
