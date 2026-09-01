import { useState, useRef } from "react";
import { Upload, X, AlertTriangle, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { CampaignSourceType } from "@/types/whatsappCampaigns";

interface CsvColumnMapping {
  phone: string;
  name?: string;
  patientId?: string;
  extraFields?: Record<string, string>;
}

interface CsvParseResult {
  total_rows: number;
  valid_rows: number;
  skipped_rows: number;
  columns: string[];
  preview: Array<Record<string, string>>;
  errors: Array<{ row: number; message: string }>;
}

interface Step3CsvUploadProps {
  csvParsed?: CsvParseResult;
  recipients?: Array<{ phone_e164: string; variables: Record<string, unknown>; patient_id?: string }>;
  onParsed: (
    csvParsed: CsvParseResult,
    recipients: Array<{ phone_e164: string; variables: Record<string, unknown>; patient_id?: string }>,
  ) => void;
  onError: (msg: string) => void;
}

const MAX_CSV_ROWS = 10_000;

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  const lines = text.split(/\r?\n/);

  // Detect delimiter from first non-empty line
  const firstLine = lines.find((l) => l.trim()) || "";
  let delimiter = ",";
  const commaCount = (firstLine.match(/,/g) || []).length;
  const semiCount = (firstLine.match(/;/g) || []).length;
  const tabCount = (firstLine.match(/\t/g) || []).length;

  if (semiCount > commaCount && semiCount >= tabCount) {
    delimiter = ";";
  } else if (tabCount > commaCount && tabCount > semiCount) {
    delimiter = "\t";
  }

  for (const line of lines) {
    if (!line.trim()) continue;
    const row: string[] = [];
    let current = "";
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === delimiter && !inQuotes) {
        row.push(current.trim());
        current = "";
      } else {
        current += char;
      }
    }
    row.push(current.trim());
    rows.push(row);
  }

  return rows;
}

function detectPhoneColumn(columns: string[]): string | null {
  const phonePatterns = ["phone", "whatsapp", "celular", "telefone", "mobile", "cel", "tel", "contato"];
  for (const col of columns) {
    const lower = col.toLowerCase();
    if (phonePatterns.some((p) => lower.includes(p))) return col;
  }
  return null;
}

function normalizePhone(raw: string): string {
  let digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 8) digits = "119" + digits;
  if (digits.length === 9) digits = "11" + digits;
  if (digits.length === 10 || digits.length === 11) digits = "55" + digits;
  if (digits.length >= 12 && !digits.startsWith("55")) digits = "55" + digits;
  return "+" + digits;
}

export function Step3CsvUpload({ csvParsed, recipients, onParsed, onError }: Step3CsvUploadProps) {
  const [isParsing, setIsParsing] = useState(false);
  const [mapping, setMapping] = useState<CsvColumnMapping | null>(null);
  const [showMapping, setShowMapping] = useState(false);
  const [rawData, setRawData] = useState<string[][]>([]);
  const [fileName, setFileName] = useState<string>("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = async (file: File) => {
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      onError("Arquivo muito grande. Máximo: 5MB");
      return;
    }

    if (!file.name.toLowerCase().endsWith(".csv") && file.type !== "text/csv") {
      onError("Formato inválido. Use .csv");
      return;
    }

    setFileName(file.name);
    setIsParsing(true);

    try {
      const text = await file.text();
      const rows = parseCsv(text);

      if (rows.length < 2) {
        onError("CSV vazio ou sem dados");
        return;
      }

      if (rows.length - 1 > MAX_CSV_ROWS) {
        onError(`CSV muito grande. Máximo: ${MAX_CSV_ROWS} linhas (${rows.length - 1} encontradas)`);
        return;
      }

      setRawData(rows);
      setShowMapping(true);

      const columns = rows[0].map((c) => c.trim());
      const detectedPhone = detectPhoneColumn(columns);

      setMapping({
        phone: detectedPhone ?? "",
        name: columns.find((c) => c.toLowerCase().includes("name") || c.toLowerCase().includes("nome")) ?? "",
        patientId: columns.find((c) => c.toLowerCase().includes("patient") || c.toLowerCase().includes("id")) ?? "",
        extraFields: {},
      });
    } catch (err) {
      console.error("CSV parse error:", err);
      onError("Erro ao processar arquivo");
    } finally {
      setIsParsing(false);
    }
  };

  const handleMappingConfirm = () => {
    if (!mapping || !mapping.phone) {
      onError("Selecione a coluna de telefone");
      return;
    }

    const headers = rawData[0].map((c) => c.trim());
    const phoneIdx = headers.indexOf(mapping.phone);

    if (phoneIdx === -1) {
      onError("Coluna de telefone não encontrada");
      return;
    }

    const nameIdx = mapping.name ? headers.indexOf(mapping.name) : -1;
    const patientIdIdx = mapping.patientId ? headers.indexOf(mapping.patientId) : -1;

    const extraFieldIndices: Array<[string, number]> = [];
    if (mapping.extraFields) {
      for (const [varName, colName] of Object.entries(mapping.extraFields)) {
        const idx = headers.indexOf(colName);
        if (idx !== -1) extraFieldIndices.push([varName, idx]);
      }
    }

    let validCount = 0;
    let skippedCount = 0;
    const errors: Array<{ row: number; message: string }> = [];
    const parsedRecipients: Array<{ phone_e164: string; variables: Record<string, unknown>; patient_id?: string }> = [];
    const seenPhones = new Set<string>();
    const preview: Array<Record<string, string>> = [];

    for (let i = 1; i < rawData.length; i++) {
      const row = rawData[i];
      if (!row || row.length === 0) continue;

      const phone = row[phoneIdx]?.trim();
      if (!phone) {
        skippedCount++;
        continue;
      }

      const normalizedPhone = normalizePhone(phone);

      // Deduplication: last line wins
      if (seenPhones.has(normalizedPhone)) {
        skippedCount++;
        continue;
      }

      seenPhones.add(normalizedPhone);

      const rowData: Record<string, string> = {};
      headers.forEach((h, idx) => {
        rowData[h] = row[idx]?.trim() ?? "";
      });
      preview.push(rowData);
      if (preview.length > 5) preview.pop();

      const variables: Record<string, unknown> = {};
      for (const [varName, idx] of extraFieldIndices) {
        variables[varName] = row[idx]?.trim() ?? "";
      }

      const recipient: { phone_e164: string; variables: Record<string, unknown>; patient_id?: string } = {
        phone_e164: normalizedPhone,
        variables,
      };

      if (patientIdIdx !== -1 && row[patientIdIdx]) {
        recipient.patient_id = row[patientIdIdx].trim();
      }

      if (nameIdx !== -1 && row[nameIdx]) {
        variables["name"] = row[nameIdx].trim();
      }

      parsedRecipients.push(recipient);
      validCount++;
    }

    const csvParsed: CsvParseResult = {
      total_rows: rawData.length - 1,
      valid_rows: validCount,
      skipped_rows: skippedCount,
      columns: headers,
      preview: preview.slice(0, 5),
      errors,
    };

    onParsed(csvParsed, parsedRecipients);
    setShowMapping(false);
  };

  if (isParsing) {
    return (
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-center py-8">
            <div className="text-center space-y-3">
              <Upload className="h-8 w-8 animate-bounce mx-auto text-muted-foreground" />
              <p className="text-sm text-muted-foreground">Processando CSV...</p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (showMapping && mapping) {
    return (
      <Card>
        <CardContent className="pt-6 space-y-4">
          <h3 className="font-semibold">Mapear Colunas</h3>
          <p className="text-sm text-muted-foreground">
            Detectamos as seguintes colunas no seu CSV. Ajuste o mapeamento abaixo:
          </p>

          <div className="space-y-3">
            <div>
              <label htmlFor="phone-col" className="text-sm font-medium">Coluna de Telefone *</label>
              <select
                id="phone-col"
                className="w-full mt-1 px-3 py-2 border rounded-md"
                value={mapping.phone}
                onChange={(e) => setMapping((m) => (m ? { ...m, phone: e.target.value } : m))}
              >
                <option value="">Selecione...</option>
                {rawData[0]?.map((col) => (
                  <option key={col} value={col.trim()}>{col.trim()}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="name-col" className="text-sm font-medium">Coluna de Nome (opcional)</label>
              <select
                id="name-col"
                className="w-full mt-1 px-3 py-2 border rounded-md"
                value={mapping.name ?? ""}
                onChange={(e) => setMapping((m) => (m ? { ...m, name: e.target.value || undefined } : m))}
              >
                <option value="">Nenhuma</option>
                {rawData[0]?.map((col) => (
                  <option key={`name-${col}`} value={col.trim()}>{col.trim()}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="patient-id-col" className="text-sm font-medium">Coluna ID Paciente (opcional)</label>
              <select
                id="patient-id-col"
                className="w-full mt-1 px-3 py-2 border rounded-md"
                value={mapping.patientId ?? ""}
                onChange={(e) => setMapping((m) => (m ? { ...m, patientId: e.target.value || undefined } : m))}
              >
                <option value="">Nenhuma</option>
                {rawData[0]?.map((col) => (
                  <option key={`pid-${col}`} value={col.trim()}>{col.trim()}</option>
                ))}
              </select>
            </div>
          </div>

          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              <strong>Regra de deduplicação:</strong> se houver telefones repetidos, a última ocorrência no CSV vence.
            </AlertDescription>
          </Alert>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowMapping(false)}>
              Cancelar
            </Button>
            <Button onClick={handleMappingConfirm}>Confirmar Mapeamento</Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (csvParsed && recipients && recipients.length > 0) {
    return (
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-semibold">{fileName}</h3>
              <p className="text-sm text-muted-foreground">
                {csvParsed.total_rows} linhas | {csvParsed.valid_rows} válidas | {csvParsed.skipped_rows} puladas
              </p>
            </div>
            <CheckCircle className="h-5 w-5 text-green-600" />
          </div>

          <div className="space-y-2">
            <Badge variant="outline">{csvParsed.valid_rows} destinatários prontos</Badge>
            {csvParsed.errors.length > 0 && (
              <Badge variant="destructive">{csvParsed.errors.length} erros</Badge>
            )}
          </div>

          <div className="mt-4">
            <h4 className="text-sm font-medium mb-2">Pré-visualização ({csvParsed.preview.length} de {csvParsed.valid_rows})</h4>
            <Table>
              <TableHeader>
                <TableRow>
                  {csvParsed.columns.slice(0, 5).map((col) => (
                    <TableHead key={col} className="text-xs">
                      {col}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {csvParsed.preview.map((row, i) => (
                  <TableRow key={`preview-${i}`}>
                    {csvParsed.columns.slice(0, 5).map((col) => (
                      <TableCell key={col} className="text-xs">
                        {row[col] ?? "-"}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card
      className="border-dashed cursor-pointer hover:border-muted-foreground transition-colors"
      onClick={() => fileInputRef.current?.click()}
    >
      <CardContent className="pt-6">
        <div className="flex flex-col items-center justify-center py-8">
          <Upload className="h-12 w-12 text-muted-foreground mb-4" />
          <h3 className="font-semibold mb-1">Clique para fazer upload</h3>
          <p className="text-sm text-muted-foreground text-center">
            ou arraste e solte seu arquivo CSV aqui
          </p>
          <p className="text-xs text-muted-foreground mt-2">
            Máximo: {MAX_CSV_ROWS.toLocaleString()} linhas • Formato: .csv
          </p>
        </div>
        <input
          type="file"
          ref={fileInputRef}
          className="hidden"
          accept=".csv,text/csv"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFileSelect(file);
          }}
        />
      </CardContent>
    </Card>
  );
}
