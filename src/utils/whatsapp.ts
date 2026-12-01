type WhatsAppNumberResult =
  | { valid: true; normalized?: string }
  | { valid: false };

export const normalizeWhatsAppNumber = (value: unknown): WhatsAppNumberResult => {
  if (value === undefined || value === null || value === "") return { valid: true };
  if (typeof value !== "string") return { valid: false };

  const trimmed = value.trim();
  if (!trimmed) return { valid: true };
  if (!/^[+\d\s().-]+$/.test(trimmed)) return { valid: false };

  const compact = trimmed.replace(/[\s().-]/g, "");
  if (/^03\d{9}$/.test(compact)) {
    return { valid: true, normalized: `+92${compact.slice(1)}` };
  }
  if (/^\+923\d{9}$/.test(compact)) return { valid: true, normalized: compact };
  if (compact.startsWith("+92")) return { valid: false };
  if (/^\+[1-9]\d{7,14}$/.test(compact)) return { valid: true, normalized: compact };
  return { valid: false };
};
