import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, Cpu, HardDrive, MemoryStick, Monitor, Pencil, ScanLine, Unlink } from "lucide-react";
import { requerirPersonal } from "@/lib/auth/sesion";
import { fichaEstacion, opcionesComponentes } from "@/lib/consultas";
import { cambiosDesdeCaptura, capturaSchema, type Captura } from "@/lib/hardware";
import { ESTADO_ADMIN, estadoVisual, TIPO_COMPONENTE } from "@/lib/estado";
import { capacidad, enmascarar, fecha, fechaHora, texto } from "@/lib/formato";
import { env } from "@/lib/env";
import { retirarComponente } from "@/app/acciones/inventario";
import { ESTADO_INCIDENCIA } from "@/lib/incidencias";
import { ChipEstado, CodigoComponente, Dato, EstadoRegistro, Insignia, Vacio } from "@/components/ui";
import { EditarComponente } from "../componentes/editar-componente";
import { AplicarCaptura, FormAsignar, FormEstadoOperativo, FormFalla, PanelCaptura } from "./paneles";


const MOVIMIENTO = { ASIGNACION: "Asignación", TRASLADO: "Traslado", INTERCAMBIO: "Intercambio", RETIRO: "Retiro" } as const;

export async function generateMetadata({ params }: PageProps<"/inventario/[codigo]">): Promise<Metadata> {
  return { title: `Ficha ${decodeURIComponent((await params).codigo).toUpperCase()}` };
}

export default async function FichaTecnica({ params, searchParams }: PageProps<"/inventario/[codigo]">) {
  const u = await requerirPersonal();
  const codigo = decodeURIComponent((await params).codigo).toUpperCase();
  const sp = await searchParams;
  const e = await fichaEstacion(u, codigo);
  if (!e) notFound();
  const esAdmin = u.rol === "ADMINISTRADOR";
  const abiertas = e.incidencias.filter((i) => i.estado !== "RESUELTA");
  const ev = estadoVisual(e.estado, e.sesionesUso.length > 0, abiertas.length);
  const ultima = e.capturas[0];
  const parsed = ultima ? capturaSchema.safeParse(ultima.datos) : null;
  const cap: Captura | null = parsed?.success ? parsed.data : null;
  // Qué puede asignar la última captura a la ficha (fabricante, modelo y número de serie).
  const asignable = cap && esAdmin && !e.esExterna ? cambiosDesdeCaptura(e, cap) : null;
  const ETIQUETA = { fabricante: "Fabricante", modelo: "Modelo", numeroSerie: "N.º de serie" } as const;
  const mostrar = (campo: keyof typeof ETIQUETA, v: string | null) => (v === null ? "No registrado" : campo === "numeroSerie" ? enmascarar(v) : v);
  const activas = e.asignaciones.filter((a) => !a.retiradoEn);
  const opciones = esAdmin
    ? (await opcionesComponentes(u, e.id)).map((c) => ({
        id: c.id,
        etiqueta: `${TIPO_COMPONENTE[c.tipo]} · ${c.codigoPatrimonial ?? "sin código"}${c.asignaciones[0] ? ` (en ${c.asignaciones[0].estacion.codigo})` : " (sin asignar)"}`,
      }))
    : [];
  const nombre = (id: string | null) => (id ? (e.nombres[id] ?? "Otro usuario") : "Sistema");

  return (
    <div className="aparecer">
      <Link href="/inventario" className="boton-fantasma -ml-2 mb-2 px-2 py-1 text-xs"><ArrowLeft className="size-3.5" aria-hidden /> Inventario</Link>

      <header className="tarjeta mb-5 flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
        <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-institucional text-white">
          <Cpu className="size-7" aria-hidden strokeWidth={1.6} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">{e.codigo}</h1>
            <ChipEstado estado={ev} />
            {e.esExterna && <Insignia tono="aviso">Equipo externo de pruebas · no pertenece al laboratorio</Insignia>}
            {e.esSintetica && <Insignia>Datos de demostración</Insignia>}
          </div>
          <p className="mt-0.5 text-sm text-tenue">{e.nombre}{e.laboratorio ? ` · ${e.laboratorio.nombre}` : ""}</p>
        </div>
        {esAdmin && <Link href={`/inventario/${encodeURIComponent(e.codigo)}/editar`} className="boton-secundario"><Pencil className="size-4" aria-hidden /> Editar</Link>}
      </header>
      {sp.guardado && <p role="status" className="mb-4 rounded-lg bg-disponible-fondo px-3 py-2 text-sm text-disponible-tinta">Cambios guardados correctamente.</p>}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="grid gap-5">
          <section className="tarjeta p-5" aria-labelledby="t-ident">
            <h2 id="t-ident" className="mb-4 text-[15px] font-semibold">Identificación</h2>
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <Dato etiqueta="Identificador lógico" valor={e.codigo} origen="manual" />
              <Dato etiqueta="Código de inventario del equipo" valor={e.codigoPatrimonial ?? <span className="italic text-falla-tinta">Pendiente de registrar</span>} origen="manual" />
              <Dato etiqueta="N.º de serie (fabricante)" valor={enmascarar(e.numeroSerie)} origen="manual" />
              <Dato etiqueta="Número de caja" valor={e.numeroCaja ?? "No registrado"} origen="manual" />
              <Dato etiqueta="Estado administrativo" valor={ESTADO_ADMIN[e.estado]} origen="manual" />
              <Dato etiqueta="Ubicación" valor={e.ubicacion ?? (e.esExterna ? "Fuera del laboratorio" : "Sin ubicación asignada")} origen="manual" />
            </dl>
          </section>

          <section className="tarjeta p-5" aria-labelledby="t-tec">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 id="t-tec" className="text-[15px] font-semibold">Especificaciones técnicas</h2>
              <span className="text-xs text-sutil">{ultima ? `Última captura automática: ${fechaHora(ultima.capturadaEn)}` : "Sin captura automática"}</span>
            </div>
            {!cap ? (
              <>
                <dl className="mb-4 grid grid-cols-2 gap-4">
                  <Dato etiqueta="Fabricante" valor={texto(e.fabricante)} origen="manual" />
                  <Dato etiqueta="Modelo" valor={texto(e.modelo)} origen="manual" />
                </dl>
                <Vacio titulo="Aún no hay captura de hardware" texto={esAdmin ? "Use “Captura de hardware” para obtener las especificaciones reales." : "Un administrador puede iniciar la captura."} />
              </>
            ) : (
              <div className="grid gap-5">
                {asignable && ultima && (
                  <AplicarCaptura
                    estacionId={e.id}
                    capturaId={ultima.id}
                    conflictoSerie={asignable.conflictoSerie}
                    cambios={asignable.cambios.map((c) => ({ etiqueta: ETIQUETA[c.campo], actual: mostrar(c.campo, c.actual), nuevo: mostrar(c.campo, c.nuevo) }))}
                  />
                )}
                <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                  <Dato etiqueta="Fabricante" valor={texto(cap.equipo.fabricante ?? e.fabricante)} origen={cap.equipo.fabricante ? "auto" : "manual"} />
                  <Dato etiqueta="Modelo" valor={texto(cap.equipo.modelo ?? e.modelo)} origen={cap.equipo.modelo ? "auto" : "manual"} />
                  <Dato etiqueta="Nombre del equipo" valor={e.esExterna ? "Oculto (equipo externo)" : texto(cap.equipo.nombre)} origen="auto" />
                  <Dato etiqueta="Sistema operativo" valor={`${texto(cap.sistemaOperativo.nombre)}${cap.sistemaOperativo.compilacion ? ` (comp. ${cap.sistemaOperativo.compilacion})` : ""}`} origen="auto" />
                  <Dato etiqueta="Arquitectura" valor={texto(cap.sistemaOperativo.arquitectura)} origen="auto" />
                  <Dato etiqueta="N.º de serie detectado" valor={enmascarar(cap.equipo.numeroSerie)} origen="auto" />
                </dl>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Bloque icono={Cpu} titulo="Procesador">
                    {cap.procesadores.map((p, i) => (
                      <p key={i}>{texto(p.nombre)}<br /><span className="text-xs text-tenue">{texto(p.nucleos)} núcleos · {texto(p.hilos)} hilos{p.velocidadMaxMHz ? ` · ${(p.velocidadMaxMHz / 1000).toFixed(2)} GHz` : ""}</span></p>
                    ))}
                  </Bloque>
                  <Bloque icono={MemoryStick} titulo={`Memoria RAM · ${capacidad(cap.memoria.totalBytes)}`}>
                    {cap.memoria.modulos.length === 0 ? <p className="text-xs text-tenue">Módulos no disponibles</p> : cap.memoria.modulos.map((m, i) => (
                      <p key={i} className="text-xs text-tenue">{texto(m.ranura)}: {capacidad(m.capacidadBytes)}{m.velocidadMHz ? ` · ${m.velocidadMHz} MHz` : ""}{m.fabricante ? ` · ${m.fabricante}` : ""}</p>
                    ))}
                  </Bloque>
                  <Bloque icono={HardDrive} titulo={`Almacenamiento · ${capacidad(ultima?.almacenamientoBytes ?? null)}`}>
                    {cap.discos.map((d, i) => (
                      <p key={i} className="text-xs text-tenue">{texto(d.modelo)} · {capacidad(d.tamanoBytes)}{d.tipoMedio ? ` · ${d.tipoMedio}` : ""}{d.interfaz ? ` · ${d.interfaz}` : ""}</p>
                    ))}
                  </Bloque>
                  <Bloque icono={Monitor} titulo="Tarjeta gráfica">
                    {cap.graficas.map((g, i) => (
                      <p key={i} className="text-xs text-tenue">{texto(g.nombre)}{g.resolucion ? ` · ${g.resolucion}` : ""}</p>
                    ))}
                  </Bloque>
                </div>
                <dl className="grid grid-cols-2 gap-4 border-t border-borde pt-4 sm:grid-cols-3">
                  <Dato etiqueta="Placa base" valor={[cap.placaBase.fabricante, cap.placaBase.producto].filter(Boolean).join(" ") || "No disponible"} origen="auto" />
                  <Dato etiqueta="BIOS" valor={`${texto(cap.bios.fabricante)} ${cap.bios.version ?? ""}${cap.bios.fechaLanzamiento ? ` (${cap.bios.fechaLanzamiento})` : ""}`} origen="auto" />
                  <Dato etiqueta="No disponible en la captura" valor={cap.noDisponible.length ? cap.noDisponible.join(", ") : "Ninguno"} />
                </dl>
              </div>
            )}
          </section>

          <section className="tarjeta p-5" aria-labelledby="t-comp">
            <h2 id="t-comp" className="mb-4 text-[15px] font-semibold">Componentes asociados <span className="font-normal text-sutil">({activas.length})</span></h2>
            {activas.length === 0 ? <Vacio titulo="Sin componentes asociados" /> : (
              <ul className="divide-y divide-borde">
                {activas.map((a) => (
                  <li key={a.id} className="flex items-start gap-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-1.5 text-sm font-medium">
                        {a.componente.descripcion ?? TIPO_COMPONENTE[a.componente.tipo]} {a.componente.esSintetico && <Insignia>Demo</Insignia>}
                        <EstadoRegistro pendiente={a.componente.pendiente} porVerificar={a.componente.porVerificar} />
                      </p>
                      <p className="break-words text-xs text-tenue">
                        <CodigoComponente {...a.componente} />
                        {" · "}{[a.componente.marca, a.componente.modelo].filter(Boolean).join(" ") || "Sin marca/modelo"} · desde {fecha(a.asignadoEn)}
                      </p>
                      {a.componente.pendiente && a.componente.notaPendiente && <p className="text-[11px] text-falla-tinta">{a.componente.notaPendiente}</p>}
                      {a.componente.porVerificar && a.componente.notaVerificacion && <p className="text-[11px] text-[#7a6114]">{a.componente.notaVerificacion}</p>}
                      {esAdmin && <EditarComponente componente={a.componente} etiqueta={a.componente.pendiente ? "Registrar código" : "Editar"} />}
                    </div>
                    {esAdmin && (
                      <form action={retirarComponente}>
                        <input type="hidden" name="asignacionId" value={a.id} />
                        <button className="boton-fantasma px-2 py-1.5 text-xs" aria-label={`Retirar ${TIPO_COMPONENTE[a.componente.tipo]}`}><Unlink className="size-3.5" aria-hidden /> Retirar</button>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {esAdmin && (
              <div className="mt-4 border-t border-borde pt-4">
                <FormAsignar estacionId={e.id} componentes={opciones} />
                <p className="mt-2 text-xs text-sutil">Si el componente está en otra estación, se registra la sustitución y se conserva el historial. <Link href="/inventario/componentes" className="font-medium text-tinta hover:underline">Registrar componente nuevo</Link></p>
              </div>
            )}
          </section>
        </div>

        <aside className="grid content-start gap-5">
          {esAdmin && !e.esExterna && (
            <section className="tarjeta p-5" aria-labelledby="t-estado">
              <h2 id="t-estado" className="mb-3 text-[15px] font-semibold">Estado operativo</h2>
              <FormEstadoOperativo estacionId={e.id} estado={e.estado} />
            </section>
          )}
          {esAdmin && (
            <section className="tarjeta p-5" aria-labelledby="t-cap">
              <h2 id="t-cap" className="mb-3 flex items-center gap-2 text-[15px] font-semibold"><ScanLine className="size-4" aria-hidden /> Captura de hardware</h2>
              <PanelCaptura estacionId={e.id} servidor={env().APP_URL} ultimaCaptura={ultima ? ultima.id : null} />
            </section>
          )}

          {!e.esExterna && (
            <section className="tarjeta p-5" aria-labelledby="t-falla">
              <h2 id="t-falla" className="mb-3 text-[15px] font-semibold">Reportar falla</h2>
              <FormFalla
                estacionId={e.id}
                componentes={activas.map((a) => ({
                  id: a.componente.id,
                  texto: `${a.componente.descripcion ?? TIPO_COMPONENTE[a.componente.tipo]}${a.componente.codigoPatrimonial || a.componente.numeroSerie ? ` · ${a.componente.codigoPatrimonial ?? a.componente.numeroSerie}` : ""}`,
                }))}
              />
            </section>
          )}

          <section className="tarjeta p-5" aria-labelledby="t-hist">
            <h2 id="t-hist" className="mb-3 text-[15px] font-semibold">Historial técnico</h2>
            <h3 className="mb-1.5 text-xs font-medium uppercase tracking-wide text-sutil">Ubicaciones en el mapa</h3>
            {e.ubicaciones.length === 0 ? <p className="mb-4 text-sm text-sutil">Nunca se ha ubicado en el plano.</p> : (
              <ul className="mb-4 grid gap-1.5">
                {e.ubicaciones.map((x) => (
                  <li key={x.id} className="text-xs">
                    <span className="font-medium text-tinta">Posición {x.posicion.codigo}</span> · {MOVIMIENTO[x.movimiento]}
                    <span className="block text-sutil">{fechaHora(x.desde)} → {x.hasta ? fechaHora(x.hasta) : "vigente"} · {nombre(x.usuarioId)}</span>
                  </li>
                ))}
              </ul>
            )}
            <h3 className="mb-1.5 text-xs font-medium uppercase tracking-wide text-sutil">Capturas</h3>
            {e.capturas.length === 0 ? <p className="mb-4 text-sm text-sutil">Sin capturas.</p> : (
              <ul className="mb-4 grid gap-1.5">
                {e.capturas.map((c, i) => {
                  const previa = e.capturas[i + 1];
                  const cambio = previa && previa.huella !== c.huella;
                  return (
                    <li key={c.id} className="flex items-center justify-between gap-2 text-xs">
                      <span>{fechaHora(c.capturadaEn)}</span>
                      <span className="flex gap-1">
                        <Insignia tono="auto">{c.origen === "SCRIPT" ? "Script" : "Importada"}</Insignia>
                        {cambio && <Insignia tono="aviso">Cambio de hardware</Insignia>}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
            <h3 className="mb-1.5 text-xs font-medium uppercase tracking-wide text-sutil">Fallas y mantenimiento</h3>
            {e.incidencias.length === 0 && e.mantenimientos.length === 0 ? <p className="mb-4 text-sm text-sutil">Sin registros.</p> : (
              <ul className="mb-4 grid gap-2.5">
                {e.incidencias.map((i) => (
                  <li key={i.id} className="rounded-lg bg-niebla/60 p-2.5 text-xs">
                    <p className="flex flex-wrap items-center gap-1.5 font-medium text-tinta">
                      {i.descripcion}
                      <Insignia tono={i.estado === "RESUELTA" ? "auto" : "aviso"}>{ESTADO_INCIDENCIA[i.estado]}</Insignia>
                    </p>
                    {i.componente && (
                      <p className="text-tenue">
                        Componente: {i.componente.descripcion ?? TIPO_COMPONENTE[i.componente.tipo]}
                        {i.componente.codigoPatrimonial || i.componente.numeroSerie ? ` · ${i.componente.codigoPatrimonial ?? i.componente.numeroSerie}` : ""}
                      </p>
                    )}
                    <p className="text-sutil">{fechaHora(i.creadaEn)} · {nombre(i.reportadaPorId)}{i.resueltaEn ? ` · resuelta ${fechaHora(i.resueltaEn)}` : ""}</p>
                    {i.solucion && <p className="mt-1 text-tinta"><span className="font-medium">Solución:</span> {i.solucion}</p>}
                    <Link href={`/incidencias/${i.id}`} className="mt-1.5 inline-block font-medium text-institucional hover:underline">Ver seguimiento y gestionar</Link>
                  </li>
                ))}
                {e.mantenimientos.map((m) => (
                  <li key={m.id} className="text-xs"><span className="font-medium">Mantenimiento:</span> {m.descripcion} <span className="text-sutil">· {fechaHora(m.inicioEn)} · {nombre(m.realizadoPorId)}</span></li>
                ))}
              </ul>
            )}
            <h3 className="mb-1.5 text-xs font-medium uppercase tracking-wide text-sutil">Componentes (historial)</h3>
            <ul className="mb-4 grid gap-1 text-xs">
              {e.asignaciones.filter((a) => a.retiradoEn).slice(0, 8).map((a) => (
                <li key={a.id} className="text-tenue">{TIPO_COMPONENTE[a.componente.tipo]} {a.componente.codigoPatrimonial ?? ""} retirado el {fecha(a.retiradoEn!)}</li>
              ))}
              {e.asignaciones.every((a) => !a.retiradoEn) && <li className="text-sutil">Sin sustituciones registradas.</li>}
            </ul>
            {esAdmin && (
              <>
                <h3 className="mb-1.5 text-xs font-medium uppercase tracking-wide text-sutil">Cambios registrados</h3>
                <ul className="grid gap-1 text-xs">
                  {e.cambios.length === 0 && <li className="text-sutil">Sin cambios.</li>}
                  {e.cambios.map((c) => (
                    <li key={String(c.id)} className="text-tenue"><span className="font-medium text-tinta">{c.accion.replaceAll("_", " ").toLowerCase()}</span> · {fechaHora(c.creadoEn)} · {nombre(c.usuarioId)}</li>
                  ))}
                </ul>
              </>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}

function Bloque({ icono: Icono, titulo, children }: { icono: typeof Cpu; titulo: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-borde p-3.5">
      <p className="mb-1.5 flex items-center gap-2 text-[12.5px] font-semibold"><Icono className="size-4 text-institucional" aria-hidden /> {titulo} <Insignia tono="auto">Automático</Insignia></p>
      <div className="grid gap-1 text-sm">{children}</div>
    </div>
  );
}
