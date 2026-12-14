// POST /api/login entra al panel; DELETE /api/login cierra la sesión; GET /api/login dice si hay sesión.
import { claveCorrecta, cookieSesion, cookieCerrar, sesionValida, json, error, leerCuerpo } from "./_lib.js";

export async function GET(request) {
  return json({ sesion: sesionValida(request) });
}

export async function POST(request) {
  let cuerpo;
  try {
    cuerpo = await leerCuerpo(request, 2000);
  } catch (e) {
    return error(e.message);
  }
  if (!claveCorrecta(cuerpo.clave)) {
    await new Promise((r) => setTimeout(r, 800)); // frena intentos repetidos
    return error("Contraseña incorrecta.", 401);
  }
  return json({ ok: true }, 200, { "set-cookie": cookieSesion() });
}

export async function DELETE() {
  return json({ ok: true }, 200, { "set-cookie": cookieCerrar() });
}
