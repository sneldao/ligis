/**
 * `/api/personal-agents` — GET returns the Trusted Completion summary,
 * POST { act } executes one ParaBank gate act for the playground.
 */
import { NextRequest, NextResponse } from "next/server";
import {
  PLAYGROUND_ACTS,
  runPersonalAgentsSummary,
  runPlaygroundAct,
  type PlaygroundAct,
} from "@/lib/personal-agents-run";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(await runPersonalAgentsSummary());
}

export async function POST(req: NextRequest) {
  let act: unknown;
  try {
    act = ((await req.json()) as { act?: unknown }).act;
  } catch {
    return NextResponse.json({ error: "invalid JSON body" }, { status: 400 });
  }
  if (!PLAYGROUND_ACTS.includes(act as PlaygroundAct)) {
    return NextResponse.json(
      { error: `unknown act: ${String(act)}`, acts: PLAYGROUND_ACTS },
      { status: 400 },
    );
  }
  return NextResponse.json(await runPlaygroundAct(act as PlaygroundAct));
}
