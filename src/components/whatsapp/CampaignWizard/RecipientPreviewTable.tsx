import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface Recipient {
  phone_e164: string;
  variables: Record<string, unknown>;
  patient_id?: string;
}

interface RecipientPreviewTableProps {
  recipients: Recipient[];
}

export function RecipientPreviewTable({ recipients }: RecipientPreviewTableProps) {
  const display = recipients.slice(0, 10);
  const hasMore = recipients.length > 10;

  return (
    <div className="border rounded-lg">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Telefone</TableHead>
            <TableHead>Nome</TableHead>
            <TableHead>ID Paciente</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {display.map((r) => (
            <TableRow key={r.phone_e164}>
              <TableCell className="font-mono text-sm">{r.phone_e164}</TableCell>
              <TableCell>{r.variables.name ?? "—"}</TableCell>
              <TableCell className="text-sm text-muted-foreground">
                {r.patient_id ?? "—"}
              </TableCell>
            </TableRow>
          ))}
          {hasMore && (
            <TableRow>
              <TableCell colSpan={3} className="text-center text-sm text-muted-foreground">
                +{recipients.length - 10} destinatários adicionais
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}
