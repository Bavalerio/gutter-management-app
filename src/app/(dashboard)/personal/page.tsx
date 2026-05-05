export const dynamic = "force-dynamic";

import { TopBar } from "@/components/layout/TopBar";
import { PersonalClient } from "./PersonalClient";

export default function PersonalPage() {
  return (
    <div>
      <TopBar title="Personal" />
      <PersonalClient />
    </div>
  );
}
