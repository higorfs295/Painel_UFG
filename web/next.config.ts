import type { NextConfig } from "next";

const dev = process.env.NODE_ENV === "development";

// Origem da API para o connect-src. Vazia = mesma origem (Caddy), já coberta por 'self'.
const api = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3333").trim();
const conexoes = [
  "'self'",
  ...(api ? [new URL(api).origin] : []),
  ...(process.env.NEXT_PUBLIC_ROLLBAR_TOKEN ? ["https://api.rollbar.com"] : []),
  ...(dev ? ["ws:"] : []), // recarga automática do next dev
];

// O que a página pode carregar e para onde pode mandar dados. Se um script malicioso entrar, ele
// não busca código de fora nem envia o que leu para outro servidor por fetch, imagem ou formulário.
// 'unsafe-inline' em script-src continua: as páginas são estáticas e o Next põe os dados de
// hidratação em scripts inline. Trocar por nonce obrigaria a renderizar tudo por requisição.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src ${conexoes.join(" ")}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // o monorepo tem lockfiles em vários níveis; sem isto o Next escolhe a raiz errada
  outputFileTracingRoot: __dirname,
  // imagem Docker enxuta: o build gera um server.js com só as dependências usadas
  output: "standalone",
  // A API é um serviço à parte (Fastify). Em desenvolvimento o navegador fala direto com ela
  // via NEXT_PUBLIC_API_URL; o CORS do backend já libera esta origem.
  eslint: { ignoreDuringBuilds: true },
  poweredByHeader: false,
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: csp },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
        { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
      ],
    },
    {
      // o sprite traz o hash do conteúdo em ?v=; sem o parâmetro, vale a revalidação padrão
      source: "/arte/:path*",
      has: [{ type: "query", key: "v" }],
      headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
    },
  ],
  experimental: {
    // pacotes só usados no cliente ganham import otimizado
    optimizePackageImports: ["react-hot-toast"],
  },
};

export default nextConfig;
