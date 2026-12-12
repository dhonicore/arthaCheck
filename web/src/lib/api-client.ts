/** Same-origin proxy to FastAPI. No keys and no raw documents are ever sent. */

import type { AuditResponse, FinanceResponse, OcrSpan } from "./m8-types";

const BASE = "/api/backend";
const DEFAULT_TIMEOUT = 15_000;

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function post<T>(path: string, body: unknown, timeout = DEFAULT_TIMEOUT): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(`${BASE}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!response.ok) {
      let detail = `Backend request failed (${response.status}).`;
      try {
        const json: unknown = await response.json();
        if (json && typeof json === "object" && "detail" in json) {
          const value = (json as { detail?: unknown }).detail;
          if (typeof value === "string") detail = value;
        }
      } catch {
        // Keep the generic, calm message.
      }
      throw new ApiError(response.status, detail);
    }
    return (await response.json()) as T;
  } catch (cause) {
    if (cause instanceof ApiError) throw cause;
    if (cause instanceof DOMException && cause.name === "AbortError") {
      throw new ApiError(408, "The calculation service timed out.");
    }
    throw new ApiError(0, "The calculation service is unavailable.");
  } finally {
    clearTimeout(timer);
  }
}

export interface FinanceRequestPayload {
  loan: {
    principal: number;
    emi: number;
    tenure: number;
    deductions?: number;
    foreclosure_penalty?: number;
  };
  survival: {
    salary: number;
    expenses: number;
    existing_emis: number;
    new_emi: number;
    planned_savings?: number;
    include_planned_savings?: boolean;
    income_change_percent?: number;
    unexpected_expense?: number;
    shock_mode?: "emergency_5000" | "pay_drop_10";
    real_world_buffer_percent?: number;
  };
  scheme?: {
    principal: number | null;
    tenure: number | null;
    apr: number | null;
    purpose: string;
    new_activity?: string;
    has_official_document?: string;
  };
}

export interface AuditRequestPayload {
  source_label: string;
  source_type: "digital_pdf_text" | "pasted_text" | "redacted_image";
  text: string;
  redacted_image_base64?: string;
  image_mime_type?: "image/png" | "image/jpeg" | "image/webp";
  client_scrub_categories?: string[];
  ocr_spans?: OcrSpan[];
}

export const computeFinanceApi = (payload: FinanceRequestPayload) =>
  post<FinanceResponse>("/finance/compute", payload);

export const auditDocumentApi = (payload: AuditRequestPayload) =>
  post<AuditResponse>("/audit", payload, 30_000);

export const confirmAuditApi = (payload: {
  previous: AuditResponse;
  fields: AuditResponse["fields"];
  survival?: FinanceRequestPayload["survival"];
}) => post<AuditResponse>("/audit/confirm", payload);

export function localFallbackEnabled(): boolean {
  return process.env.NEXT_PUBLIC_FINANCE_FALLBACK !== "false";
}
