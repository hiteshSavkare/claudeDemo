/**
 * Invoice validator. No network calls.
 * validate(output) checks presence, types, date, currency, line-item bounds,
 * and that total matches the sum of qty * unit_price within 0.01.
 * runInvoiceLoop calls call_model at most 3 times (initial + 2 retries),
 * then hands the invoice to human review.
 */

import { pathToFileURL } from "node:url";

export type ValidationError = {
  field: string;
  reason: string;
};

export type InvoiceDecision = {
  disposition: "accepted" | "human_review";
  invoice: unknown;
  errors: ValidationError[];
  model_calls: number;
  retries: number;
};

const CURRENCIES = new Set(["INR", "USD", "EUR"]);
const ROOT_FIELDS = [
  "invoice_number",
  "invoice_date",
  "vendor",
  "currency",
  "po_number",
  "line_items",
  "total",
] as const;

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Scripted replies so the retry loop can be exercised with no model API. */
const stubbedReplies: unknown[] = [];
const stubbedPrompts: string[] = [];

export function stubModelReplies(replies: unknown[]): void {
  stubbedReplies.push(...replies);
}

export function takeStubbedPrompts(): string[] {
  return stubbedPrompts.splice(0, stubbedPrompts.length);
}

/**
 * Stub model call. Replace the body with the real client when wiring this up.
 * While stubbed replies are queued, they are returned in order.
 */
export function call_model(prompt: string): unknown {
  stubbedPrompts.push(prompt);
  if (stubbedReplies.length === 0) {
    throw new Error(
      "call_model is a stub and was called without a scripted reply",
    );
  }
  return stubbedReplies.shift();
}

export function validate(output: unknown): ValidationError[] {
  const errors: ValidationError[] = [];
  const data = parseOutput(output, errors);
  if (data === undefined) return errors;

  for (const field of ROOT_FIELDS) {
    if (!(field in data)) {
      errors.push({ field, reason: "is required" });
    }
  }

  checkString(data, "invoice_number", errors);
  checkDate(data, errors);
  checkString(data, "vendor", errors);
  checkCurrency(data, errors);
  checkPoNumber(data, errors);

  const extensions = checkLineItems(data, errors);
  checkTotal(data, extensions, errors);
  return errors;
}

export function build_retry_message(errors: ValidationError[]): string {
  const lines = errors.map((error) => `- ${error.field}: ${error.reason}`);
  return [
    "The invoice JSON failed validation. Return only one corrected JSON object.",
    "Required shape: invoice_number (string), invoice_date (YYYY-MM-DD), vendor (string), currency (INR, USD, or EUR), po_number (string or null), line_items (array of {description: string, qty: number > 0, unit_price: number >= 0}), total (number).",
    "total must equal the sum of qty × unit_price within 0.01. Keep po_number present; use null when there is no PO.",
    "Fix all of the following:",
    ...lines,
  ].join("\n");
}

/** Initial call, then at most 2 retries. After that, human review. */
export function runInvoiceLoop(prompt: string): InvoiceDecision {
  let invoice = call_model(prompt);
  let errors = validate(invoice);
  let modelCalls = 1;

  while (errors.length > 0 && modelCalls <= 2) {
    invoice = call_model(`${prompt}\n\n${build_retry_message(errors)}`);
    errors = validate(invoice);
    modelCalls += 1;
  }

  const retries = modelCalls - 1;
  if (errors.length === 0) {
    return {
      disposition: "accepted",
      invoice,
      errors,
      model_calls: modelCalls,
      retries,
    };
  }
  return sendToHumanReview(invoice, errors, modelCalls, retries);
}

function sendToHumanReview(
  invoice: unknown,
  errors: ValidationError[],
  modelCalls: number,
  retries: number,
): InvoiceDecision {
  return {
    disposition: "human_review",
    invoice,
    errors,
    model_calls: modelCalls,
    retries,
  };
}

function parseOutput(
  output: unknown,
  errors: ValidationError[],
): Record<string, unknown> | undefined {
  let value = output;
  if (typeof output === "string") {
    try {
      value = JSON.parse(output);
    } catch {
      errors.push({ field: "(output)", reason: "is not valid JSON" });
      return undefined;
    }
  }
  if (!isRecord(value)) {
    errors.push({ field: "(output)", reason: "must be a JSON object" });
    return undefined;
  }
  return value;
}

function checkString(
  data: Record<string, unknown>,
  field: "invoice_number" | "vendor",
  errors: ValidationError[],
): void {
  if (!(field in data)) return;
  if (typeof data[field] !== "string") {
    errors.push({
      field,
      reason: `must be a string, got ${describe(data[field])}`,
    });
  }
}

function checkDate(data: Record<string, unknown>, errors: ValidationError[]): void {
  if (!("invoice_date" in data)) return;
  const value = data.invoice_date;
  if (typeof value !== "string") {
    errors.push({
      field: "invoice_date",
      reason: `must be a string, got ${describe(value)}`,
    });
    return;
  }
  if (!isIsoDate(value)) {
    errors.push({
      field: "invoice_date",
      reason: `must be a real date in YYYY-MM-DD format, got ${JSON.stringify(value)}`,
    });
  }
}

function checkCurrency(data: Record<string, unknown>, errors: ValidationError[]): void {
  if (!("currency" in data)) return;
  const value = data.currency;
  if (typeof value !== "string") {
    errors.push({
      field: "currency",
      reason: `must be a string, got ${describe(value)}`,
    });
    return;
  }
  if (!CURRENCIES.has(value)) {
    errors.push({
      field: "currency",
      reason: `must be INR, USD, or EUR, got ${JSON.stringify(value)}`,
    });
  }
}

function checkPoNumber(data: Record<string, unknown>, errors: ValidationError[]): void {
  if (!("po_number" in data)) return;
  const value = data.po_number;
  if (value !== null && typeof value !== "string") {
    errors.push({
      field: "po_number",
      reason: `must be a string or null, got ${describe(value)}`,
    });
  }
}

/** Returns each line extension, or null for an item whose amount cannot be computed. */
function checkLineItems(
  data: Record<string, unknown>,
  errors: ValidationError[],
): Array<number | null> | undefined {
  if (!("line_items" in data)) return undefined;
  const items = data.line_items;
  if (!Array.isArray(items)) {
    errors.push({
      field: "line_items",
      reason: `must be an array, got ${describe(items)}`,
    });
    return undefined;
  }

  return items.map((item, index) => checkLineItem(item, index, errors));
}

function checkLineItem(
  item: unknown,
  index: number,
  errors: ValidationError[],
): number | null {
  const prefix = `line_items[${index}]`;
  if (!isRecord(item)) {
    errors.push({ field: prefix, reason: "must be an object" });
    return null;
  }

  if (!("description" in item)) {
    errors.push({ field: `${prefix}.description`, reason: "is required" });
  } else if (typeof item.description !== "string") {
    errors.push({
      field: `${prefix}.description`,
      reason: `must be a string, got ${describe(item.description)}`,
    });
  }

  const qty = readAmount(item, prefix, "qty", errors);
  const unitPrice = readAmount(item, prefix, "unit_price", errors);
  if (qty === undefined || unitPrice === undefined) return null;

  if (qty <= 0) {
    errors.push({
      field: `${prefix}.qty`,
      reason: `must be greater than 0, got ${qty}`,
    });
  }
  if (unitPrice < 0) {
    errors.push({
      field: `${prefix}.unit_price`,
      reason: `must be greater than or equal to 0, got ${unitPrice}`,
    });
  }
  return qty * unitPrice;
}

function readAmount(
  item: Record<string, unknown>,
  prefix: string,
  key: "qty" | "unit_price",
  errors: ValidationError[],
): number | undefined {
  if (!(key in item)) {
    errors.push({ field: `${prefix}.${key}`, reason: "is required" });
    return undefined;
  }
  const value = item[key];
  if (!isFiniteNumber(value)) {
    errors.push({
      field: `${prefix}.${key}`,
      reason: `must be a number, got ${describe(value)}`,
    });
    return undefined;
  }
  return value;
}

function checkTotal(
  data: Record<string, unknown>,
  extensions: Array<number | null> | undefined,
  errors: ValidationError[],
): void {
  if (!("total" in data)) return;
  const total = data.total;
  if (!isFiniteNumber(total)) {
    errors.push({
      field: "total",
      reason: `must be a number, got ${describe(total)}`,
    });
    return;
  }
  if (extensions === undefined || extensions.some((extension) => extension === null)) {
    return;
  }
  const sum = extensions.reduce((acc, extension) => acc + (extension ?? 0), 0);
  const difference = Math.abs(sum - total);
  if (difference > 0.01 + 1e-9) {
    errors.push({
      field: "total",
      reason: `must equal the sum of qty × unit_price (${formatNum(sum)}); got ${formatNum(total)}, difference ${formatNum(difference)} exceeds 0.01`,
    });
  }
}

function isIsoDate(value: string): boolean {
  const match = DATE_RE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function describe(value: unknown): string {
  if (typeof value === "string") return `string ${JSON.stringify(value)}`;
  if (typeof value === "number") return Number.isFinite(value) ? `number ${value}` : String(value);
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  if (typeof value === "object") return "object";
  return typeof value;
}

function formatNum(value: number): string {
  if (Number.isInteger(value)) return String(value);
  return String(Math.round(value * 10000) / 10000);
}

const sample1 = {
  invoice_number: "INV-4377",
  invoice_date: "2026-12-11",
  vendor: "Orion Electricals",
  currency: "EUR",
  po_number: "PO-67",
  line_items: [
    { description: "Mouse", qty: 4, unit_price: 800 },
    { description: "Keyboard", qty: 1, unit_price: 650 },
    { description: "Licence", qty: 4, unit_price: 1200 },
  ],
  total: 8650,
};

const sample2 = {
  invoice_number: "INV-9018",
  invoice_date: "2026-12-01",
  vendor: "Acme Traders",
  currency: "USD",
  po_number: null,
  line_items: [
    { description: "Toner", qty: "3", unit_price: 1450 },
    { description: "Router", qty: 5, unit_price: 3500 },
    { description: "Keyboard", qty: 1, unit_price: 650 },
  ],
  total: 22500,
};

const sample3 = {
  invoice_number: "INV-6049",
  invoice_date: "2026-12-15",
  vendor: "Sunrise Textiles",
  currency: "Rupees",
  po_number: null,
  line_items: [
    { description: "Keyboard", qty: 4, unit_price: 650 },
    { description: "Mouse", qty: 4, unit_price: 800 },
  ],
  total: 5800,
};

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(message);
}

function selfCheck(): void {
  assert(validate(sample1).length === 0, "sample 1 should pass");

  const offByOneCent = structuredClone(sample1);
  offByOneCent.total = 8650.01;
  assert(validate(offByOneCent).length === 0, "difference of 0.01 must pass");

  const offByTwoCents = structuredClone(sample1);
  offByTwoCents.total = 8650.02;
  assert(
    validate(offByTwoCents).some((error) => error.field === "total"),
    "difference of 0.02 must fail",
  );

  const zeroQty = structuredClone(sample1);
  zeroQty.line_items[0].qty = 0;
  zeroQty.total = 5450;
  assert(
    validate(zeroQty).some((error) => error.field === "line_items[0].qty"),
    "qty of 0 must fail",
  );

  const freeItem = structuredClone(sample1);
  freeItem.line_items[0].unit_price = 0;
  freeItem.total = 5450;
  assert(validate(freeItem).length === 0, "unit_price of 0 must pass");

  const badDate = structuredClone(sample1);
  badDate.invoice_date = "2026-02-31";
  assert(
    validate(badDate).some((error) => error.field === "invoice_date"),
    "impossible date must fail",
  );

  const missingPo = structuredClone(sample1) as Record<string, unknown>;
  delete missingPo.po_number;
  assert(
    validate(missingPo).some((error) => error.field === "po_number" && error.reason === "is required"),
    "missing po_number must fail even though null is allowed",
  );

  const nullPo = structuredClone(sample1);
  nullPo.po_number = null;
  assert(validate(nullPo).length === 0, "null po_number must pass");
}

function printValidation(label: string, output: unknown): ValidationError[] {
  const errors = validate(output);
  console.log(`=== ${label} ===`);
  console.log(JSON.stringify(errors, null, 2));
  return errors;
}

function printDecision(label: string, decision: InvoiceDecision): void {
  const invoice = isRecord(decision.invoice) ? decision.invoice : {};
  console.log(`=== ${label} ===`);
  console.log(
    JSON.stringify(
      {
        disposition: decision.disposition,
        model_calls: decision.model_calls,
        retries: decision.retries,
        invoice_number: invoice.invoice_number ?? null,
        errors: decision.errors,
      },
      null,
      2,
    ),
  );
}

function main(): void {
  selfCheck();

  printValidation("Sample 1 INV-4377", sample1);
  const sample2Errors = printValidation("Sample 2 INV-9018", sample2);
  const sample3Errors = printValidation("Sample 3 INV-6049", sample3);

  console.log("=== build_retry_message(Sample 2) ===");
  console.log(build_retry_message(sample2Errors));
  console.log("=== build_retry_message(Sample 3) ===");
  console.log(build_retry_message(sample3Errors));

  stubModelReplies([sample3, sample2, sample1]);
  const accepted = runInvoiceLoop("Extract the invoice as JSON.");
  const acceptedPrompts = takeStubbedPrompts();
  assert(accepted.disposition === "accepted", "loop should accept the third reply");
  assert(accepted.model_calls === 3 && accepted.retries === 2, "acceptance used 2 retries");
  assert(acceptedPrompts[1].includes("currency"), "first retry should cite the currency error");
  assert(acceptedPrompts[2].includes("line_items[0].qty"), "second retry should cite the qty error");
  printDecision("retry loop: invalid, invalid, then valid", accepted);

  stubModelReplies([sample2, sample3, sample2]);
  const review = runInvoiceLoop("Extract the invoice as JSON.");
  const reviewPrompts = takeStubbedPrompts();
  assert(review.disposition === "human_review", "loop should escalate after 2 retries");
  assert(review.model_calls === 3 && review.retries === 2, "review used exactly 2 retries");
  assert(reviewPrompts.length === 3, "human review must not call the model a fourth time");
  printDecision("retry loop: still invalid after 2 retries", review);
}

const entry = process.argv[1];
if (entry && import.meta.url === pathToFileURL(entry).href) {
  main();
}
