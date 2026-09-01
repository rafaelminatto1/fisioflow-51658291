import { useState } from "react";
import { Search, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card, CardContent } from "@/components/ui/card";
import type { WhatsAppTemplate } from "@/services/whatsappCampaignsApi";

interface Step1TemplateSelectorProps {
  templates: WhatsAppTemplate[];
  selectedKey: string;
  selectedVars: Record<string, unknown>;
  onSelect: (templateKey: string, templateVariables: Record<string, unknown>) => void;
}

export function Step1TemplateSelector({
  templates,
  selectedKey,
  selectedVars,
  onSelect,
}: Step1TemplateSelectorProps) {
  const [search, setSearch] = useState("");

  const filtered = templates.filter(
    (t) =>
      t.name?.toLowerCase().includes(search.toLowerCase()) ||
      t.template_key?.toLowerCase().includes(search.toLowerCase()),
  );

  const selectedTemplate = templates.find((t) => t.template_key === selectedKey);

  const handleSelect = (template: WhatsAppTemplate) => {
    const templateVars: Record<string, unknown> = {};
    for (const v of template.variables ?? []) {
      templateVars[v] = "";
    }
    onSelect(template.template_key ?? template.id, templateVars);
  };

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Buscar templates..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10"
        />
      </div>

      {selectedTemplate && (
        <Card className="border-primary/50">
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="font-semibold">{selectedTemplate.name}</h4>
                <p className="text-sm text-muted-foreground mt-1">
                  {selectedTemplate.content}
                </p>
                {selectedTemplate.variables?.length ? (
                  <div className="flex flex-wrap gap-1 mt-2">
                    {selectedTemplate.variables.map((v) => (
                      <Badge key={v} variant="secondary" className="text-xs">
                        {v}
                      </Badge>
                    ))}
                  </div>
                ) : null}
              </div>
              <Badge variant="default">Selecionado</Badge>
            </div>
          </CardContent>
        </Card>
      )}

      <ScrollArea className="h-80">
        <div className="space-y-2">
          {filtered.length === 0 ? (
            <p className="text-center py-8 text-muted-foreground">
              Nenhum template encontrado
            </p>
          ) : (
            filtered.map((template) => {
              const isSelected = template.template_key === selectedKey;
              return (
                <Card
                  key={template.id}
                  className={`cursor-pointer transition-all ${
                    isSelected ? "border-primary bg-primary/5" : "hover:border-muted-foreground"
                  }`}
                  onClick={() => handleSelect(template)}
                >
                  <CardContent className="pt-4">
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <h4 className="font-semibold">{template.name}</h4>
                          <Badge
                            variant={template.status?.toUpperCase() === "APPROVED" ||
                            template.status?.toUpperCase() === "ACTIVE"
                              ? "default"
                              : "outline"}
                          >
                            {template.status}
                          </Badge>
                          {template.is_local && <Badge variant="secondary">Local</Badge>}
                        </div>
                        <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                          {template.content}
                        </p>
                        {template.variables?.length ? (
                          <div className="flex flex-wrap gap-1 mt-2">
                            {template.variables.map((v) => (
                              <Badge key={v} variant="outline" className="text-xs">
                                {v}
                              </Badge>
                            ))}
                          </div>
                        ) : null}
                      </div>
                      {isSelected && (
                        <Check className="h-5 w-5 text-primary ml-2" />
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
