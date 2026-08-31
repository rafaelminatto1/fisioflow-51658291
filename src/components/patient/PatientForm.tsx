import React, { useState, forwardRef } from "react";
import { useForm, Controller } from "react-hook-form";
import type { FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { format } from "date-fns";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  User,
  Phone,
  Mail,
  MapPin,
  Activity,
  HeartPulse,
  Shield,
  Briefcase,
  BadgeCheck,
} from "lucide-react";
import { PatientFormSchema, type PatientFormData } from "@/schemas/patient";
import { formatCPF, formatPhoneInput, formatCEP } from "@/utils/formatInputs";
import type {
  Patient,
  PatientCreateInput,
  PatientUpdateInput,
} from "@/hooks/patients/usePatientCrud/index";
import { MagicTextarea } from "@/components/ai/MagicTextarea";
import { BrasilService } from "@/services/brasilApi";
import { toast } from "sonner";
import { MultiSelect } from "@/components/ui/multi-select";
import { usePartnerships } from "@/hooks/usePartnerships";
import {
  PATIENT_CARE_PROFILE_OPTIONS,
  PATIENT_ORIGIN_OPTIONS,
  PATIENT_PAYER_MODEL_OPTIONS,
  PATIENT_THERAPY_FOCUS_OPTIONS,
} from "@/lib/constants/patient-directory";
import { PATHOLOGY_OPTIONS } from "@/lib/constants/pathologies";
import { SmartDatePicker } from "@/components/ui/smart-date-picker";

// ============================================================================================
// COMPONENT
// ============================================================================================

interface PatientFormProps {
  patient?: Patient;
  onSubmit?: (data: PatientCreateInput | PatientUpdateInput) => void | Promise<void>;
  isLoading?: boolean;
  submitLabel?: string;
  organizationId: string;
  hideActions?: boolean;
  onCancel?: () => void;
  intent?: "create" | "update";
}

export const PatientForm = forwardRef<HTMLFormElement, PatientFormProps>(
  (
    {
      patient,
      onSubmit,
      isLoading = false,
      submitLabel = "Salvar",
      organizationId,
      hideActions = false,
      intent = "create",
      onCancel: _onCancel,
    },
    ref,
  ) => {
    const [activeTab, setActiveTab] = useState<"basic" | "medical" | "address" | "additional">(
      "basic",
    );

    const form = useForm<PatientFormData>({
      resolver: zodResolver(PatientFormSchema),
      defaultValues: {
        full_name: patient?.full_name || patient?.name || "",
        email: patient?.email || "",
        phone: patient?.phone || "",
        cpf: patient?.cpf || "",
        birth_date: patient?.birth_date || "",
        gender: patient?.gender || "masculino",
        address: patient?.address || "",
        city: patient?.city || "",
        state: patient?.state || "",
        zip_code: patient?.zip_code || "",
        emergency_contact: patient?.emergency_contact || "",
        emergency_contact_relationship: patient?.emergency_contact_relationship || "",
        emergency_phone: patient?.emergency_phone || "",
        medical_history: patient?.medical_history || "",
        main_condition: patient?.main_condition || "",
        allergies: patient?.allergies || "",
        medications: patient?.medications || "",
        weight_kg: patient?.weight_kg || undefined,
        height_cm: patient?.height_cm || undefined,
        blood_type: patient?.blood_type || "",
        marital_status: patient?.marital_status || "",
        profession: patient?.profession || "",
        education_level: patient?.education_level || "",
        health_insurance: patient?.health_insurance || "",
        insurance_number: patient?.insurance_number || "",
        origin: patient?.origin || "",
        referred_by: patient?.referred_by || "",
        care_profiles: patient?.care_profiles || [],
        sports_practiced: patient?.sports_practiced || [],
        therapy_focuses: patient?.therapy_focuses || [],
        payer_model: patient?.payer_model || "",
        partner_company_name: patient?.partner_company_name || "",
        partnership_id: (patient as any)?.partnership_id || (patient as any)?.partnershipId || "",
        partnership_role: (patient as any)?.partnership_role || (patient as any)?.partnershipRole || "aluno_cliente",
        session_value: (patient as any)?.session_value ?? (patient as any)?.sessionValue ?? 160.00,
        observations: patient?.observations || "",
        status: (patient?.status as any) || "Inicial",
      },
    });

    const { partnerships } = usePartnerships();

    const {
      register,
      handleSubmit,
      watch,
      setValue,
      formState: { errors },
    } = form;

    const watchedBirthDate = watch("birth_date");
    const watchedCpf = watch("cpf");
    const watchedPhone = watch("phone");
    const watchedPayerModel = watch("payer_model");
    const watchedZipCode = watch("zip_code");

    // handlers
    const handleCpfChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      setValue("cpf", formatCPF(e.target.value));
    };

    const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      setValue("phone", formatPhoneInput(e.target.value));
    };

    const handleZipCodeChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const value = formatCEP(e.target.value);
      setValue("zip_code", value);

      if (value.length === 9) {
        try {
          const data = await BrasilService.getCep(value.replace(/\D/g, ""));
          if (data) {
            setValue("address", data.street || "");
            setValue("city", data.city || "");
            setValue("state", data.state || "");
          }
        } catch (err) {
          console.error("Erro ao buscar CEP:", err);
        }
      }
    };

    const onFormSubmit = async (data: PatientFormData) => {
      try {
        console.log("[PatientForm] onFormSubmit called with data:", data);

        const submitData: PatientCreateInput | PatientUpdateInput = {
          ...data,
          status: (data.status as any) || (patient?.status as any) || "Inicial",
          organization_id: organizationId,
        };

        if (!submitData.full_name) {
          toast.error("Nome é obrigatório");
          return;
        }

        console.info("[PatientForm] Submit payload ready", {
          full_name: submitData.full_name,
          organization_id: submitData.organization_id,
        });

        // Remove organization_id if it exists since it might not be in the update type
        if (intent === "update" && "organization_id" in submitData) {
          delete (submitData as any).organization_id;
        }

        if (onSubmit) {
          console.log("[PatientForm] Calling onSubmit prop...");
          await onSubmit(submitData as any);
          console.log("[PatientForm] onSubmit completed");
        } else {
          // Native submission logic for React Router actions
          const formData = new FormData();
          formData.append("intent", intent);
          if (patient?.id) formData.append("id", patient.id);
          formData.append("data", JSON.stringify(submitData));

          // This relies on the parent component triggering requestSubmit()
          // which is already handled via handleExternalSubmit in Modals
          // and for direct form submission we need to ensure the values are in the form

          const dataInput = (ref as any)?.current?.querySelector('input[name="data"]');
          if (dataInput) {
            dataInput.value = JSON.stringify(submitData);
          }
        }
      } catch (error) {
        console.error("[PatientForm] Submit Error:", error);
        toast.error("Erro ao salvar paciente. Tente novamente.");
      }
    };

    const onFormInvalid = (formErrors: FieldErrors<PatientFormData>) => {
      const firstField = Object.keys(formErrors)[0] as keyof PatientFormData | undefined;

      // Mapeamento de campos para abas para garantir que o usuário veja o erro
      if (firstField) {
        const basicFields: Array<keyof PatientFormData> = [
          "full_name",
          "email",
          "phone",
          "cpf",
          "birth_date",
          "gender",
          "status",
        ];
        const medicalFields: Array<keyof PatientFormData> = [
          "medical_history",
          "main_condition",
          "allergies",
          "medications",
          "weight_kg",
          "height_cm",
          "blood_type",
        ];
        const addressFields: Array<keyof PatientFormData> = [
          "address",
          "city",
          "state",
          "zip_code",
        ];

        if (basicFields.includes(firstField)) {
          setActiveTab("basic");
        } else if (medicalFields.includes(firstField)) {
          setActiveTab("medical");
        } else if (addressFields.includes(firstField)) {
          setActiveTab("address");
        } else {
          setActiveTab("additional");
        }
      }

      let firstMsg = "Verifique os campos obrigatórios.";
      if (firstField && formErrors[firstField]) {
        const error = formErrors[firstField];
        if (error && typeof error === "object" && "message" in error) {
          firstMsg = String(error.message);
        }
      }

      console.error("[PatientForm] Validation blocked submit", {
        firstField,
        firstMessage: firstMsg,
        fields: Object.keys(formErrors),
      });

      toast.error(
        `Verifique o campo: ${String(firstField || "do formulário")} - ${String(firstMsg)}`,
        {
          description: "Corrija os erros destacados para continuar.",
        },
      );
    };

    return (
      <form
        ref={ref}
        method="post"
        onSubmit={handleSubmit(onFormSubmit, onFormInvalid)}
        className="space-y-6"
        data-testid="patient-form"
      >
        <input type="hidden" name="intent" value={intent} />
        {patient?.id && <input type="hidden" name="id" value={patient.id} />}
        <input type="hidden" name="data" />
        <Tabs
          value={activeTab}
          onValueChange={(value) => setActiveTab(value as typeof activeTab)}
          className="w-full"
        >
          <TabsList className="grid w-full grid-cols-2 sm:grid-cols-4 overflow-x-auto -mx-1 px-1 scrollbar-hide">
            <TabsTrigger value="basic">
              <User className="w-4 h-4 mr-2" />
              Básico
            </TabsTrigger>
            <TabsTrigger value="medical">
              <Activity className="w-4 h-4 mr-2" />
              Médico
            </TabsTrigger>
            <TabsTrigger value="address">
              <MapPin className="w-4 h-4 mr-2" />
              Endereço
            </TabsTrigger>
            <TabsTrigger value="additional">
              <Briefcase className="w-4 h-4 mr-2" />
              Adicional
            </TabsTrigger>
          </TabsList>

          {/* Basic Information Tab */}
          <TabsContent value="basic" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <User className="w-5 h-5 text-primary" />
                  Informações Pessoais
                </CardTitle>
                <CardDescription>Informações básicas do paciente</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Nome */}
                  <div className="space-y-2">
                    <Label htmlFor="full_name">
                      Nome Completo <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="full_name"
                      name="full_name"
                      autoComplete="name"
                      data-testid="patient-name"
                      placeholder="Nome completo do paciente"
                      {...register("full_name")}
                    />
                    {errors.full_name && (
                      <p className="text-sm text-destructive">{errors.full_name.message}</p>
                    )}
                  </div>

                  {/* Data de Nascimento */}
                  <div className="space-y-2">
                    <Label htmlFor="birth_date">
                      Data de Nascimento{" "}
                      <span className="text-slate-400 font-light">(Opcional)</span>
                    </Label>
                    <SmartDatePicker
                      id="birth_date"
                      name="birth_date"
                      date={watchedBirthDate ? new Date(watchedBirthDate) : undefined}
                      onChange={(date) => {
                        if (date) {
                          setValue("birth_date", format(date, "yyyy-MM-dd"), {
                            shouldValidate: true,
                          });
                        } else {
                          setValue("birth_date", "", { shouldValidate: true });
                        }
                      }}
                      placeholder="Selecione ou digite..."
                      fromYear={1920}
                    />
                    {errors.birth_date && (
                      <p className="text-sm text-destructive">{errors.birth_date.message}</p>
                    )}
                  </div>

                  {/* CPF */}
                  <div className="space-y-2">
                    <Label htmlFor="cpf">CPF</Label>
                    <Input
                      id="cpf"
                      name="cpf"
                      autoComplete="off"
                      data-testid="patient-cpf"
                      value={watchedCpf || ""}
                      onChange={handleCpfChange}
                      onBlur={() =>
                        setValue("cpf", watchedCpf || "", {
                          shouldValidate: true,
                        })
                      }
                      placeholder="000.000.000-00"
                      maxLength={14}
                    />
                    {errors.cpf && <p className="text-sm text-destructive">{errors.cpf.message}</p>}
                  </div>

                  {/* Gênero */}
                  <div className="space-y-2">
                    <Label htmlFor="gender">Gênero</Label>
                    <Controller
                      name="gender"
                      control={form.control}
                      render={({ field }) => (
                        <Select onValueChange={field.onChange} value={field.value}>
                          <SelectTrigger id="gender" name="gender" aria-label="Gênero">
                            <SelectValue placeholder="Selecione o gênero" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="masculino">Masculino</SelectItem>
                            <SelectItem value="feminino">Feminino</SelectItem>
                            <SelectItem value="outro">Outro</SelectItem>
                          </SelectContent>
                        </Select>
                      )}
                    />
                    {errors.gender && (
                      <p className="text-sm text-destructive">{errors.gender.message}</p>
                    )}
                  </div>

                  {/* E-mail */}
                  <div className="space-y-2">
                    <Label htmlFor="email">E-mail</Label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="email"
                        name="email"
                        autoComplete="email"
                        type="email"
                        className="pl-9"
                        placeholder="exemplo@email.com"
                        {...register("email")}
                      />
                    </div>
                    {errors.email && (
                      <p className="text-sm text-destructive">{errors.email.message}</p>
                    )}
                  </div>

                  {/* Telefone */}
                  <div className="space-y-2">
                    <Label htmlFor="phone">Telefone</Label>
                    <div className="relative">
                      <Phone className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="phone"
                        name="phone"
                        autoComplete="tel"
                        className="pl-9"
                        placeholder="(00) 00000-0000"
                        value={watchedPhone || ""}
                        onChange={handlePhoneChange}
                      />
                    </div>
                    {errors.phone && (
                      <p className="text-sm text-destructive">{errors.phone.message}</p>
                    )}
                  </div>

                  {/* Status */}
                  <div className="space-y-2">
                    <Label htmlFor="status">Status do Paciente</Label>
                    <Controller
                      name="status"
                      control={form.control}
                      render={({ field }) => (
                        <Select onValueChange={field.onChange} value={field.value}>
                          <SelectTrigger id="status">
                            <SelectValue placeholder="Selecione o status" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Inicial">Inicial</SelectItem>
                            <SelectItem value="Em Tratamento">Em Tratamento</SelectItem>
                            <SelectItem value="Recuperação">Recuperação</SelectItem>
                            <SelectItem value="Concluído">Concluído</SelectItem>
                            <SelectItem value="Alta">Alta</SelectItem>
                            <SelectItem value="Arquivado">Arquivado</SelectItem>
                          </SelectContent>
                        </Select>
                      )}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Medical Information Tab */}
          <TabsContent value="medical" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <HeartPulse className="w-5 h-5 text-primary" />
                  Histórico Clínico
                </CardTitle>
                <CardDescription>Principais queixas e condições de saúde</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="main_condition">Queixa Principal / Condição</Label>
                    <Controller
                      name="main_condition"
                      control={form.control}
                      render={({ field }) => (
                        <MultiSelect
                          options={PATHOLOGY_OPTIONS}
                          selected={
                            field.value
                              ? field.value
                                  .split(",")
                                  .map((s) => s.trim())
                                  .filter(Boolean)
                              : []
                          }
                          onChange={(vals) => field.onChange(vals.join(", "))}
                          placeholder="Pesquisar, selecionar ou digitar patologias..."
                          allowCustom={true}
                        />
                      )}
                    />
                    {errors.main_condition && (
                      <p className="text-sm text-destructive">{errors.main_condition.message}</p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="medical_history">Histórico Médico</Label>
                    <MagicTextarea
                      id="medical_history"
                      placeholder="Descreva o histórico de saúde, cirurgias anteriores, etc."
                      value={watch("medical_history") || ""}
                      onValueChange={(val: string) => setValue("medical_history", val)}
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="allergies">Alergias</Label>
                      <Input
                        id="allergies"
                        placeholder="Medicamentos, alimentos, etc."
                        {...register("allergies")}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="medications">Medicamentos em Uso</Label>
                      <Input
                        id="medications"
                        placeholder="Liste os medicamentos atuais"
                        {...register("medications")}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                    <div className="space-y-2">
                      <Label htmlFor="weight_kg">Peso (kg)</Label>
                      <Input
                        id="weight_kg"
                        type="number"
                        step="0.1"
                        placeholder="00.0"
                        {...register("weight_kg", { valueAsNumber: true })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="height_cm">Altura (cm)</Label>
                      <Input
                        id="height_cm"
                        type="number"
                        placeholder="000"
                        {...register("height_cm", { valueAsNumber: true })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="blood_type">Tipo Sanguíneo</Label>
                      <Controller
                        name="blood_type"
                        control={form.control}
                        render={({ field }) => (
                          <Select onValueChange={field.onChange} value={field.value}>
                            <SelectTrigger id="blood_type">
                              <SelectValue placeholder="Selecione" />
                            </SelectTrigger>
                            <SelectContent>
                              {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((type) => (
                                <SelectItem key={type} value={type}>
                                  {type}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                      />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Address Tab */}
          <TabsContent value="address" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-primary" />
                  Endereço e Contato
                </CardTitle>
                <CardDescription>Onde o paciente reside e contatos de emergência</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="zip_code">CEP</Label>
                    <Input
                      id="zip_code"
                      placeholder="00000-000"
                      value={watchedZipCode || ""}
                      onChange={handleZipCodeChange}
                      maxLength={9}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="address">Logradouro / Rua</Label>
                    <Input id="address" placeholder="Rua, Avenida..." {...register("address")} />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="city">Cidade</Label>
                    <Input id="city" placeholder="Cidade" {...register("city")} />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="state">Estado (UF)</Label>
                    <Input id="state" placeholder="Estado" maxLength={2} {...register("state")} />
                  </div>
                </div>

                <div className="border-t pt-4 mt-2">
                  <h4 className="text-sm font-bold mb-4">Contato de Emergência</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="emergency_contact">Nome do Contato</Label>
                      <Input
                        id="emergency_contact"
                        placeholder="Nome do responsável"
                        {...register("emergency_contact")}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="emergency_phone">Telefone de Emergência</Label>
                      <Input
                        id="emergency_phone"
                        placeholder="(00) 00000-0000"
                        {...register("emergency_phone")}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="emergency_contact_relationship">Parentesco / Relação</Label>
                      <Input
                        id="emergency_contact_relationship"
                        placeholder="Ex: Cônjuge, Filho, Amigo"
                        {...register("emergency_contact_relationship")}
                      />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Additional Information Tab */}
          <TabsContent value="additional" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Shield className="w-5 h-5 text-primary" />
                  Informações Complementares
                </CardTitle>
                <CardDescription>Seguro saúde, ocupação e observações internas</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="origin">Origem do Paciente</Label>
                    <Controller
                      name="origin"
                      control={form.control}
                      render={({ field }) => (
                        <Select onValueChange={field.onChange} value={field.value || ""}>
                          <SelectTrigger id="origin">
                            <SelectValue placeholder="Selecione a origem" />
                          </SelectTrigger>
                          <SelectContent>
                            {PATIENT_ORIGIN_OPTIONS.map((option) => (
                              <SelectItem key={option.value} value={option.value}>
                                {option.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="referred_by">Indicação / Referência</Label>
                    <Input
                      id="referred_by"
                      placeholder="Nome do parceiro, médico ou indicação"
                      {...register("referred_by")}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="health_insurance">Convênio / Seguro Saúde</Label>
                    <Input
                      id="health_insurance"
                      placeholder="Nome da operadora"
                      {...register("health_insurance")}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="insurance_number">Número da Carteirinha</Label>
                    <Input
                      id="insurance_number"
                      placeholder="0000000000000"
                      {...register("insurance_number")}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="profession">Profissão / Ocupação</Label>
                    <Input
                      id="profession"
                      placeholder="Ex: Engenheiro, Professor"
                      {...register("profession")}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="education_level">Escolaridade</Label>
                    <Input
                      id="education_level"
                      placeholder="Ex: Ensino Superior"
                      {...register("education_level")}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="payer_model">Modelo de Pagamento</Label>
                    <Controller
                      name="payer_model"
                      control={form.control}
                      render={({ field }) => (
                        <Select onValueChange={field.onChange} value={field.value || ""}>
                          <SelectTrigger id="payer_model">
                            <SelectValue placeholder="Selecione o modelo" />
                          </SelectTrigger>
                          <SelectContent>
                            {PATIENT_PAYER_MODEL_OPTIONS.map((option) => (
                              <SelectItem key={option.value} value={option.value}>
                                {option.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="session_value">Valor por Sessão Avulsa (R$)</Label>
                    <Input
                      id="session_value"
                      type="number"
                      step="0.01"
                      placeholder="160.00"
                      {...register("session_value", { valueAsNumber: true })}
                    />
                  </div>
                </div>

                {watchedPayerModel === "parceria" && (
                  <div className="p-4 rounded-2xl bg-primary/5 border border-primary/20 space-y-4">
                    <div className="flex items-center gap-2">
                      <BadgeCheck className="h-4 w-4 text-primary" />
                      <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        Configuração da Parceria & Sub-etiqueta
                      </h4>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="partnership_id">Selecione a Parceria</Label>
                        <Controller
                          name="partnership_id"
                          control={form.control}
                          render={({ field }) => (
                            <Select
                              value={field.value || ""}
                              onValueChange={(val) => {
                                field.onChange(val);
                                const selected = partnerships.find((p) => p.id === val);
                                if (selected) {
                                  setValue("partner_company_name", selected.name);
                                  const currentRole = form.getValues("partnership_role") || "aluno_cliente";
                                  if (currentRole === "professor") {
                                    setValue("session_value", selected.professorPays ? selected.professorSessionFee : 0);
                                  } else {
                                    setValue("session_value", selected.studentSessionFee);
                                  }
                                }
                              }}
                            >
                              <SelectTrigger id="partnership_id">
                                <SelectValue placeholder="Selecione uma parceria cadastrada" />
                              </SelectTrigger>
                              <SelectContent>
                                {partnerships.map((p) => (
                                  <SelectItem key={p.id} value={p.id}>
                                    {p.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          )}
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="partner_company_name">Nome da Parceria (Manual/Exibição)</Label>
                        <Input
                          id="partner_company_name"
                          placeholder="Nome da parceria"
                          {...register("partner_company_name")}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="partnership_role">Sub-etiqueta (Papel na Parceria)</Label>
                        <Controller
                          name="partnership_role"
                          control={form.control}
                          render={({ field }) => (
                            <Select
                              value={field.value || "aluno_cliente"}
                              onValueChange={(val) => {
                                field.onChange(val);
                                const partId = form.getValues("partnership_id");
                                const selected = partnerships.find((p) => p.id === partId);
                                if (selected) {
                                  if (val === "professor") {
                                    setValue("session_value", selected.professorPays ? selected.professorSessionFee : 0);
                                  } else {
                                    setValue("session_value", selected.studentSessionFee);
                                  }
                                } else if (val === "professor") {
                                  setValue("session_value", 0);
                                } else {
                                  setValue("session_value", 160.00);
                                }
                              }}
                            >
                              <SelectTrigger id="partnership_role">
                                <SelectValue placeholder="Selecione a sub-etiqueta" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="aluno_cliente">Aluno / Cliente (Paga Sessão)</SelectItem>
                                <SelectItem value="professor">Professor / Colaborador (Gratuito/Especial)</SelectItem>
                              </SelectContent>
                            </Select>
                          )}
                        />
                      </div>

                      <div className="flex items-center">
                        {watch("partnership_role") === "professor" ? (
                          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 text-xs font-bold text-amber-700 dark:text-amber-400">
                            🏷️ Sub-etiqueta: Professor / Colaborador
                            <p className="text-[10px] font-normal text-amber-600 dark:text-amber-400 mt-0.5">
                              Sessão configurada para R$ {watch("session_value") ?? 0},00.
                            </p>
                          </div>
                        ) : (
                          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                            🏷️ Sub-etiqueta: Aluno / Cliente
                            <p className="text-[10px] font-normal text-emerald-600 dark:text-emerald-400 mt-0.5">
                              Sessão avulsa configurada para R$ {watch("session_value") ?? 160},00.
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="care_profiles">Perfil assistencial</Label>
                    <Controller
                      name="care_profiles"
                      control={form.control}
                      render={({ field }) => (
                        <MultiSelect
                          options={PATIENT_CARE_PROFILE_OPTIONS.map((option) => ({
                            value: option.value,
                            label: option.label,
                          }))}
                          selected={field.value || []}
                          onChange={field.onChange}
                          placeholder="Selecione os perfis assistenciais"
                          allowCustom={false}
                        />
                      )}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="therapy_focuses">Foco terapêutico</Label>
                    <Controller
                      name="therapy_focuses"
                      control={form.control}
                      render={({ field }) => (
                        <MultiSelect
                          options={PATIENT_THERAPY_FOCUS_OPTIONS.map((option) => ({
                            value: option.value,
                            label: option.label,
                          }))}
                          selected={field.value || []}
                          onChange={field.onChange}
                          placeholder="Selecione as abordagens principais"
                          allowCustom={false}
                        />
                      )}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="sports_practiced">Esportes praticados</Label>
                  <Controller
                    name="sports_practiced"
                    control={form.control}
                    render={({ field }) => (
                      <MultiSelect
                        options={(field.value || []).map((value) => ({
                          value,
                          label: value,
                        }))}
                        selected={field.value || []}
                        onChange={field.onChange}
                        placeholder="Ex: corrida, futebol, crossfit..."
                        allowCustom={true}
                      />
                    )}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="observations">Observações Internas</Label>
                  <MagicTextarea
                    id="observations"
                    placeholder="Anotações importantes sobre o paciente, preferências, etc."
                    value={watch("observations") || ""}
                    onValueChange={(val: string) => setValue("observations", val)}
                  />
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Action Buttons */}
        {!hideActions && (
          <div className="flex items-center justify-end gap-3 pt-4 sticky bottom-0 bg-card pb-4 z-10 border-t border-slate-100 dark:border-slate-800">
            <Button
              type="button"
              variant="ghost"
              className="rounded-xl h-11 px-6 font-bold text-slate-500 hover:bg-slate-100"
              onClick={() => window.history.back()}
              disabled={isLoading}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              className="rounded-xl h-11 px-8 gap-2 bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-xl shadow-slate-900/10 font-bold uppercase tracking-wider transition-all hover:scale-105 active:scale-95"
              disabled={isLoading}
            >
              {isLoading ? (
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  Processando...
                </div>
              ) : (
                <>
                  <BadgeCheck className="w-4 h-4" />
                  {submitLabel}
                </>
              )}
            </Button>
          </div>
        )}
      </form>
    );
  },
);

PatientForm.displayName = "PatientForm";
