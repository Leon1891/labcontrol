"use client";

import { useActionState, useRef, useState } from "react";
import { Loader2, UserPlus } from "lucide-react";
import { autorizarUsuario, type EstadoAdmin } from "@/app/acciones/administracion";
import { esCorreoDocente, mensajeDominioDocente } from "@/lib/correo";

export function FormularioAutorizar({ dominios }: { dominios: string[] }) {
  const ref = useRef<HTMLFormElement>(null);
  const [local, setLocal] = useState<string | null>(null);
  const [estado, accion, pendiente] = useActionState<EstadoAdmin, FormData>(async (p, fd) => {
    const r = await autorizarUsuario(p, fd);
    if (r.ok) ref.current?.reset();
    return r;
  }, {});
  return (
    <form
      ref={ref}
      action={accion}
      onSubmit={(e) => {
        const c = new FormData(e.currentTarget).get("correo");
                if (typeof c !== "string" || !esCorreoDocente(c, dominios)) {
          e.preventDefault();
          setLocal(mensajeDominioDocente(dominios));
        } else setLocal(null);
      }}
      className="grid gap-3 sm:grid-cols-[1.2fr_1fr_160px_auto] sm:items-end"
      noValidate
    >
      <div>
        <label htmlFor="correo" className="etiqueta">Correo institucional docente</label>
        <input id="correo" name="correo" type="email" autoCapitalize="none" className="campo" placeholder={`nombre@${dominios[0]}`} />
      </div>
      <div>
        <label htmlFor="nombre" className="etiqueta">Nombre completo</label>
        <input id="nombre" name="nombre" className="campo" />
      </div>
      <div>
        <label htmlFor="rol" className="etiqueta">Rol</label>
        <select id="rol" name="rol" className="campo" defaultValue="INGENIERO">
          <option value="INGENIERO">Ingeniero</option>
          <option value="ADMINISTRADOR">Administrador</option>
        </select>
      </div>
      <button className="boton-primario" disabled={pendiente}>
        {pendiente ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <UserPlus className="size-4" aria-hidden />} Autorizar
      </button>
      {(local || estado.error || estado.mensaje) && (
        <p role={local || estado.error ? "alert" : "status"} className={`rounded-lg px-3 py-2 text-sm sm:col-span-4 ${local || estado.error ? "bg-ocupada-fondo text-ocupada-tinta" : "bg-disponible-fondo text-disponible-tinta"}`}>
          {local ?? estado.error ?? estado.mensaje}
        </p>
      )}
    </form>
  );
}
