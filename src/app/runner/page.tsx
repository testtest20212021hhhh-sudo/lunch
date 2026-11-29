import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { SectionTitle } from "@/components/ui";
import RunnerPortal from "@/components/RunnerPortal";

export const dynamic = "force-dynamic";

export default async function RunnerPage() {
  const user = await getCurrentUser();
  if (!user)
    return (
      <div className="border border-rule bg-slip p-6 text-center text-sm">
        請先登入 — <Link href="/login" className="underline">前往登入</Link>
      </div>
    );
  if (user.role === "CUSTOMER")
    return (
      <div className="border border-amber bg-amber/15 p-6 text-center text-sm">
        此頁面為派送員專用。若你獲派為當值派送員，管理員會將你的戶口角色升級為 RUNNER。
      </div>
    );

  return (
    <div>
      <SectionTitle
        kicker="RUNNER・現場採購"
        right={
          <span
            className={`font-mono text-[11px] ${user.isActiveRunner ? "text-jade" : "text-warmgrey"}`}
          >
            {user.isActiveRunner ? "● 今日當值" : "○ 非當值"}
          </span>
        }
      >
        採購清單
      </SectionTitle>
      <RunnerPortal isActive={user.isActiveRunner} />
    </div>
  );
}
