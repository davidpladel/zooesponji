// Reglas del mando y del lanzador que no necesitan navegador (se prueban en tests/unit/iaJugador.test.ts).

/** Acciones por partida, si no se pide otra cosa, y lo máximo que se puede pedir. */
export const MAX_ACTIONS = 80;
export const TOPE_ACCIONES = 150;
/** Veces como mucho que se repite un arrastre en una sola acción (dar de comer muchas veces seguidas). */
export const MAX_VECES = 10;

/** Un entero entre 1 y `max`; sin valor, `porDefecto`; si no vale, null. */
export function enteroHasta(valor: unknown, max: number, porDefecto: number): number | null {
  if (valor === undefined) return porDefecto;
  return typeof valor === 'number' && Number.isInteger(valor) && valor >= 1 && valor <= max ? valor : null;
}

/** Para quien no sabe leer: cada letra es un cuadradito. Los números, los signos y los emojis se quedan. */
export const taparLetras = (texto: string): string => texto.replace(/\p{L}\p{M}*/gu, '▪');

/** Solo una partida abierta a la vez: varias saturan el PC y el juego va lento. Volver a abrir la misma sí se puede. */
export function motivoParaNoAbrir(abiertas: Iterable<string>, id: string): string | null {
  const otra = [...abiertas].find((abierta) => abierta !== id);
  return otra ? `ya hay una partida abierta (${otra}): los jugadores van de uno en uno` : null;
}

/** Escenario con el que empieza cada objetivo (sin él, partida nueva). */
export const ESCENARIO_DE: Record<string, string> = { cuidar: 'cuidados', acuario: 'todo', caballo: 'todo', mapa: 'todo', parque: 'todo' };

/** Saca de `perfiles.md` la descripción de un perfil o de un objetivo. */
export function leerPerfil(md: string, perfil: string): string | null {
  const trozo = md.split(/^(?=#{2,3} )/m).find((t) => t.startsWith(`### \`${perfil}\``));
  return trozo?.replace(/^### /, '').trim() ?? null;
}
export function leerObjetivo(md: string, objetivo: string): string | null {
  const trozo = md.split(/^(?=\d+\. |## )/m).find((t) => new RegExp(`^\\d+\\. \`${objetivo}\``).test(t));
  return trozo?.replace(/^\d+\. `[^`]+` — /, '').replace(/\s+/g, ' ').trim() ?? null;
}

type Json = Record<string, unknown>;
const numero = { type: 'number' };
const herramienta = (name: string, description: string, campos: string[], opcionales: string[] = []): Json => ({
  name,
  description: `${description} Devuelve la pantalla después.`,
  inputSchema: {
    type: 'object',
    properties: Object.fromEntries([...campos, ...opcionales].map((c) => [c, numero])),
    required: campos,
    additionalProperties: false,
  },
});

export const HERRAMIENTAS = [
  herramienta('tocar', 'Toca la pantalla en (x, y).', ['x', 'y']),
  herramienta('arrastrar', `Arrastra el dedo de (x0, y0) a (x1, y1). Con \`veces\` (${MAX_VECES} como mucho) repite el mismo gesto.`, ['x0', 'y0', 'x1', 'y1'], ['veces']),
  herramienta('esperar', 'Espera mirando, `ms` milisegundos (5000 como mucho).', ['ms']),
];

/**
 * Lo mínimo del protocolo MCP para que el jugador reciba cada captura directamente. `actuar` hace la acción en la
 * partida abierta. Devuelve null cuando el mensaje no lleva respuesta (avisos).
 */
export async function responderMcp(
  msg: Json,
  actuar: (accion: string, datos: Json) => Promise<{ png?: string; texto: string; error?: boolean }>,
): Promise<Json | null> {
  if (msg.id === undefined) return null;
  const ok = (result: Json): Json => ({ jsonrpc: '2.0', id: msg.id, result });
  const params = (msg.params ?? {}) as Json;
  switch (msg.method) {
    case 'initialize':
      return ok({
        protocolVersion: params.protocolVersion ?? '2025-06-18',
        capabilities: { tools: {} },
        serverInfo: { name: 'mando', version: '1.0.0' },
      });
    case 'ping':
      return ok({});
    case 'tools/list':
      return ok({ tools: HERRAMIENTAS });
    case 'tools/call': {
      const accion = String(params.name);
      if (!HERRAMIENTAS.some((h) => h.name === accion)) {
        return { jsonrpc: '2.0', id: msg.id, error: { code: -32602, message: 'herramienta desconocida' } };
      }
      const { png, texto, error } = await actuar(accion, (params.arguments ?? {}) as Json);
      const content: Json[] = png ? [{ type: 'image', data: png, mimeType: 'image/png' }] : [];
      return ok({ content: [...content, { type: 'text', text: texto }], isError: error ?? false });
    }
    default:
      return { jsonrpc: '2.0', id: msg.id, error: { code: -32601, message: 'método desconocido' } };
  }
}
