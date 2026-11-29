import MyOrders from "@/components/MyOrders";
import { SectionTitle } from "@/components/ui";

export const dynamic = "force-dynamic";

export default function OrdersPage() {
  return (
    <div>
      <SectionTitle kicker="MY ORDERS・即時追蹤" right={<span className="font-mono text-[11px] text-warmgrey">每 6 秒自動更新</span>}>
        我的訂單
      </SectionTitle>
      <MyOrders />
    </div>
  );
}
