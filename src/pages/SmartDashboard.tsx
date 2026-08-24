import React from "react";
import { PageLayout } from "@/components/layout/PageLayout";
import { FisioFlowCockpit } from "@/components/dashboard/FisioFlowCockpit";

export function SmartDashboardContent() {
  return <FisioFlowCockpit />;
}

export default function SmartDashboard() {
  return (
    <PageLayout showFooter={false} fullWidth compactHeader>
      <FisioFlowCockpit />
    </PageLayout>
  );
}
