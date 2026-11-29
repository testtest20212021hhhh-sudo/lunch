import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { SectionTitle } from "@/components/ui";
import AdminDashboard from "@/components/AdminDashboard";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user)
    return (
      <div className="border border-rule bg-slip p-6 text-center text-sm">
        請先以管理員戶口登入 — <Link href="/login" className="underline">前往登入</Link>
      </div>
    );
  if (user.role !== "ADMIN")
    return (
      <div className="border border-chop bg-chop/10 p-6 text-center text-sm text-chop">
        此頁面只供管理員使用（目前戶口：{user.name}／{user.role}）
      </div>
    );

  return (
    <div>
      <SectionTitle kicker="ADMIN・核數與營運" right={<span className="font-mono text-[11px] text-warmgrey">每 8 秒同步</span>}>
        管理後台
      </SectionTitle>
      <AdminDashboard />
    </div>
  );
}
