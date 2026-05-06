import { getCurrentUser } from "@/modules/auth";
import { Sidebar } from "@/components/layout/Sidebar";
import { MobileNav } from "@/components/layout/MobileNav";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();

  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar role={user.role} />
      <main className="flex-1 px-4 py-6 md:px-6 pb-20 md:pb-6 max-w-full overflow-x-hidden">
        {children}
      </main>
      <MobileNav role={user.role} />
    </div>
  );
}
