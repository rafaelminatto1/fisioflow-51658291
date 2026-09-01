import { describe, it, expect } from "vitest";

// Copied from Step3CsvUpload for testing
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  const lines = text.split(/\r?\n/);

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
      } else if (char === "," && !inQuotes) {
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

function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("00")) return "+" + digits.slice(2);
  if (digits.length >= 12 && digits.startsWith("55")) return "+" + digits;
  if (digits.length >= 10) return "+55" + digits;
  if (digits.length === 9) return "+55" + digits;
  return "+" + digits;
}

describe("CSV parsing utilities", () => {
  describe("parseCsv", () => {
    it("parses simple CSV", () => {
      const csv = "phone,name\n+5511999999999,João\n+5511888888888,Maria";
      const result = parseCsv(csv);
      expect(result).toHaveLength(3);
      expect(result[0]).toEqual(["phone", "name"]);
      expect(result[1]).toEqual(["+5511999999999", "João"]);
      expect(result[2]).toEqual(["+5511888888888", "Maria"]);
    });

    it("handles quoted fields with commas", () => {
      const csv = 'phone,name,notes\n+5511999999999,"João, Jr.","Nota, com vírgula"';
      const result = parseCsv(csv);
      expect(result).toHaveLength(2);
      expect(result[1]).toEqual(["+5511999999999", "João, Jr.", "Nota, com vírgula"]);
    });

    it("handles empty lines", () => {
      const csv = "phone,name\n\n+5511999999999,João\n\n";
      const result = parseCsv(csv);
      expect(result).toHaveLength(2); // header + 1 data row
    });

    it("handles CRLF line endings", () => {
      const csv = "phone,name\r\n+5511999999999,João\r\n";
      const result = parseCsv(csv);
      expect(result).toHaveLength(2);
    });
  });

  describe("normalizePhone", () => {
    it("normalizes Brazilian mobile with DDD", () => {
      expect(normalizePhone("11 99999-9999")).toBe("+5511999999999");
      expect(normalizePhone("(11) 99999-9999")).toBe("+5511999999999");
      expect(normalizePhone("+55 11 99999-9999")).toBe("+5511999999999");
    });

    it("normalizes 9-digit mobile", () => {
      expect(normalizePhone("999999999")).toBe("+55999999999");
      expect(normalizePhone("9 9999-9999")).toBe("+55999999999");
    });

    it("normalizes with full DDI", () => {
      expect(normalizePhone("5511999999999")).toBe("+5511999999999");
      expect(normalizePhone("005511999999999")).toBe("+5511999999999");
    });

    it("handles landline", () => {
      expect(normalizePhone("11 3333-4444")).toBe("+551133334444");
    });
  });
});