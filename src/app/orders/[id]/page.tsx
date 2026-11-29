import OrderDetail from "@/components/OrderDetail";

export const dynamic = "force-dynamic";

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ new?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  return <OrderDetail id={id} isNew={sp.new === "1"} />;
}
