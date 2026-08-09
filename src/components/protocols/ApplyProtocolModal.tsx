import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { PatientCombobox } from '@/components/ui/patient-combobox';
import { useActivePatients } from '@/hooks/patients/usePatients';
import { ExerciseProtocol } from '@/hooks/useExerciseProtocols';
import { patientProtocolsApi } from '@/api/v2';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { fisioLogger as logger } from '@/lib/errors/logger';
import { Loader2, Check } from 'lucide-react';

interface ApplyProtocolModalProps {
  protocol: ExerciseProtocol;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ApplyProtocolModal({ protocol, open, onOpenChange }: ApplyProtocolModalProps) {
  const [selectedPatientId, setSelectedPatientId] = useState<string>('');
  const [isApplying, setIsApplying] = useState(false);
  const queryClient = useQueryClient();
  const { data: patients = [], isLoading: isLoadingPatients } = useActivePatients();

  const handleApply = async () => {
    if (!selectedPatientId) {
      toast.error('Selecione um paciente');
      return;
    }

    setIsApplying(true);
    try {
      await patientProtocolsApi.create(selectedPatientId, { protocolId: protocol.id });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['patient-protocols', selectedPatientId] }),
        queryClient.invalidateQueries({ queryKey: ['protocol-operations', protocol.id] }),
      ]);

      toast.success(`Protocolo ${protocol.name} aplicado com sucesso!`);
      setSelectedPatientId('');
      onOpenChange(false);
    } catch (error) {
      logger.error('Error applying protocol to patient', error, 'ApplyProtocolModal');
      toast.error('Erro ao aplicar protocolo');
    } finally {
      setIsApplying(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Aplicar Protocolo a Paciente</DialogTitle>
          <DialogDescription>
            Vincule o protocolo <strong>{protocol.name}</strong> a um paciente para iniciar o
            acompanhamento.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-4">
          <div className="space-y-2">
            <label htmlFor="patient" className="text-sm font-medium">
              Selecione o Paciente
            </label>
            <PatientCombobox
              patients={patients}
              value={selectedPatientId}
              onValueChange={setSelectedPatientId}
              disabled={isLoadingPatients || isApplying}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isApplying}>
            Cancelar
          </Button>
          <Button onClick={handleApply} disabled={!selectedPatientId || isApplying}>
            {isApplying ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Aplicando...
              </>
            ) : (
              <>
                <Check className="mr-2 h-4 w-4" />
                Confirmar Aplicação
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
