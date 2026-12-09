"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, CircleCheck, Copy, FileUp, KeyRound, Link2, Loader2, TriangleAlert, Wand2 } from "lucide-react";
import { aplicarCaptura, asignarComponente, cambiarEstadoOperativo, generarTokenCaptura, importarCaptura, type EstadoFormulario } from "@/app/acciones/inventario";
import type { EstadoAccion } from "@/app/acciones/laboratorio";
import { reportarFallaFicha } from "@/app/acciones/incidencias";

function Resultado({ estado }: { estado: EstadoFormulario }) {
  if (!estado.error && !estado.mensaje) return null;
  return (
    <p role={estado.error ? "alert" : "status"} className={`mt-3 rounded-lg px-3 py-2 text-sm ${estado.error ? "bg-ocupada-fondo text-ocupada-tinta" : "bg-disponible-fondo text-disponible-tinta"}`}>
      {estado.error ?? estado.mensaje}
    </p>
  );
}

export function PanelCaptura({ estacionId, servidor, ultimaCaptura }: { estacionId: string; servidor: string; ultimaCaptura: string | null }) {
  const [token, generar, generando] = useActionState<EstadoFormulario, FormData>(generarTokenCaptura, {});
  const [imp, importar, importando] = useActionState<EstadoFormulario, FormData>(importarCaptura, {});
  const [copiado, setCopiado] = useState(false);
  const router = useRouter();
  // Captura vigente cuando se abrió la ficha: si cambia mientras hay una autorización activa,
  // es la que acaba de enviar el script.
  const [inicial] = useState(ultimaCaptura);
  const recibida = Boolean(token.token) && ultimaCaptura !== inicial;
  useEffect(() => {
    if (!token.token || recibida) return;
    const fin = token.expira ? new Date(token.expira).getTime() : Date.now();
    const t = setInterval(() => (Date.now() > fin ? clearInterval(t) : router.refresh()), 4000);
    return () => clearInterval(t);
  }, [token.token, token.expira, recibida, router]);
  const comando = token.token
    ? // Descarga el script desde LabControl y lo ejecuta: funciona desde cualquier carpeta y sin copiar archivos.
      // Valores entre comillas simples: un token puede empezar con «-» y confundirse con un parámetro.
      `powershell -NoProfile -ExecutionPolicy Bypass -Command "& ([scriptblock]::Create((Invoke-RestMethod '${servidor}/api/capturas/script'))) -Servidor '${servidor}' -Token '${token.token}'"`
    : "";

  return (
    <div className="grid gap-4">
      <form action={generar}>
        <input type="hidden" name="estacionId" value={estacionId} />
        <p className="text-sm text-tenue">Genere una autorización temporal (30 minutos, un solo uso) y ejecute el script <b className="font-medium text-tinta">en la computadora que desea inventariar</b>.</p>
        <button className="boton-primario mt-3" disabled={generando}>
          {generando ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <KeyRound className="size-4" aria-hidden />} Iniciar captura
        </button>
      </form>
      {recibida && (
        <p role="status" className="flex items-start gap-2 rounded-xl bg-disponible-fondo p-3 text-sm text-disponible-tinta">
          <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>Captura recibida: los datos aparecen en «Especificaciones técnicas». Si hay datos nuevos para la ficha, pulse <b className="font-semibold">Asignar al equipo</b>.</span>
        </p>
      )}
      {token.token && !recibida && (
        <div className="rounded-xl border border-borde bg-niebla p-3">
          <p className="mb-2 text-xs text-tenue">Copie el comando y péguelo en PowerShell en la computadora que desea inventariar, desde cualquier carpeta: descarga el script desde LabControl. Vence a las {new Date(token.expira!).toLocaleTimeString("es-HN", { timeZone: "America/Tegucigalpa", hour: "2-digit", minute: "2-digit" })}.</p>
          <code className="block break-all rounded-lg bg-white p-2.5 font-mono text-[11.5px] leading-relaxed text-tinta">{comando}</code>
          <button
            type="button"
            className="boton-secundario mt-2 px-3 py-1.5 text-xs"
            onClick={async () => {
              await navigator.clipboard.writeText(comando);
              setCopiado(true);
              setTimeout(() => setCopiado(false), 2000);
            }}
          >
            {copiado ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />} {copiado ? "Copiado" : "Copiar comando"}
          </button>
          <p className="mt-2 flex items-center gap-1.5 text-[11px] text-sutil"><Loader2 className="size-3 animate-spin" aria-hidden /> Esperando la captura: esta ficha se actualizará sola al recibirla. La autorización no se volverá a mostrar.</p>
        </div>
      )}
      <form action={importar} className="border-t border-borde pt-4">
        <input type="hidden" name="estacionId" value={estacionId} />
        <label htmlFor="archivo" className="etiqueta">O importe un JSON generado sin conexión</label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input id="archivo" name="archivo" type="file" accept="application/json,.json" className="campo py-2 text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-niebla file:px-3 file:py-1.5 file:text-xs file:font-medium" />
          <button className="boton-secundario shrink-0" disabled={importando}>
            {importando ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <FileUp className="size-4" aria-hidden />} Importar
          </button>
        </div>
        <Resultado estado={imp} />
      </form>
    </div>
  );
}

export function FormAsignar({ estacionId, componentes }: { estacionId: string; componentes: { id: string; etiqueta: string }[] }) {
  const [estado, accion, pendiente] = useActionState<EstadoFormulario, FormData>(asignarComponente, {});
  return (
    <form action={accion} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <input type="hidden" name="estacionId" value={estacionId} />
      <div>
        <label htmlFor="componenteId" className="etiqueta">Componente</label>
        <select id="componenteId" name="componenteId" className="campo" defaultValue="">
          <option value="" disabled>Seleccione…</option>
          {componentes.map((c) => <option key={c.id} value={c.id}>{c.etiqueta}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="motivo" className="etiqueta">Motivo</label>
        <input id="motivo" name="motivo" className="campo" placeholder="Sustitución, reubicación…" />
      </div>
      <button className="boton-primario" disabled={pendiente}>
        {pendiente ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Link2 className="size-4" aria-hidden />} Asociar
      </button>
      <div className="sm:col-span-3"><Resultado estado={estado} /></div>
    </form>
  );
}

/** Reporte de falla desde la ficha técnica, con el componente afectado si se conoce. */
export function FormFalla({ estacionId, componentes }: { estacionId: string; componentes: { id: string; texto: string }[] }) {
  const [estado, accion, pendiente] = useActionState<EstadoAccion, FormData>(reportarFallaFicha, {});
  return (
    <form action={accion} className="grid gap-2.5">
      <input type="hidden" name="estacionId" value={estacionId} />
      <div>
        <label htmlFor="componenteId" className="etiqueta">Componente afectado</label>
        <select id="componenteId" name="componenteId" className="campo text-sm" defaultValue="">
          <option value="">No sé / la computadora en general</option>
          {componentes.map((c) => <option key={c.id} value={c.id}>{c.texto}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="descripcion-falla" className="etiqueta">Descripción</label>
        <textarea id="descripcion-falla" name="descripcion" required minLength={5} maxLength={1000} rows={2} className="campo resize-none text-sm" placeholder="Qué ocurre (p. ej. no enciende el monitor)" />
      </div>
      <button className="boton-secundario justify-self-start" disabled={pendiente}>{pendiente ? "Enviando…" : "Reportar falla"}</button>
      {(estado.error || estado.mensaje) && (
        <p role={estado.error ? "alert" : "status"} className={`rounded-lg px-3 py-2 text-xs ${estado.error ? "bg-ocupada-fondo text-ocupada-tinta" : "bg-disponible-fondo text-disponible-tinta"}`}>{estado.error ?? estado.mensaje}</p>
      )}
    </form>
  );
}

const OPCIONES_ESTADO = [
  { valor: "OPERATIVA", etiqueta: "Operativa (disponible para uso)" },
  { valor: "FALLA", etiqueta: "Con falla" },
  { valor: "MANTENIMIENTO", etiqueta: "En mantenimiento" },
  { valor: "BAJA", etiqueta: "Fuera de servicio" },
] as const;

/** Administrador: cambia el estado operativo (no modifica el inventario ni la ubicación). */
export function FormEstadoOperativo({ estacionId, estado }: { estacionId: string; estado: string }) {
  const [r, accion, guardando] = useActionState<EstadoFormulario, FormData>(cambiarEstadoOperativo, {});
  return (
    <form action={accion} className="grid gap-2" key={estado}>
      <input type="hidden" name="estacionId" value={estacionId} />
      <label htmlFor="estado-operativo" className="etiqueta">Estado operativo</label>
      <select id="estado-operativo" name="estado" defaultValue={estado} className="campo">
        {OPCIONES_ESTADO.map((o) => <option key={o.valor} value={o.valor}>{o.etiqueta}</option>)}
      </select>
      <label htmlFor="estado-motivo" className="etiqueta">Motivo</label>
      <input id="estado-motivo" name="motivo" required minLength={3} maxLength={300} className="campo" placeholder="Ej.: fuente de poder dañada" />
      {(r.error || r.mensaje) && <p role={r.error ? "alert" : "status"} className={`rounded-lg px-3 py-2 text-xs ${r.error ? "bg-ocupada-fondo text-ocupada-tinta" : "bg-disponible-fondo text-disponible-tinta"}`}>{r.error ?? r.mensaje}</p>}
      <button className="boton-secundario" disabled={guardando}>{guardando ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null} Guardar estado</button>
      <p className="text-[11px] text-sutil">Independiente del inventario: un equipo con códigos pendientes puede estar operativo.</p>
    </form>
  );
}

export type CambioVisible = { etiqueta: string; actual: string; nuevo: string };

/** Asigna a la ficha del equipo los datos de identificación detectados por la última captura. */
export function AplicarCaptura({ estacionId, capturaId, cambios, conflictoSerie }: { estacionId: string; capturaId: string; cambios: CambioVisible[]; conflictoSerie: boolean }) {
  const [estado, accion, aplicando] = useActionState<EstadoFormulario, FormData>(aplicarCaptura, {});
  if (conflictoSerie) {
    return (
      <p role="alert" className="flex items-start gap-2 rounded-xl bg-falla-fondo p-3 text-sm text-falla-tinta">
        <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>El número de serie detectado no coincide con el registrado para este equipo: la captura podría ser de otra computadora. No se asignará automáticamente; verifíquelo y, si corresponde, corríjalo desde «Editar».</span>
      </p>
    );
  }
  if (cambios.length === 0) {
    return estado.mensaje ? <Resultado estado={estado} /> : (
      <p className="flex items-center gap-2 text-xs text-sutil"><CircleCheck className="size-3.5 text-disponible-tinta" aria-hidden /> La ficha del equipo coincide con la última captura.</p>
    );
  }
  return (
    <form action={accion} className="rounded-xl border border-institucional/25 bg-institucional-50/60 p-3.5">
      <input type="hidden" name="estacionId" value={estacionId} />
      <input type="hidden" name="capturaId" value={capturaId} />
      <p className="mb-2 text-sm font-medium text-tinta">Datos detectados que aún no están en la ficha del equipo</p>
      <ul className="mb-3 grid gap-1 text-xs">
        {cambios.map((c) => (
          <li key={c.etiqueta} className="flex flex-wrap items-center gap-1.5">
            <span className="w-32 shrink-0 text-tenue">{c.etiqueta}</span>
            <span className="text-sutil line-through decoration-sutil/50">{c.actual}</span>
            <ArrowRight className="size-3 text-sutil" aria-hidden />
            <span className="font-medium text-tinta">{c.nuevo}</span>
          </li>
        ))}
      </ul>
      <button className="boton-primario" disabled={aplicando}>
        {aplicando ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Wand2 className="size-4" aria-hidden />} Asignar al equipo
      </button>
      <Resultado estado={estado} />
    </form>
  );
}
