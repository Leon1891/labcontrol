"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";

/** Cuenta regresiva y renovación del QR al terminar la ventana (sin recargar la página). */
export function Renovador({ restantes }: { restantes: number }) {
  const router = useRouter();
  const [quedan, setQuedan] = useState(restantes);

  useEffect(() => {
    const fin = Date.now() + restantes * 1000;
    const id = setInterval(() => {
      const s = Math.max(0, Math.ceil((fin - Date.now()) / 1000));
      setQuedan(s);
      if (s === 0) router.refresh();
    }, 1000);
    return () => clearInterval(id);
  }, [restantes, router]);

  return (
    <p className="flex items-center gap-2 text-sm text-tenue" role="status" aria-live="off">
      <RefreshCw className="size-4" aria-hidden /> El código cambia en {quedan} s
    </p>
  );
}