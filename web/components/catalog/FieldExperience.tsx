"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useReducedMotion } from "framer-motion";
import { useBodyScrollLock } from "@/lib/use-body-scroll-lock";
import type { CatalogAgent } from "./agentSeed";
import { DynamicIsland, EscListener } from "./DynamicIsland";
import { FieldChrome } from "./FieldChrome";
import { FocusPanel } from "./FocusPanel";
import { QuietField } from "./QuietField";
import { SceneErrorBoundary } from "./SceneErrorBoundary";
import {
  resetRig,
  setActiveId,
  setFieldChainId,
  setFieldLiveAgents,
  ui,
} from "./catalogState";

const CatalogScene = dynamic(
  () => import("./CatalogScene").then((module) => module.CatalogScene),
  { ssr: false },
);

let webglSupported: boolean | null = null;
function checkWebGL(): boolean {
  if (webglSupported !== null) return webglSupported;
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
    webglSupported = !!gl;
  } catch {
    webglSupported = false;
  }
  return webglSupported;
}

export function FieldExperience({
  chainId,
  fresh,
}: {
  chainId: string;
  fresh: boolean;
}) {
  const router = useRouter();
  const reducedMotion = useReducedMotion();
  const [webglOk, setWebglOk] = useState(false);
  const [ready, setReady] = useState(false);
  const leaveHref = `/?chain=${encodeURIComponent(chainId)}`;

  useBodyScrollLock(true);

  useEffect(() => {
    setFieldChainId(chainId);
    if (fresh) resetRig();
    return () => {
      setActiveId(null);
      setFieldChainId(null);
      setFieldLiveAgents([]);
    };
  }, [chainId, fresh]);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/field/agents?chain=${encodeURIComponent(chainId)}`)
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        const agents: CatalogAgent[] = Array.isArray(data.agents)
          ? data.agents.map(
              (
                a: { address: string; tokenId?: string; origin?: string },
                i: number,
              ) => ({
                address: a.address,
                tokenId: a.tokenId,
                origin: "live" as const,
                index: i,
              }),
            )
          : [];
        setFieldLiveAgents(agents);
      })
      .catch(() => {
        if (!cancelled) setFieldLiveAgents([]);
      });
    return () => {
      cancelled = true;
    };
  }, [chainId]);

  useEffect(() => {
    setWebglOk(checkWebGL());
    const id = window.setTimeout(() => setReady(true), 80);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (e.defaultPrevented) return;
      if (document.querySelector('[role="dialog"]')) return;
      if (document.querySelector('[aria-expanded="true"]')) return;
      if (ui.activeId) return;
      e.preventDefault();
      router.push(leaveHref);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [leaveHref, router]);

  const showScene = !reducedMotion && webglOk && ready;

  return (
    <div className="relative h-dvh overflow-hidden bg-paper">
      <div className="absolute inset-0">
        <QuietField />
      </div>
      {showScene ? (
        <div className="absolute inset-0 animate-fade-in">
          <SceneErrorBoundary>
            <CatalogScene />
          </SceneErrorBoundary>
        </div>
      ) : (
        <div className="absolute inset-0 flex items-center justify-center px-6">
          <p className="max-w-sm text-center font-serif text-base italic leading-relaxed text-ink-soft">
            {reducedMotion
              ? "Use the list to browse payees without motion."
              : ready && !webglOk
                ? "Use the list to browse payees without the 3D map."
                : "Opening the field…"}
          </p>
        </div>
      )}
      <Link
        href={`/field?view=list&chain=${chainId}`}
        className="absolute left-5 top-24 z-20 inline-flex min-h-11 items-center bg-paper px-4 text-sm text-ink underline decoration-terra underline-offset-4"
      >
        View list →
      </Link>
      <DynamicIsland />
      <EscListener />
      <FocusPanel />
      <FieldChrome />
    </div>
  );
}
