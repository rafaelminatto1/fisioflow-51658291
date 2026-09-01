import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useToast } from "@/components/ui/use-toast";
import { whatsappCampaignsApi, type WhatsAppCampaign } from "@/services/whatsappCampaignsApi";
import { CampaignWizard } from "@/components/whatsapp/CampaignWizard";

export function CampaignWizardPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [editCampaign, setEditCampaign] = useState<WhatsAppCampaign | undefined>(undefined);
  const [loading, setLoading] = useState(!!id);

  useEffect(() => {
    if (id) {
      whatsappCampaignsApi.get(id)
        .then(setEditCampaign)
        .catch((err) => {
          console.error("Failed to load campaign:", err);
          toast({ title: "Erro ao carregar campanha", variant: "destructive" });
          navigate("/whatsapp/campaigns");
        })
        .finally(() => setLoading(false));
    }
  }, [id]);

  if (loading) {
    return <div className="p-8">Carregando...</div>;
  }

  return <CampaignWizard editCampaign={editCampaign} />;
}

export default CampaignWizardPage;
