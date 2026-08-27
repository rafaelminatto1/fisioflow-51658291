import { useCallback, useEffect, useMemo, useState } from "react";
import type { ChangeEvent } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Image as ImageIcon, Video, Loader2 } from "lucide-react";
import { useMediaGallery, type MediaItem } from "@/hooks/useMediaGallery";
import { exerciseVideosApi } from "@/api/v2/rehab";
import { toast } from "sonner";
import { uploadToR2 } from "@/lib/storage/r2-storage";

type TargetField = "image_url" | "initial_position_image_url" | "final_position_image_url" | "media_urls";
type Source = "clinical" | "exercises";

interface ClinicalTestMediaPickerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  targetField: TargetField | null;
  onSelect: (url: string) => void;
}

function allowedTypes(field: TargetField | null): Set<"image" | "video" | "youtube"> {
  return field === "media_urls" ? new Set(["image", "video", "youtube"]) : new Set(["image"]);
}

export function ClinicalTestMediaPicker({ open, onOpenChange, targetField, onSelect }: ClinicalTestMediaPickerProps) {
  const { media, loading, fetchGallery, saveToGallery } = useMediaGallery();
  const [source, setSource] = useState<Source>("clinical");
  const [search, setSearch] = useState("");
  const [exerciseMedia, setExerciseMedia] = useState<Array<Record<string, unknown>>>([]);
  const [uploading, setUploading] = useState(false);
  const types = allowedTypes(targetField);

  useEffect(() => {
    if (!open) return;
    setSource("clinical");
    setSearch("");
    void fetchGallery({ folder: "Testes Clínicos" });
  }, [open, fetchGallery]);

  useEffect(() => {
    if (!open || source !== "exercises") return;
    void exerciseVideosApi.list({ search }).then((response) => setExerciseMedia(response.data ?? []));
  }, [open, source, search]);

  const filteredClinical = useMemo(
    () => media.filter((item) => types.has(item.type) && item.name.toLowerCase().includes(search.toLowerCase())),
    [media, search, types],
  );
  const filteredExercises = exerciseMedia.filter((item) => {
    const mediaType = item.type === "image" ? "image" : "video";
    return types.has(mediaType);
  });

  const choose = useCallback((url: string) => {
    if (!url) return;
    onSelect(url);
    onOpenChange(false);
  }, [onOpenChange, onSelect]);

  const handleUpload = useCallback(async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const type = file.type.startsWith("video/") ? "video" : "image";
    if (!types.has(type)) {
        toast.error("Este campo aceita somente imagens");
        return;
      }
    setUploading(true);
    try {
      const uploaded = await uploadToR2(file, type === "video" ? "clinical-tests-videos" : "clinical-tests-images");
      const item = await saveToGallery({
        name: file.name,
        type,
        url: uploaded.publicUrl,
        thumbnailUrl: type === "image" ? uploaded.publicUrl : null,
        folder: "Testes Clínicos",
        size: file.size,
        metadata: { provider: "r2", context: "clinical_test", usage: targetField === "media_urls" ? "gallery" : targetField?.replace("_image_url", "") ?? "gallery", objectKey: uploaded.key },
      });
      if (item?.url) choose(item.url);
    } catch {
      toast.error("Não foi possível enviar a mídia clínica");
    } finally {
      setUploading(false);
    }
  }, [choose, saveToGallery, targetField, types]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader><DialogTitle>Selecionar mídia do teste clínico</DialogTitle></DialogHeader>
        <Tabs value={source} onValueChange={(value) => setSource(value as Source)} className="flex-1 overflow-hidden">
          <TabsList><TabsTrigger value="clinical">Testes clínicos</TabsTrigger><TabsTrigger value="exercises">Exercícios</TabsTrigger></TabsList>
          <Input className="my-4" placeholder="Buscar mídia..." value={search} onChange={(event) => setSearch(event.target.value)} />
          <TabsContent value="clinical" className="overflow-y-auto space-y-4">
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border-2 border-dashed p-6 text-sm hover:border-primary">
              {uploading ? <Loader2 className="animate-spin" /> : <Video className="h-5 w-5" />}
              {uploading ? "Enviando mídia clínica..." : "Enviar mídia clínica"}
              <input className="sr-only" type="file" disabled={uploading} accept={types.has("video") ? "image/*,video/mp4,video/webm,video/quicktime" : "image/*"} onChange={handleUpload} />
            </label>
            {loading ? <Loader2 className="mx-auto animate-spin" /> : <div className="grid grid-cols-2 md:grid-cols-4 gap-3">{filteredClinical.map((item: MediaItem) => <Button key={item.id} type="button" variant="outline" className="h-32 flex-col gap-2" onClick={() => choose(item.url)}>{item.type === "image" ? <ImageIcon /> : <Video />}<span className="truncate max-w-full">{item.name}</span></Button>)}</div>}
          </TabsContent>
          <TabsContent value="exercises" className="overflow-y-auto"><div className="grid grid-cols-2 md:grid-cols-4 gap-3">{filteredExercises.map((item) => <Button key={String(item.id)} type="button" variant="outline" className="h-32 flex-col gap-2" onClick={() => choose(String(item.video_url ?? ""))}><Video /><span className="truncate max-w-full">{String(item.title ?? "Mídia de exercício")}</span></Button>)}</div></TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
