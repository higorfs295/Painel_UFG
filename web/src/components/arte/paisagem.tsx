"use client";

import { cx } from "@/lib/utils";
import { Ceu, useFase } from "./ceu";
import { Ipe } from "./ipe";
import { Peca } from "./peca";

/** O ipê florido no campus, com o céu da hora. Usado nas telas de entrada. */
export function Paisagem({ className, children }: { className?: string; children?: React.ReactNode }) {
  const ceu = useFase();
  return (
    <div className={cx("relative isolate overflow-hidden", className)} style={{ color: ceu.paleta.tinta }}>
      <Ceu nome="entrada" animado ceu={ceu} chao={0.78} />
      <svg aria-hidden="true" viewBox="-190 -285 380 310" preserveAspectRatio="xMidYMax meet" className="absolute inset-x-0 bottom-[6%] mx-auto h-[82%] w-full max-w-4xl">
        <Ipe flor={1} animar />
      </svg>
      <Peca nome="capivara" className="pixelado absolute bottom-[5%] left-[14%] h-7 w-12 lg:h-14 lg:w-24" />
      {children}
    </div>
  );
}
