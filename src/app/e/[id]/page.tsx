import { Suspense } from "react";
import EventView from "@/components/EventView";

export default function EventPage() {
  return (
    <Suspense fallback={null}>
      <EventView />
    </Suspense>
  );
}
