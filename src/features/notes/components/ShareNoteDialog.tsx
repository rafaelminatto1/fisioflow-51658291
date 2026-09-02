import React, { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { NoteAccessRole, NotePermissionRecord, ShareSubjectType } from '@/types/notes';

const SHAREABLE_ROLES = [
  { value: 'admin', label: 'Administrador' },
  { value: 'gestor', label: 'Gestor' },
  { value: 'fisioterapeuta', label: 'Fisioterapeuta' },
  { value: 'estagiario', label: 'Estagiário' },
  { value: 'recepcionista', label: 'Recepcionista' },
  { value: 'educador_fisico', label: 'Educador Físico' },
  { value: 'financeiro', label: 'Financeiro' },
] as const;

interface UserOption {
  id: string;
  full_name?: string;
  disabled?: boolean;
}

interface ShareNoteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isClinical: boolean;
  users: UserOption[];
  permissions?: NotePermissionRecord[];
  isGranting?: boolean;
  isRevoking?: boolean;
  onGrantPermission: (params: {
    subjectType: ShareSubjectType;
    subjectId: string;
    accessRole: NoteAccessRole;
  }) => void;
  onRevokePermission: (permissionId: string) => void;
}

export function ShareNoteDialog({
  open,
  onOpenChange,
  isClinical,
  users,
  permissions = [],
  isGranting = false,
  isRevoking = false,
  onGrantPermission,
  onRevokePermission,
}: ShareNoteDialogProps) {
  const [shareSubjectType, setShareSubjectType] = useState<ShareSubjectType>('user');
  const [memberId, setMemberId] = useState('');
  const [permission, setPermission] = useState<NoteAccessRole>('editor');

  const permissionSubjectName = (item: NotePermissionRecord) => {
    if (item.subjectType === 'user') {
      const match = users.find((user) => user.id === item.subjectId);
      return match?.full_name || 'Pessoa na equipe';
    }
    if (item.subjectType === 'role') {
      const match = SHAREABLE_ROLES.find((role) => role.value === item.subjectId);
      return match?.label || item.subjectId;
    }
    return 'Toda a equipe';
  };

  const handleShare = () => {
    onGrantPermission({
      subjectType: shareSubjectType,
      subjectId: shareSubjectType === 'organization' ? 'all' : memberId,
      accessRole: permission,
    });
    setMemberId('');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Compartilhar nota</DialogTitle>
          <DialogDescription>
            Defina quem pode acessar e o nível de permissão. Notas clínicas nunca podem ser
            abertas para toda a equipe.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label>Compartilhar com</Label>
            <Select
              value={shareSubjectType}
              onValueChange={(value) => {
                setShareSubjectType(value as ShareSubjectType);
                setMemberId('');
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="user">Uma pessoa</SelectItem>
                <SelectItem value="role">Um cargo da equipe</SelectItem>
                {!isClinical ? (
                  <SelectItem value="organization">Toda a equipe</SelectItem>
                ) : null}
              </SelectContent>
            </Select>
          </div>
          {shareSubjectType === 'user' ? (
            <div className="space-y-2">
              <Label>Membro da equipe</Label>
              <Select value={memberId} onValueChange={setMemberId}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione uma pessoa" />
                </SelectTrigger>
                <SelectContent>
                  {users
                    .filter((user) => !user.disabled)
                    .map((user) => (
                      <SelectItem key={user.id} value={user.id}>
                        {user.full_name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}
          {shareSubjectType === 'role' ? (
            <div className="space-y-2">
              <Label>Cargo da equipe</Label>
              <Select value={memberId} onValueChange={setMemberId}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione um cargo" />
                </SelectTrigger>
                <SelectContent>
                  {SHAREABLE_ROLES.map((role) => (
                    <SelectItem key={role.value} value={role.value}>
                      {role.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}
          {shareSubjectType === 'organization' ? (
            <div className="flex gap-3 rounded-md border border-amber-500/30 bg-amber-500/5 p-3 text-sm text-muted-foreground">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-amber-600" />
              <p>
                Todos os membros ativos da clínica poderão acessar esta nota com a permissão
                escolhida.
              </p>
            </div>
          ) : null}
          <div className="space-y-2">
            <Label>Permissão</Label>
            <Select
              value={permission}
              onValueChange={(value) => setPermission(value as NoteAccessRole)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="viewer">Pode visualizar</SelectItem>
                <SelectItem value="commenter">Pode comentar</SelectItem>
                <SelectItem value="editor">Pode editar</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {permissions.length ? (
            <div className="space-y-2 border-t border-border pt-4">
              <Label>Acesso atual</Label>
              {permissions.map((item) => (
                <div className="flex items-center justify-between gap-3 text-sm" key={item.id}>
                  <span className="min-w-0 truncate">
                    <strong>{permissionSubjectName(item)}</strong> ·{' '}
                    {item.accessRole === 'editor'
                      ? 'Pode editar'
                      : item.accessRole === 'commenter'
                        ? 'Pode comentar'
                        : 'Pode visualizar'}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive"
                    disabled={isRevoking}
                    onClick={() => onRevokePermission(item.id)}
                  >
                    Remover
                  </Button>
                </div>
              ))}
            </div>
          ) : null}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            disabled={
              (shareSubjectType !== 'organization' && !memberId) || isGranting
            }
            onClick={handleShare}
          >
            {isGranting ? 'Compartilhando...' : 'Compartilhar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
