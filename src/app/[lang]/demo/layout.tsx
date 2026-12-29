import type { ReactNode } from "react";
import { Gate } from "@/components/app/gate";
import { Shell } from "@/components/app/shell";

export default function DemoLayout({ children }: { children: ReactNode }) {
  return (
    <Shell>
      <Gate>{children}</Gate>
    </Shell>
  );
}
