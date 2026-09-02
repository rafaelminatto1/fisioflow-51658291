import { useState, useEffect, useCallback, useMemo } from "react";
import { COMMON_PROCEDURES, PROCEDURE_CATEGORY_LABELS, type ProcedureCategory } from "@/components/evolution/v2-improved/types";

export interface ProcedureTemplateItem {
  id: string;
  name: string;
  category: ProcedureCategory;
  isCustom?: boolean;
  createdAt?: string;
}

const STORAGE_KEY = "fisioflow_procedure_library_v2";
const STORAGE_EVENT = "fisioflow:procedure-library-updated";

const INITIAL_PROCEDURES: ProcedureTemplateItem[] = COMMON_PROCEDURES.map((p, idx) => ({
  id: `default-${idx}-${p.name.toLowerCase().replace(/[^a-z0-9]/g, "-")}`,
  name: p.name,
  category: p.category,
  isCustom: false,
}));

function loadStoredProcedures(): ProcedureTemplateItem[] {
  if (typeof window === "undefined") return INITIAL_PROCEDURES;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_PROCEDURES;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
  } catch (error) {
    console.error("Failed to load procedure library from localStorage", error);
  }
  return INITIAL_PROCEDURES;
}

function saveStoredProcedures(items: ProcedureTemplateItem[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    window.dispatchEvent(new CustomEvent(STORAGE_EVENT, { detail: items }));
  } catch (error) {
    console.error("Failed to save procedure library to localStorage", error);
  }
}

export function useProcedureLibrary() {
  const [procedures, setProcedures] = useState<ProcedureTemplateItem[]>(() => loadStoredProcedures());

  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) {
            setProcedures(parsed);
          }
        } catch {
          // ignore
        }
      }
    };

    const handleCustom = (e: Event) => {
      const customEvent = e as CustomEvent<ProcedureTemplateItem[]>;
      if (customEvent.detail && Array.isArray(customEvent.detail)) {
        setProcedures(customEvent.detail);
      }
    };

    window.addEventListener("storage", handleStorage);
    window.addEventListener(STORAGE_EVENT, handleCustom);
    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener(STORAGE_EVENT, handleCustom);
    };
  }, []);

  const addProcedure = useCallback((name: string, category: ProcedureCategory) => {
    const trimmed = name.trim();
    if (!trimmed) return null;

    const newItem: ProcedureTemplateItem = {
      id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: trimmed,
      category: category || "outro",
      isCustom: true,
      createdAt: new Date().toISOString(),
    };

    setProcedures((prev) => {
      const updated = [newItem, ...prev];
      saveStoredProcedures(updated);
      return updated;
    });

    return newItem;
  }, []);

  const updateProcedure = useCallback(
    (id: string, updates: { name?: string; category?: ProcedureCategory }) => {
      setProcedures((prev) => {
        const updated = prev.map((item) => {
          if (item.id === id) {
            return {
              ...item,
              name: updates.name !== undefined ? updates.name.trim() : item.name,
              category: updates.category !== undefined ? updates.category : item.category,
              isCustom: true,
            };
          }
          return item;
        });
        saveStoredProcedures(updated);
        return updated;
      });
      return true;
    },
    []
  );

  const deleteProcedure = useCallback((id: string) => {
    setProcedures((prev) => {
      const updated = prev.filter((item) => item.id !== id);
      saveStoredProcedures(updated);
      return updated;
    });
    return true;
  }, []);

  const resetToDefaults = useCallback(() => {
    setProcedures(INITIAL_PROCEDURES);
    saveStoredProcedures(INITIAL_PROCEDURES);
  }, []);

  const categoryList = useMemo(() => {
    return Object.entries(PROCEDURE_CATEGORY_LABELS).map(([value, label]) => ({
      value: value as ProcedureCategory,
      label,
    }));
  }, []);

  return {
    procedures,
    categoryList,
    addProcedure,
    updateProcedure,
    deleteProcedure,
    resetToDefaults,
  };
}
