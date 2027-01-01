import { NextResponse } from "next/server";
import { invoiceExample } from "@/lib/invoice-example";
import { buildPaymentMemoryPack } from "@/lib/payment-memory-pack";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const example = await invoiceExample();
  const pack = buildPaymentMemoryPack(example);
  return NextResponse.json(pack, {
    headers: {
      "Cache-Control": "no-store",
      "Content-Disposition":
        'inline; filename="ligis-payment-memory-pack.json"',
    },
  });
}
