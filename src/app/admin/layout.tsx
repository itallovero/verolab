import type { Metadata } from "next";
import { AdminSidebar } from "@/components/admin/sidebar";
import { requireStaff } from "@/lib/auth";

export const metadata: Metadata = { title: { default: "Admin", template: "%s · Admin VERO LAB" }, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, role } = await requireStaff();
  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <AdminSidebar email={user.email ?? ""} role={role} />
      <main id="conteudo" className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8">{children}</main>
    </div>
  );
}
