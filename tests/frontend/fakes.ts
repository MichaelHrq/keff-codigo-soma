import {
  CALCULATOR_LIMITS,
  EMPTY_REPORT_SUMMARY,
  type CalculatorEngine,
  type CodeItem,
  type CodeValidationResult,
  type ReportSummary,
  type SessionCacheRepository,
} from '../../src/contracts';

function formatIntegerPtBr(value: number): string {
  const safe = Math.max(0, Math.trunc(value));
  return String(safe).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function formatCentsToBrl(cents: number): string {
  const safe = Math.max(0, Math.trunc(cents));
  const reais = Math.floor(safe / 100);
  const centavos = String(safe % 100).padStart(2, '0');
  return `R$ ${formatIntegerPtBr(reais)},${centavos}`;
}

/** Fake determinístico aderente ao contrato `CalculatorEngine` para testes isolados da UI (#3). */
export function createFakeCalculatorEngine(): CalculatorEngine {
  return {
    parsePositiveCode(rawInput: string): CodeValidationResult {
      const trimmed = rawInput.trim();
      if (trimmed.length === 0) {
        return {
          ok: false,
          reason: 'EMPTY',
          message: 'Informe um código numérico maior que zero.',
        };
      }
      if (!/^[+-]?\d+$/.test(trimmed)) {
        return {
          ok: false,
          reason: 'NOT_AN_INTEGER',
          message: 'Digite apenas números inteiros positivos.',
        };
      }
      const parsed = Number.parseInt(trimmed, 10);
      if (parsed <= 0) {
        return {
          ok: false,
          reason: 'NON_POSITIVE',
          message: 'O código deve ser um número maior que zero.',
        };
      }
      if (parsed > CALCULATOR_LIMITS.MAX_CODE_VALUE) {
        return {
          ok: false,
          reason: 'EXCEEDS_MAX_LIMIT',
          message: 'O código excede o limite permitido.',
        };
      }
      return { ok: true, code: parsed };
    },

    addOrIncrementCode(items: readonly CodeItem[], code: number): CodeItem[] {
      const index = items.findIndex((item) => item.code === code);
      if (index >= 0) {
        return items.map((item) =>
          item.code === code
            ? {
                code: item.code,
                quantity: Math.min(item.quantity + 1, CALCULATOR_LIMITS.MAX_ITEM_QUANTITY),
              }
            : { ...item }
        );
      }
      if (items.length >= CALCULATOR_LIMITS.MAX_STACK_ITEMS) {
        return items.map((item) => ({ ...item }));
      }
      return [{ code, quantity: 1 }, ...items.map((item) => ({ ...item }))];
    },

    incrementQuantity(items: readonly CodeItem[], code: number): CodeItem[] {
      return items.map((item) =>
        item.code === code
          ? {
              code: item.code,
              quantity: Math.min(item.quantity + 1, CALCULATOR_LIMITS.MAX_ITEM_QUANTITY),
            }
          : { ...item }
      );
    },

    decrementQuantity(items: readonly CodeItem[], code: number): CodeItem[] {
      const next: CodeItem[] = [];
      for (const item of items) {
        if (item.code !== code) {
          next.push({ ...item });
          continue;
        }
        const nextQty = item.quantity - 1;
        if (nextQty > 0) {
          next.push({ code: item.code, quantity: nextQty });
        }
      }
      return next;
    },

    clearAll(): CodeItem[] {
      return [];
    },

    calculateReports(items: readonly CodeItem[]): ReportSummary {
      if (items.length === 0) {
        return EMPTY_REPORT_SUMMARY;
      }
      const codesSum = items.reduce((acc, item) => acc + item.code * item.quantity, 0);
      const quadrupledCents = codesSum * 400;
      const percent57Cents = codesSum * 228;
      const percent50Cents = codesSum * 200;

      return {
        codesSum,
        quadrupledCents,
        percent57Cents,
        percent50Cents,
        formattedCodesSum: formatIntegerPtBr(codesSum),
        formattedQuadrupled: formatCentsToBrl(quadrupledCents),
        formattedPercent57: formatCentsToBrl(percent57Cents),
        formattedPercent50: formatCentsToBrl(percent50Cents),
      };
    },

    formatIntegerPtBr,
    formatCentsToBrl,
  };
}

export interface FakeCacheRepository extends SessionCacheRepository {
  readonly loadLastSession: jest.Mock<Promise<CodeItem[]>, []>;
  readonly saveLastSession: jest.Mock<Promise<void>, [readonly CodeItem[]]>;
  readonly clearLastSession: jest.Mock<Promise<void>, []>;
}

export function createFakeCacheRepository(
  initialItems: readonly CodeItem[] = []
): FakeCacheRepository {
  let stored: CodeItem[] = initialItems.map((item) => ({ ...item }));

  return {
    loadLastSession: jest.fn(async () => stored.map((item) => ({ ...item }))),
    saveLastSession: jest.fn(async (items: readonly CodeItem[]) => {
      stored = items.map((item) => ({ ...item }));
    }),
    clearLastSession: jest.fn(async () => {
      stored = [];
    }),
  };
}
