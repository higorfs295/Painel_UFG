import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next, Chakra_Petch } from "next/font/google";
import { APP_NAME, APP_TAGLINE } from "@/lib/branding";
import { Providers } from "@/components/providers";
import { APPEARANCE_BOOT_SCRIPT } from "@/lib/appearance";
import "./globals.css";

// Chakra Petch (títulos e números) tem as terminações cortadas em diagonal, como os cantos da
// interface; Atkinson Hyperlegible Next (texto) foi desenhada para distinguir letras parecidas,
// o que ajuda em códigos como IME0320. O next/font hospeda as duas junto com o site.
const placa = Chakra_Petch({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--fonte-placa", display: "swap" });
const texto = Atkinson_Hyperlegible_Next({ subsets: ["latin"], variable: "--fonte-texto", display: "swap", adjustFontFallback: false });

export const metadata: Metadata = {
  title: { default: APP_NAME, template: `%s | ${APP_NAME}` },
  description: APP_TAGLINE,
  applicationName: APP_NAME,
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#e8edf1" },
    { media: "(prefers-color-scheme: dark)", color: "#010f20" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: o next-themes escreve a classe do tema antes da hidratação
    <html lang="pt-BR" className={`${placa.variable} ${texto.variable}`} suppressHydrationWarning>
      <head>
        {/* cor de destaque e pele do trilho antes da primeira pintura (ver lib/appearance) */}
        <script dangerouslySetInnerHTML={{ __html: APPEARANCE_BOOT_SCRIPT }} />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
