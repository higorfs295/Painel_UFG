"use client";

// Provedores do cliente, montados uma vez no layout raiz. O tema padrão é "system"; a escolha
// da pessoa (Claro, Escuro, Sistema) vive na conta (RF-15) e é aplicada ao entrar.
import { useEffect, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider, useTheme } from "next-themes";
import { Toaster } from "react-hot-toast";
import { ApiError } from "@/lib/api/client";
import { SessaoIndisponivel, auth } from "@/lib/api/endpoints";
import { clearSessionHint, hadSession } from "@/lib/api/session-hint";
import { useAuth } from "@/lib/auth-store";
import { reportError } from "@/lib/monitoring";
import { applyAppearance } from "@/lib/appearance";

/**
 * Restaura a sessão pelo cookie de refresh quando o app monta. Enquanto isso `status` fica em
 * "loading" e as rotas protegidas seguram a renderização. Se o servidor não responder, a sessão
 * NÃO é descartada: a tela avisa e tenta outra vez.
 */
function SessionBootstrap({ children }: { children: React.ReactNode }) {
  const { user, setUser, setUnavailable, attempt } = useAuth();
  const { setTheme } = useTheme();

  useEffect(() => {
    let alive = true;
    // sem pista de sessão anterior, nem tenta renovar (ver session-hint.ts)
    if (!hadSession()) { setUser(null); return; }
    auth.bootstrap()
      .then((u) => { if (alive) { if (!u) clearSessionHint(); setUser(u); } })
      .catch((err) => { if (alive) setUnavailable(err instanceof SessaoIndisponivel ? err.esperar : 15); reportError(err, "warning"); });
    return () => { alive = false; };
  }, [setUser, setUnavailable, attempt]);

  // tema e aparência são preferências da conta: ao entrar, elas mandam
  useEffect(() => { if (user?.theme) setTheme(user.theme); }, [user?.theme, setTheme]);
  useEffect(() => {
    if (user) applyAppearance({ accent: user.accent ?? "orange", sidebar: user.sidebar ?? "light" });
  }, [user]);

  return <>{children}</>;
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () => new QueryClient({
      defaultOptions: {
        queries: {
          refetchOnWindowFocus: false, staleTime: 15_000,
          // 4xx não melhora repetindo; 429 e 5xx, sim, com espera crescente
          retry: (n, e) => n < 2 && !(e instanceof ApiError && e.status < 500 && e.status !== 429),
          retryDelay: (n) => Math.min(8_000, 1_000 * 2 ** n),
        },
      },
    }),
  );
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <QueryClientProvider client={queryClient}>
        <SessionBootstrap>{children}</SessionBootstrap>
        <Toaster position="bottom-right" containerClassName="mb-16 lg:mb-0" toastOptions={{
          duration: 4000,
          className: "borda chanfro !rounded-none !max-w-sm !bg-plano !text-tinta !shadow-none !text-[0.95rem]",
          success: { iconTheme: { primary: "var(--ok)", secondary: "var(--plano)" } },
          error: { iconTheme: { primary: "var(--perigo)", secondary: "var(--plano)" } },
        }} />
      </QueryClientProvider>
    </ThemeProvider>
  );
}
