import { lazy, Suspense } from "react";
import { ComponentErrorBoundary } from "@/components/error/ComponentErrorBoundary";
import { Skeleton } from "@/components/ui/skeleton";

const ClinicalAnalyticsDashboard = lazy(() =>
  import("@/components/analytics/ClinicalAnalyticsDashboard").then((m) => ({
    default: m.ClinicalAnalyticsDashboard,
  })),
);

function TabFallback() {
  return (
    <div className="p-4 flex items-center justify-center">
      <Skeleton className="w-full h-[320px] rounded-2xl" />
    </div>
  );
}

export default function ExerciseAnalyticsPage() {
  return (
    <div className="w-full px-2 sm:px-4 py-2">
      <ComponentErrorBoundary componentName="ClinicalAnalyticsDashboard">
        <Suspense fallback={<TabFallback />}>
          <ClinicalAnalyticsDashboard />
        </Suspense>
      </ComponentErrorBoundary>
    </div>
  );
}
