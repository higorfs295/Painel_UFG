"use client";

// Estado de sessão e de navegação de domínio (Zustand).
//
// `status` distingue os momentos que a UI precisa tratar de formas diferentes: "loading"
// (renovando a sessão pelo cookie), "in", "out" e "unavailable" (há sessão, mas o servidor não
// respondeu: 429, 5xx ou rede). Sem "loading", um F5 numa rota protegida piscaria a tela de
// login; sem "unavailable", um 429 no boot derrubaria quem está logado.
import { create } from "zustand";
import type { User } from "./api/types";

type AuthState = {
  user: User | null;
  status: "loading" | "in" | "out" | "unavailable";
  /** segundos até a próxima tentativa, quando `status` é "unavailable" */
  retryIn: number;
  /** muda a cada pedido de nova tentativa; o SessionBootstrap observa este número */
  attempt: number;
  setUser: (u: User | null) => void;
  setUnavailable: (retryIn: number) => void;
  retry: () => void;
  patchUser: (p: Partial<User>) => void;
  clear: () => void;
};

export const useAuth = create<AuthState>((set) => ({
  user: null,
  status: "loading",
  retryIn: 0,
  attempt: 0,
  setUser: (user) => set({ user, status: user ? "in" : "out" }),
  setUnavailable: (retryIn) => set({ status: "unavailable", retryIn }),
  retry: () => set((s) => ({ status: "loading", attempt: s.attempt + 1 })),
  patchUser: (p) => set((s) => (s.user ? { user: { ...s.user, ...p } } : s)),
  clear: () => set({ user: null, status: "out" }),
}));

type AppState = {
  /** matrícula (curso) selecionada — o aluno pode ter mais de uma */
  enrollmentId: string | null;
  setEnrollment: (id: string) => void;
};

export const useApp = create<AppState>((set) => ({
  enrollmentId: null,
  setEnrollment: (enrollmentId) => set({ enrollmentId }),
}));
