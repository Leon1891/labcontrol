"use client";

import { useActionState, useState } from "react";
import { ArrowLeft, Loader2, Mail, ShieldCheck } from "lucide-react";
import { esCorreoEstudiante, listarDominios, mensajeDominioEstudiante } from "@/lib/correo";
import { solicitarCodigoEstudiante, verificarCodigoEstudiante, type EstadoRegistro } from "./acciones";

const INICIAL: EstadoRegistro = { paso: "correo" };

/** ACC-03: correo estudiantil → código de 6 dígitos (mismo mecanismo que el acceso docente). */
export function FormularioRegistro({ q, dominios }: { q: string; dominios: string[] }) {
  const [solicitud, solicitar, enviando] = useActionState(solicitarCodigoEstudiante, INICIAL);
  const [verificacion, verificar, verificando] = useActionState(verificarCodigoEstudiante, INICIAL);
  const [errorLocal, setErrorLocal] = useState<string | null>(null);
  const [volver, setVolver] = useState(0);

  const enCodigo = solicitud.paso === "codigo" && volver === 0;
  const correo = verificacion.correo ?? solicitud.correo ?? "";

  if (!enCodigo) {
    return (
      <form
        action={solicitar}
        onSubmit={(e) => {
          const valor = new FormData(e.currentTarget).get("correo");
          if (typeof valor !== "string" || !esCorreoEstudiante(valor, dominios)) {
            e.preventDefault();
            setErrorLocal(mensajeDominioEstudiante(dominios));
          } else {
            setErrorLocal(null);
            setVolver(0);
          }
        }}
        noValidate
      >
        <input type="hidden" name="q" value={q} />
        <h2 className="text-[17px] font-semibold text-institucional">Ingresa con tu correo estudiantil</h2>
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
            defaultValue={solicitud.correo}
            placeholder={`nombre@${dominios[0]}`}
            className="campo pl-10"
            aria-invalid={Boolean(errorLocal ?? solicitud.error)}
            aria-describedby="ayuda-correo"
          />
        </div>
        <p id="ayuda-correo" className="mt-2 text-xs text-sutil">Solo cuentas estudiantiles {listarDominios(dominios)}.</p>
        {(errorLocal ?? solicitud.error) && (
          <p role="alert" className="mt-3 rounded-lg bg-ocupada-fondo px-3 py-2 text-sm text-ocupada-tinta">{errorLocal ?? solicitud.error}</p>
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
      <h2 className="text-[17px] font-semibold text-institucional">Verifica tu correo</h2>
      <p className="mb-5 mt-1 text-sm text-tenue" role="status">{solicitud.mensaje}</p>
      <input type="hidden" name="q" value={q} />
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
      {verificacion.error && (
        <p role="alert" className="mt-3 rounded-lg bg-ocupada-fondo px-3 py-2 text-sm text-ocupada-tinta">{verificacion.error}</p>
      )}
      <button type="submit" className="boton-primario mt-5 w-full" disabled={verificando}>
        {verificando ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <ShieldCheck className="size-4" aria-hidden />}
        Verificar y continuar
      </button>
    </form>
  );
}