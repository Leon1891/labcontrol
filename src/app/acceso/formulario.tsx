"use client";

import { useActionState, useState } from "react";
import { ArrowLeft, Loader2, Mail, ShieldCheck } from "lucide-react";
import { esCorreoDocente, listarDominios, mensajeDominioDocente } from "@/lib/correo";
import { solicitarCodigo, verificarCodigo, type EstadoAcceso } from "./acciones";

const INICIAL: EstadoAcceso = { paso: "correo" };

export function FormularioAcceso({ dominios, modoPresentacion = false }: { dominios: string[]; modoPresentacion?: boolean }) {
  const [estadoSolicitud, solicitar, enviando] = useActionState(solicitarCodigo, INICIAL);
  const [estadoVerificacion, verificar, verificando] = useActionState(verificarCodigo, INICIAL);
  const [errorLocal, setErrorLocal] = useState<string | null>(null);
  const [volver, setVolver] = useState(0);

  const enCodigo = estadoSolicitud.paso === "codigo" && volver === 0;
  const correo = estadoVerificacion.correo ?? estadoSolicitud.correo ?? "";

  if (!enCodigo) {
    return (
      <form
        action={solicitar}
        onSubmit={(e) => {
          const valor = new FormData(e.currentTarget).get("correo");
                    // En modo presentación el servidor valida el correo exacto (no se expone en la página).
          if (typeof valor !== "string" || (!modoPresentacion && !esCorreoDocente(valor, dominios))) {
            e.preventDefault();
            setErrorLocal(mensajeDominioDocente(dominios));
          } else {
            setErrorLocal(null);
            setVolver(0);
          }
        }}
        noValidate
      >
        <h2 className="text-[17px] font-semibold text-institucional">Ingresa con tu correo institucional docente</h2>
        <p className="mb-5 mt-1 text-sm text-tenue">Te enviaremos un código de verificación de un solo uso.</p>
        <label htmlFor="correo" className="etiqueta">Correo institucional</label>
        <div className="relative">
          <Mail className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-sutil" aria-hidden />
          <input
            id="correo"
            name="correo"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            required
            defaultValue={estadoSolicitud.correo}
            placeholder={`nombre@${dominios[0]}`}
            className="campo pl-10"
            aria-invalid={Boolean(errorLocal ?? estadoSolicitud.error)}
            aria-describedby="ayuda-correo"
          />
        </div>
                <p id="ayuda-correo" className="mt-2 text-xs text-sutil">Solo cuentas docentes {listarDominios(dominios)}.</p>
        {(errorLocal ?? estadoSolicitud.error) && (
          <p role="alert" className="mt-3 rounded-lg bg-ocupada-fondo px-3 py-2 text-sm text-ocupada-tinta">{errorLocal ?? estadoSolicitud.error}</p>
        )}
        <button type="submit" className="boton-primario mt-5 w-full" disabled={enviando}>
          {enviando ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
          Enviar código
        </button>
      </form>
    );
  }

  return (
    <form action={verificar} noValidate>
      <button type="button" onClick={() => setVolver((v) => v + 1)} className="boton-fantasma -ml-2 mb-3 px-2 py-1 text-xs">
        <ArrowLeft className="size-3.5" aria-hidden /> Cambiar correo
      </button>
      <h2 className="text-[17px] font-semibold text-institucional">Verifica tu identidad</h2>
      <p className="mb-5 mt-1 text-sm text-tenue" role="status">{estadoSolicitud.mensaje}</p>
      <input type="hidden" name="correo" value={correo} />
      <label htmlFor="codigo" className="etiqueta">Código de 6 dígitos</label>
      <input
        id="codigo"
        name="codigo"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="\d{6}"
        maxLength={6}
        required
        autoFocus
        placeholder="••••••"
        className="campo text-center text-xl tracking-[0.5em]"
      />
      <p className="mt-2 text-xs text-sutil">Para {correo}. Vence en 5 minutos.</p>
      {estadoVerificacion.error && (
        <p role="alert" className="mt-3 rounded-lg bg-ocupada-fondo px-3 py-2 text-sm text-ocupada-tinta">{estadoVerificacion.error}</p>
      )}
      <button type="submit" className="boton-primario mt-5 w-full" disabled={verificando}>
        {verificando ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <ShieldCheck className="size-4" aria-hidden />}
        Verificar y entrar
      </button>
    </form>
  );
}
