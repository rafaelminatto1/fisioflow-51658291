import { useState } from "react";
import { Plus, Trash2, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface Recipient {
  phone_e164: string;
  variables: Record<string, unknown>;
  patient_id?: string;
}

interface Step3ManualListProps {
  recipients: Recipient[];
  onChange: (recipients: Recipient[]) => void;
}

export function Step3ManualList({ recipients, onChange }: Step3ManualListProps) {
  const [phoneInput, setPhoneInput] = useState("");
  const [nameInput, setNameInput] = useState("");

  const normalizePhone = (raw: string): string => {
    const digits = raw.replace(/\D/g, "");
    if (digits.length >= 12 && digits.startsWith("55")) return "+" + digits;
    if (digits.length >= 10) return "+55" + digits;
    if (digits.length === 9) return "+55" + digits;
    return "+" + digits;
  };

  const handleAdd = () => {
    const phone = phoneInput.trim();
    if (!phone) return;

    const normalizedPhone = normalizePhone(phone);
    const newRecipient: Recipient = {
      phone_e164: normalizedPhone,
      variables: nameInput.trim() ? { name: nameInput.trim() } : {},
    };

    onChange([...recipients, newRecipient]);
    setPhoneInput("");
    setNameInput("");
  };

  const handleRemove = (index: number) => {
    const updated = [...recipients];
    updated.splice(index, 1);
    onChange(updated);
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const pasted = e.clipboardData.getData("text");
    const lines = pasted.split(/\n|\r/).filter((l) => l.trim());
    const newRecipients: Recipient[] = [];

    for (const line of lines) {
      const parts = line.split(/[,\t]/).map((p) => p.trim()).filter(Boolean);
      if (parts.length === 0) continue;

      const phone = parts[0];
      const name = parts[1] ?? "";
      const normalizedPhone = normalizePhone(phone);

      newRecipients.push({
        phone_e164: normalizedPhone,
        variables: name ? { name } : {},
      });
    }

    if (newRecipients.length > 0) {
      onChange([...recipients, ...newRecipients]);
      e.preventDefault();
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="pt-6">
          <div className="flex gap-3 items-end">
            <div className="flex-1">
              <Label>Telefone (WhatsApp)</Label>
              <Input
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="+55 11 99999-9999"
              />
            </div>
            <div className="flex-1">
              <Label>Nome (opcional)</Label>
              <Input
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Nome do paciente"
              />
            </div>
            <Button onClick={handleAdd} disabled={!phoneInput.trim()}>
              <Plus className="h-4 w-4 mr-1" />
              Adicionar
            </Button>
          </div>
        </CardContent>
      </Card>

      <div>
        <Label>Ou cole múltiplos (um por linha): telefone, nome</Label>
        <textarea
          placeholder="+5511999999999, João%0A+5511888888888, Maria"
          className="w-full h-24 p-3 border rounded-md resize-y"
          onPaste={handlePaste}
        />
      </div>

      {recipients.length > 0 && (
        <Card>
          <CardContent className="pt-6">
            <h3 className="font-semibold mb-2">{recipients.length} destinatários</h3>
            <div className="space-y-2">
                {recipients.map((r, i) => (
                  <div key={r.phone_e164} className="flex items-center justify-between p-2 border rounded">
                  <div>
                    <p className="font-medium">{r.variables.name ?? "—"}</p>
                    <p className="text-sm text-muted-foreground">{r.phone_e164}</p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleRemove(i)}
                  >
                    <Trash2 className="h-4 w-4 text-red-500" />
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {recipients.length > 0 && (
        <Alert>
          <AlertDescription>
            <Check className="h-4 w-4 inline mr-1" />
            {recipients.length} destino(s) pronto(s) para envio.
            <strong> Atenção LGPD:</strong> verificaremos consentimento antes do envio.
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
