/**
 * BiomechanicsPage — React Router v7 route for the biomechanics workbench.
 *
 * Handles two URL patterns:
 *   /clinical/biomechanics                 → no assessment selected
 *   /clinical/biomechanics/:assessmentId   → opens a specific assessment
 *
 * patientId is passed as a search parameter: ?patientId=<uuid>
 */

import { useParams, useSearchParams } from "react-router";
import { BiomechanicsWorkbench } from "@/features/biomechanics/BiomechanicsWorkbench";

export default function BiomechanicsPage() {
  const { assessmentId } = useParams<{ assessmentId?: string }>();
  const [searchParams] = useSearchParams();
  const patientId = searchParams.get("patientId") ?? "";

  return (
    <BiomechanicsWorkbench
      assessmentId={assessmentId}
      patientId={patientId}
    />
  );
}
