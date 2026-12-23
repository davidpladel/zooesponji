// Reglas del mando y del lanzador que no necesitan navegador (se prueban en tests/unit/iaJugador.test.ts).

/** Acciones como mucho por partida. */
export const MAX_ACTIONS = 80;

/** Solo una partida abierta a la vez: varias saturan el PC y el juego va lento. Volver a abrir la misma sí se puede. */
export function motivoParaNoAbrir(abiertas: Iterable<string>, id: string): string | null {
  const otra = [...abiertas].find((abierta) => abierta !== id);
  return otra ? `ya hay una partida abierta (${otra}): los jugadores van de uno en uno` : null;
}

/** Escenario con el que empieza cada objetivo (sin él, partida nueva). */
export const ESCENARIO_DE: Record<string, string> = { cuidar: 'cuidados', acuario: 'todo', caballo: 'todo', mapa: 'todo' };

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
const herramienta = (name: string, description: string, campos: string[]): Json => ({
  name,
  description: `${description} Devuelve la pantalla después.`,
  inputSchema: {
    type: 'object',
    properties: Object.fromEntries(campos.map((c) => [c, numero])),
    required: campos,
    additionalProperties: false,
  },
});

export const HERRAMIENTAS = [
  herramienta('tocar', 'Toca la pantalla en (x, y).', ['x', 'y']),
  herramienta('arrastrar', 'Arrastra el dedo de (x0, y0) a (x1, y1).', ['x0', 'y0', 'x1', 'y1']),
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
