import { Suspense } from "react";
import EditEvent from "@/components/EditEvent";

export default function EditPage() {
  return (
    <Suspense fallback={null}>
      <EditEvent />
    </Suspense>
  );
}
