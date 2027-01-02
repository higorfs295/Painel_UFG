"use client";

// Cliente HTTP do Painel — mesmo contrato do backend Fastify: access token JWT em
// memória + refresh opaco em cookie httpOnly (path=/auth).
//
// Por que tudo no cliente, e não em Server Components: o refresh vive num cookie
// httpOnly emitido por OUTRA origem (a API em :3333). Um Server Component do Next não
// recebe esse cookie, então a sessão seria impossível de renovar no servidor. O padrão
// aqui é o mesmo do template visactor (dashboard client-side sobre uma API externa):
// Server Components montam a casca estática, e os dados vêm por TanStack Query.
let accessToken: string | null = null;
export const setAccessToken = (t: string | null) => { accessToken = t; };
export const getAccessToken = () => accessToken;

// Base da API — escolha CONDICIONAL, casada com o alias de namespace do backend (backend/src/app.ts):
//
//  • NEXT_PUBLIC_API_URL com URL absoluta (Vercel + Render, ou dev com a API em :3333)
//    → origens diferentes, sem colisão possível: fala direto com a raiz da API.
//
//  • NEXT_PUBLIC_API_URL vazia (docker-compose atrás do Caddy) → MESMA origem. Aqui as
//    páginas do Next e os endpoints disputam o mesmo espaço de caminhos: existe uma página
//    em /admin/config e um endpoint GET /admin/config. Usar o alias /api elimina o empate,
//    e o Caddy roteia /api/* para a API sem precisar adivinhar pelo header.
//
// Mudou aqui? O alias do backend é API_ALIAS_PREFIX e os dois precisam bater.
const RAW_API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3333";
export const SAME_ORIGIN = RAW_API_URL.trim() === "";
export const API_URL = SAME_ORIGIN ? "/api" : RAW_API_URL.trim().replace(/\/+$/, "");

export class ApiError extends Error {
  /** `esperar`: segundos do Retry-After, quando o servidor manda (429). */
  constructor(public status: number, message: string, public body?: unknown, public esperar?: number) {
    super(message);
    this.name = "ApiError";
  }
}

/** Motivo que o servidor deu para recusar um campo (senha fraca, nome longo), se houver. */
export function motivo(e: unknown): string | undefined {
  const issues = e instanceof ApiError ? (e.body as { issues?: { message?: string }[] } | undefined)?.issues : undefined;
  return issues?.[0]?.message;
}

function buildInit(init: RequestInit): RequestInit {
  return {
    credentials: "include",
    ...init,
    headers: {
      // Content-Type só quando há corpo: DELETE/POST sem body com "application/json"
      // fazem o Fastify rejeitar com 400 (JSON vazio não é JSON válido).
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...init.headers,
    },
  };
}

/**
 * Resultado de uma tentativa de renovar a sessão. Só um "não" explícito do servidor (401/403)
 * encerra a sessão. Limite de requisições (429), erro do servidor (5xx) e queda de rede são
 * "indisponivel": a pessoa continua logada e o app tenta de novo.
 */
export type Renovacao = { tipo: "ok" } | { tipo: "expirada" } | { tipo: "indisponivel"; esperar: number };

// Evita várias renovações simultâneas nesta aba: todas compartilham a mesma promise. Entre abas
// não há como combinar, e duas podem mandar o mesmo cookie; o servidor tolera isso por alguns
// segundos (REFRESH_GRACE_SECONDS) em vez de tratar como roubo de token.
let renovando: Promise<Renovacao> | null = null;
export function renovarSessao(): Promise<Renovacao> {
  renovando ??= (async (): Promise<Renovacao> => {
    try {
      const res = await fetch(`${API_URL}/auth/refresh`, { method: "POST", credentials: "include" });
      if (res.ok) {
        setAccessToken(((await res.json()) as { accessToken: string }).accessToken);
        return { tipo: "ok" };
      }
      if (res.status === 401 || res.status === 403) { setAccessToken(null); return { tipo: "expirada" }; }
      // o @fastify/rate-limit manda Retry-After em segundos; sem ele, 15 s
      const s = Number(res.headers.get("retry-after"));
      return { tipo: "indisponivel", esperar: Number.isFinite(s) && s > 0 ? Math.min(s, 60) : 15 };
    } catch {
      return { tipo: "indisponivel", esperar: 10 };
    } finally {
      renovando = null;
    }
  })();
  return renovando;
}

/** Faz a requisição; em 401 tenta renovar UMA vez e repete. */
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res = await fetch(`${API_URL}${path}`, buildInit(init));

  if (res.status === 401 && !path.startsWith("/auth/")) {
    const r = await renovarSessao();
    if (r.tipo === "ok") res = await fetch(`${API_URL}${path}`, buildInit(init));
    else if (r.tipo === "indisponivel") throw new ApiError(503, "O servidor está ocupado. Tente em instantes.");
  }

  if (!res.ok) {
    let body: unknown;
    let message = `HTTP ${res.status}`;
    try {
      body = await res.json();
      const err = (body as { error?: string })?.error;
      if (err) message = err;
    } catch { /* resposta sem corpo JSON */ }
    throw new ApiError(res.status, message, body, Number(res.headers.get("retry-after")) || undefined);
  }

  if (res.status === 204) return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}
