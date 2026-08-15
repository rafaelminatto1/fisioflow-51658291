import React, { useState, useRef, useCallback, useEffect } from "react";
import { useDropzone } from "react-dropzone";
import {
  X,
  Check,
  AlertCircle,
  Info,
  ImageIcon,
  Film,
  Image as ImageIconLucide,
  Video,
  Upload,
  Sparkles,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useUploadExerciseVideo } from "@/hooks/useExerciseVideos";
import { toast } from "@/hooks/use-toast";
import {
  VIDEO_CATEGORIES,
  VIDEO_DIFFICULTY,
  BODY_PARTS,
  EQUIPMENT_OPTIONS,
  exerciseVideosService,
  MAX_VIDEO_SIZE,
  ALLOWED_VIDEO_EXTENSIONS,
  ALLOWED_IMAGE_EXTENSIONS,
  VideoCategory,
  VideoDifficulty,
  ExerciseMedia,
} from "@/services/exerciseVideos";

export interface ExerciseMediaUploadProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onSuccess?: (media: ExerciseMedia) => void;
  exerciseId?: string;
  defaultValues?: {
    title?: string;
    category?: string;
    difficulty?: string;
    description?: string;
    bodyParts?: string[];
    equipment?: string[];
  };
}

export type ExerciseVideoUploadProps = ExerciseMediaUploadProps;

export const ExerciseVideoUpload: React.FC<ExerciseMediaUploadProps> = ({
  open = false,
  onOpenChange,
  onSuccess,
  exerciseId,
  defaultValues,
}) => {
  const uploadMutation = useUploadExerciseVideo();

  // Form state
  const [title, setTitle] = useState(defaultValues?.title || "");
  const [description, setDescription] = useState(defaultValues?.description || "");
  const [category, setCategory] = useState(defaultValues?.category || "");
  const [difficulty, setDifficulty] = useState(defaultValues?.difficulty || "");
  const [selectedBodyParts, setSelectedBodyParts] = useState<string[]>(
    defaultValues?.bodyParts || [],
  );
  const [selectedEquipment, setSelectedEquipment] = useState<string[]>(
    defaultValues?.equipment || [],
  );

  // File state
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaType, setMediaType] = useState<"video" | "image">("video");
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [thumbnailPreview, setThumbnailPreview] = useState<string>("");
  const [mediaPreview, setMediaPreview] = useState<string>("");

  // Upload state
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const thumbnailInputRef = useRef<HTMLInputElement>(null);

  // Reset form when dialog opens
  useEffect(() => {
    if (open) {
      setTitle(defaultValues?.title || "");
      setDescription(defaultValues?.description || "");
      setCategory(defaultValues?.category || "");
      setDifficulty(defaultValues?.difficulty || "");
      setSelectedBodyParts(defaultValues?.bodyParts || []);
      setSelectedEquipment(defaultValues?.equipment || []);
      setUploadError(null);
    }
  }, [open, defaultValues]);

  const resetForm = () => {
    setTitle("");
    setDescription("");
    setCategory("");
    setDifficulty("");
    setSelectedBodyParts([]);
    setSelectedEquipment([]);
    setMediaFile(null);
    setThumbnailFile(null);
    setThumbnailPreview("");
    setMediaPreview("");
    setIsUploading(false);
    setUploadProgress(0);
    setUploadError(null);
  };

  const handleClose = () => {
    if (!isUploading) {
      resetForm();
      onOpenChange?.(false);
    }
  };

  const handleMediaDrop = useCallback(
    (
      acceptedFiles: File[],
      rejectedFiles: Array<{
        file: File;
        errors: Array<{ code: string; message?: string }>;
      }>,
    ) => {
      setUploadError(null);

      // Handle rejections
      if (rejectedFiles.length > 0) {
        const rejection = rejectedFiles[0];
        const error = rejection.errors[0];
        if (error?.code === "file-too-large") {
          setUploadError(
            `O arquivo é muito grande. Máximo permitido: ${exerciseVideosService.formatFileSize(MAX_VIDEO_SIZE)}`,
          );
        } else if (error?.code === "file-invalid-type") {
          setUploadError(
            "Formato não suportado. Use vídeos (MP4, WebM, MOV) ou imagens (JPG, PNG, WebP).",
          );
        } else {
          setUploadError("Erro ao validar arquivo. Tente novamente.");
        }
        return;
      }

      const file = acceptedFiles[0];
      if (file) {
        const type = file.type.startsWith("video/") ? "video" : "image";

        // Validate using service
        const validation = exerciseVideosService.validateMediaFile(file, type);
        if (!validation.valid) {
          setUploadError(validation.error || "Erro ao validar arquivo");
          return;
        }

        setMediaType(type);
        setMediaFile(file);
        setMediaPreview(URL.createObjectURL(file));
        setUploadError(null);

        // Auto-fill title from filename if empty
        if (!title) {
          const fileName = file.name.replace(/\.[^/.]+$/, "").replace(/[-_]/g, " ");
          setTitle(fileName.charAt(0).toUpperCase() + fileName.slice(1));
        }
      }
    },
    [title],
  );

  const { getRootProps, getInputProps, isDragActive, isDragReject } = useDropzone({
    onDrop: handleMediaDrop,
    accept: {
      "video/*": ALLOWED_VIDEO_EXTENSIONS.map((ext) => ext),
      "image/*": ALLOWED_IMAGE_EXTENSIONS.map((ext) => ext),
    },
    multiple: false,
    disabled: isUploading,
  });

  const handleThumbnailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith("image/")) {
        setUploadError("Thumbnail deve ser uma imagem (JPG, PNG, WebP)");
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        setUploadError("Thumbnail deve ter no máximo 5MB");
        return;
      }
      setThumbnailFile(file);
      setThumbnailPreview(URL.createObjectURL(file));
      setUploadError(null);
    }
  };

  const toggleBodyPart = (part: string) => {
    setSelectedBodyParts((prev) =>
      prev.includes(part) ? prev.filter((p) => p !== part) : [...prev, part],
    );
  };

  const toggleEquipment = (equipment: string) => {
    setSelectedEquipment((prev) =>
      prev.includes(equipment) ? prev.filter((e) => e !== equipment) : [...prev, equipment],
    );
  };

  const isFormValid = () => {
    return title.trim().length >= 3 && category !== "" && difficulty !== "" && mediaFile !== null;
  };

  const handleSubmit = async () => {
    if (!isFormValid()) {
      toast({
        title: "Campos obrigatórios",
        description: "Selecione o arquivo de mídia e preencha título, categoria e dificuldade.",
        variant: "destructive",
      });
      return;
    }

    if (!mediaFile) return;

    setUploadError(null);
    setIsUploading(true);
    setUploadProgress(10);

    try {
      // Simulate progress for UX
      const progressInterval = setInterval(() => {
        setUploadProgress((prev) => Math.min(prev + 5, 90));
      }, 500);

      await uploadMutation.mutateAsync(
        {
          exercise_id: exerciseId,
          title: title.trim(),
          description: description.trim() || undefined,
          file: mediaFile,
          thumbnail: thumbnailFile || undefined,
          category: category as VideoCategory,
          difficulty: difficulty as VideoDifficulty,
          body_parts: selectedBodyParts,
          equipment: selectedEquipment,
          type: mediaType,
        },
        {
          onSuccess: (data) => {
            clearInterval(progressInterval);
            setUploadProgress(100);
            toast({
              title: `${mediaType === "video" ? "Vídeo" : "Imagem"} enviada com sucesso!`,
              description: `A mídia de exercício foi adicionada à biblioteca clínica.`,
            });
            resetForm();
            onSuccess?.(data as ExerciseMedia);
            setTimeout(() => onOpenChange?.(false), 500);
          },
          onError: (error: { message?: string }) => {
            clearInterval(progressInterval);
            const errorMsg = error?.message || "Tente novamente mais tarde";
            setUploadError(`Erro ao enviar mídia: ${errorMsg}`);
            setIsUploading(false);
            setUploadProgress(0);
          },
        },
      );
    } catch (error: unknown) {
      const errorMsg = error instanceof Error ? error.message : "Tente novamente";
      setUploadError(`Erro ao enviar mídia: ${errorMsg}`);
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="w-full sm:max-w-4xl lg:max-w-5xl max-h-[92vh] flex flex-col p-0 overflow-hidden border border-border shadow-2xl rounded-2xl">
        {/* Header */}
        <DialogHeader className="px-6 py-4 border-b bg-card flex flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-blue/10 text-brand-blue border border-brand-blue/20 flex-shrink-0">
              <Video className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold tracking-tight text-foreground">
                Adicionar Mídia de Exercício
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Envie vídeos demonstrativos ou ilustrações para a biblioteca clínica
              </DialogDescription>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-2">
            <Badge variant="outline" className="text-[11px] font-medium border-border/80 bg-muted/40">
              MP4, WebM, MOV, JPG, PNG
            </Badge>
            <Badge variant="outline" className="text-[11px] font-medium border-border/80 bg-muted/40">
              Até 100 MB
            </Badge>
          </div>
        </DialogHeader>

        {/* 2-Column Main Content Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* LEFT COLUMN: Media Dropzone & Preview (5 cols) */}
            <div className="lg:col-span-5 flex flex-col gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center justify-between">
                  <span>Arquivo de Mídia</span>
                  <span className="text-destructive font-bold text-sm">*</span>
                </Label>

                {!mediaFile ? (
                  <div
                    {...getRootProps()}
                    className={cn(
                      "min-h-[220px] border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-3 bg-muted/20",
                      "hover:border-brand-blue hover:bg-brand-blue/5 group",
                      isDragActive && !isDragReject && "border-brand-blue bg-brand-blue/10 scale-[1.01]",
                      isDragReject && "border-destructive bg-destructive/5",
                      isUploading && "opacity-50 cursor-not-allowed",
                    )}
                  >
                    <input {...getInputProps()} />
                    <div
                      className={cn(
                        "w-14 h-14 rounded-2xl flex items-center justify-center transition-all shadow-sm",
                        isDragActive && !isDragReject
                          ? "bg-brand-blue text-white scale-110"
                          : "bg-card text-muted-foreground group-hover:text-brand-blue group-hover:bg-brand-blue/10 border border-border/60",
                        isDragReject && "bg-destructive text-destructive-foreground",
                      )}
                    >
                      {isDragReject ? (
                        <AlertCircle className="h-7 w-7" />
                      ) : (
                        <Upload className="h-7 w-7 transition-transform group-hover:-translate-y-0.5" />
                      )}
                    </div>

                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-foreground group-hover:text-brand-blue transition-colors">
                        {isDragActive
                          ? isDragReject
                            ? "Formato não suportado"
                            : "Solte o arquivo para enviar"
                          : "Arraste o arquivo ou clique para selecionar"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Vídeos (MP4, WebM) ou Imagens (JPG, PNG, WebP)
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground font-medium bg-card px-2.5 py-1 rounded-full border border-border/50">
                      <Film className="h-3 w-3 text-brand-blue" />
                      <span>Máx. 100 MB</span>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-border bg-card overflow-hidden shadow-sm">
                    <div className="relative aspect-video w-full bg-slate-950 flex items-center justify-center">
                      {mediaType === "video" ? (
                        <video
                          src={mediaPreview}
                          className="w-full h-full object-contain"
                          controls
                        />
                      ) : (
                        <img
                          src={mediaPreview}
                          className="w-full h-full object-contain"
                          alt="Preview da Mídia"
                        />
                      )}

                      <div className="absolute top-2 right-2 flex items-center gap-1.5">
                        <Button
                          variant="secondary"
                          size="sm"
                          className="h-8 px-2.5 bg-black/70 hover:bg-black text-white text-xs gap-1.5 backdrop-blur-none border border-white/20"
                          onClick={() => {
                            setMediaFile(null);
                            setMediaPreview("");
                            setUploadError(null);
                          }}
                          disabled={isUploading}
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          Trocar
                        </Button>
                      </div>
                    </div>

                    <div className="p-3 flex items-center justify-between border-t bg-card text-xs">
                      <div className="flex items-center gap-2 truncate pr-2">
                        {mediaType === "video" ? (
                          <Film className="h-4 w-4 text-brand-blue flex-shrink-0" />
                        ) : (
                          <ImageIconLucide className="h-4 w-4 text-brand-blue flex-shrink-0" />
                        )}
                        <span className="font-medium text-foreground truncate">{mediaFile.name}</span>
                      </div>
                      <Badge variant="outline" className="text-[11px] whitespace-nowrap bg-muted/50">
                        {exerciseVideosService.formatFileSize(mediaFile.size)}
                      </Badge>
                    </div>
                  </div>
                )}
              </div>

              {/* Thumbnail Customization (Only for Videos) */}
              {mediaType === "video" && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Capa do Vídeo (Thumbnail)
                    </Label>
                    <Badge variant="secondary" className="text-[10px] bg-muted text-muted-foreground font-normal">
                      Opcional
                    </Badge>
                  </div>

                  {!thumbnailPreview ? (
                    <div
                      className={cn(
                        "border border-dashed rounded-xl p-3 text-center cursor-pointer transition-colors bg-muted/20 hover:bg-brand-blue/5 hover:border-brand-blue/40 flex items-center justify-between gap-3",
                        isUploading && "opacity-50 cursor-not-allowed",
                      )}
                      onClick={() => !isUploading && thumbnailInputRef.current?.click()}
                    >
                      <input
                        ref={thumbnailInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleThumbnailChange}
                        className="hidden"
                        disabled={isUploading}
                      />
                      <div className="flex items-center gap-2 text-left">
                        <div className="w-8 h-8 rounded-lg bg-card border flex items-center justify-center text-muted-foreground">
                          <ImageIcon className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="text-xs font-medium text-foreground">Personalizar Capa</p>
                          <p className="text-[11px] text-muted-foreground">
                            Se não enviada, será gerada automaticamente
                          </p>
                        </div>
                      </div>
                      <Button variant="outline" size="sm" className="h-7 text-xs px-2.5">
                        Escolher
                      </Button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between p-2.5 border rounded-xl bg-card">
                      <div className="flex items-center gap-3 truncate">
                        <img
                          src={thumbnailPreview}
                          alt="Thumbnail"
                          className="w-12 h-9 object-cover rounded-lg border flex-shrink-0"
                        />
                        <div className="truncate">
                          <p className="text-xs font-medium text-foreground truncate">
                            {thumbnailFile?.name || "Capa personalizada"}
                          </p>
                          <p className="text-[10px] text-emerald-600 font-medium">Capa pronta</p>
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-destructive"
                        onClick={() => {
                          setThumbnailFile(null);
                          setThumbnailPreview("");
                          if (thumbnailInputRef.current) thumbnailInputRef.current.value = "";
                        }}
                        disabled={isUploading}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {/* Info Tip */}
              <div className="p-3 bg-brand-blue/5 border border-brand-blue/15 rounded-xl flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300">
                <Info className="h-4 w-4 text-brand-blue flex-shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  <strong className="text-foreground font-semibold">Dica clínica:</strong> Vídeos curtos de 20s a 60s focados na postura correta e ritmo têm a maior taxa de execução pelos pacientes.
                </p>
              </div>
            </div>

            {/* RIGHT COLUMN: Metadata and Clinical Details (7 cols) */}
            <div className="lg:col-span-7 flex flex-col gap-4">
              {/* Title */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Título do Exercício <span className="text-destructive">*</span>
                  </Label>
                  <span className="text-[11px] text-muted-foreground">{title.length}/100</span>
                </div>
                <Input
                  placeholder="Ex: Rotação Externa de Ombro com Elástico"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  disabled={isUploading}
                  maxLength={100}
                  className="h-10 text-sm font-medium"
                />
              </div>

              {/* Category & Difficulty Grid */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Categoria <span className="text-destructive">*</span>
                  </Label>
                  <Select value={category} onValueChange={setCategory} disabled={isUploading}>
                    <SelectTrigger className="h-10 text-sm">
                      <SelectValue placeholder="Selecione a categoria" />
                    </SelectTrigger>
                    <SelectContent>
                      {VIDEO_CATEGORIES.map((cat) => (
                        <SelectItem key={cat} value={cat}>
                          {cat.charAt(0).toUpperCase() + cat.slice(1)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Dificuldade <span className="text-destructive">*</span>
                  </Label>
                  <Select value={difficulty} onValueChange={setDifficulty} disabled={isUploading}>
                    <SelectTrigger className="h-10 text-sm">
                      <SelectValue placeholder="Selecione o nível" />
                    </SelectTrigger>
                    <SelectContent>
                      {VIDEO_DIFFICULTY.map((diff) => (
                        <SelectItem key={diff} value={diff}>
                          {diff.charAt(0).toUpperCase() + diff.slice(1)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Description */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Orientações de Execução (Opcional)
                  </Label>
                  <span className="text-[11px] text-muted-foreground">{description.length}/500</span>
                </div>
                <Textarea
                  placeholder="Oriente postura, ritmo respiratório, número de repetições ou cuidados essenciais..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  disabled={isUploading}
                  rows={2}
                  maxLength={500}
                  className="text-sm resize-none"
                />
              </div>

              {/* Body Parts Chips */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Partes do Corpo / Região
                  </Label>
                  {selectedBodyParts.length > 0 && (
                    <span className="text-[11px] font-medium text-brand-blue">
                      {selectedBodyParts.length} selecionada{selectedBodyParts.length > 1 ? "s" : ""}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {BODY_PARTS.map((part) => {
                    const isSelected = selectedBodyParts.includes(part);
                    return (
                      <button
                        key={part}
                        type="button"
                        onClick={() => !isUploading && toggleBodyPart(part)}
                        disabled={isUploading}
                        className={cn(
                          "px-2.5 py-1 rounded-lg text-xs font-medium transition-all flex items-center gap-1 border",
                          isSelected
                            ? "bg-brand-blue text-white border-brand-blue shadow-xs"
                            : "bg-muted/40 text-muted-foreground border-border/60 hover:bg-muted hover:text-foreground",
                        )}
                      >
                        {part.charAt(0).toUpperCase() + part.slice(1)}
                        {isSelected && <Check className="h-3 w-3 ml-0.5" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Equipment Chips */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Equipamentos Necessários
                  </Label>
                  {selectedEquipment.length > 0 && (
                    <span className="text-[11px] font-medium text-brand-blue">
                      {selectedEquipment.length} selecionado{selectedEquipment.length > 1 ? "s" : ""}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {EQUIPMENT_OPTIONS.map((eq) => {
                    const isSelected = selectedEquipment.includes(eq);
                    return (
                      <button
                        key={eq}
                        type="button"
                        onClick={() => !isUploading && toggleEquipment(eq)}
                        disabled={isUploading}
                        className={cn(
                          "px-2.5 py-1 rounded-lg text-xs font-medium transition-all flex items-center gap-1 border",
                          isSelected
                            ? "bg-brand-blue text-white border-brand-blue shadow-xs"
                            : "bg-muted/40 text-muted-foreground border-border/60 hover:bg-muted hover:text-foreground",
                        )}
                      >
                        {eq.charAt(0).toUpperCase() + eq.slice(1)}
                        {isSelected && <Check className="h-3 w-3 ml-0.5" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <DialogFooter className="px-6 py-3.5 border-t bg-card flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="w-full sm:w-auto flex-1">
            {isUploading ? (
              <div className="space-y-1.5 w-full max-w-xs">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-foreground flex items-center gap-1.5">
                    <div className="animate-spin h-3.5 w-3.5 border-2 border-brand-blue border-t-transparent rounded-full" />
                    Enviando para a nuvem...
                  </span>
                  <span className="text-muted-foreground font-semibold">{uploadProgress}%</span>
                </div>
                <Progress value={uploadProgress} className="h-1.5 bg-muted" />
              </div>
            ) : uploadError ? (
              <div className="flex items-center gap-2 text-xs text-destructive">
                <AlertCircle className="h-4 w-4 flex-shrink-0" />
                <span className="truncate">{uploadError}</span>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground hidden sm:block">
                {!mediaFile
                  ? "Selecione o vídeo ou imagem para começar"
                  : !isFormValid()
                    ? "Preencha o título, categoria e dificuldade"
                    : "Tudo pronto para cadastrar o exercício"}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
            <Button
              variant="outline"
              onClick={handleClose}
              disabled={isUploading}
              className="h-10 px-4 rounded-xl text-sm"
            >
              Cancelar
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={!isFormValid() || isUploading}
              className="h-10 px-5 rounded-xl text-sm font-semibold bg-brand-blue hover:bg-brand-blue/90 text-white shadow-sm min-w-[150px]"
            >
              {isUploading ? (
                <span className="flex items-center gap-2">
                  <div className="animate-spin h-4 w-4 border-2 border-current border-t-transparent rounded-full" />
                  Processando...
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <Check className="h-4 w-4" />
                  Adicionar Mídia
                </span>
              )}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ExerciseVideoUpload;
