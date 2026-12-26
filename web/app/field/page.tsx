import { FieldExperience } from "@/components/catalog/FieldExperience";
import { PayeeDirectory } from "@/components/catalog/PayeeDirectory";
import { getChain } from "@/lib/network";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Payee directory",
  description:
    "The Ligis registry as a place you can fly through. Zoom in to a specimen. Zoom out and it stays a map.",
};

export default async function FieldPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const chain = getChain(params);
  const enterRaw = params.enter;
  const enter = Array.isArray(enterRaw) ? enterRaw[0] : enterRaw;
  if (params.view === "list")
    return (
      <PayeeDirectory
        key={chain.id}
        chainId={chain.id}
        chainName={chain.name}
      />
    );
  return <FieldExperience chainId={chain.id} fresh={enter === "1"} />;
}
