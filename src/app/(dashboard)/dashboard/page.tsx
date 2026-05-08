import { redirect } from "next/navigation";
import { getCurrentUser } from "@/modules/auth";
import { DashboardClient } from "./DashboardClient";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (user.role !== "admin") redirect("/inventario");
  return <DashboardClient />;
}
