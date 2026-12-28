import {
  CALCULATOR_LIMITS,
  EMPTY_REPORT_SUMMARY,
  type CalculatorEngine,
  type CodeItem,
  type CodeValidationResult,
  type ReportSummary,
  type SessionCacheRepository,
} from '../../src/contracts';

function groupThousandsPtBr(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function toCodeHundredths(value: number): number {
  return Math.round(value * CALCULATOR_LIMITS.CODE_SCALE);
}

function formatHundredthsPtBr(hundredths: bigint): string {
  const safe = hundredths < 0n ? 0n : hundredths;
  const intPart = safe / 100n;
  const fracPart = safe % 100n;
  const formattedInt = groupThousandsPtBr(intPart.toString(10));

  if (fracPart === 0n) {
    return formattedInt;
  }
  if (fracPart % 10n === 0n) {
    return `${formattedInt},${(fracPart / 10n).toString(10)}`;
  }
  return `${formattedInt},${fracPart.toString(10).padStart(2, '0')}`;
}

function formatCentsBigIntToBrl(cents: bigint): string {
  const safe = cents < 0n ? 0n : cents;
  const reais = safe / 100n;
  const centavos = (safe % 100n).toString(10).padStart(2, '0');
  return `R$ ${groupThousandsPtBr(reais.toString(10))},${centavos}`;
}

function formatIntegerPtBr(value: number): string {
  const safe = Math.max(0, Math.trunc(value));
  return groupThousandsPtBr(String(safe));
}

function formatCentsToBrl(cents: number): string {
  const safe = Math.max(0, Math.trunc(cents));
  return formatCentsBigIntToBrl(BigInt(safe));
}

function formatCodePtBr(value: number): string {
  return formatHundredthsPtBr(BigInt(Math.max(0, toCodeHundredths(value))));
}

function formatCodeSubtotalPtBr(code: number, quantity: number): string {
  const subtotalHundredths =
    BigInt(Math.max(0, toCodeHundredths(code))) * BigInt(Math.max(0, Math.trunc(quantity)));
  return formatHundredthsPtBr(subtotalHundredths);
}

/** Fake determinístico aderente ao contrato `CalculatorEngine` v1.1 para testes isolados da UI (#14). */
export function createFakeCalculatorEngine(): CalculatorEngine {
  return {
    parsePositiveCode(rawInput: string): CodeValidationResult {
      const trimmed = rawInput.trim();
      if (trimmed.length === 0) {
        return {
          ok: false,
          reason: 'EMPTY',
          message: 'Informe um código numérico positivo.',
        };
      }
      if (/^-\d+(?:[.,]\d+)?$/.test(trimmed)) {
        return {
          ok: false,
          reason: 'NON_POSITIVE',
          message: 'O código deve ser maior que zero.',
        };
      }
      if (/^\d+[.,]\d{3,}$/.test(trimmed)) {
        return {
          ok: false,
          reason: 'TOO_MANY_DECIMALS',
          message: 'Use no máximo 2 casas decimais (ex.: 12,5 ou 12,75).',
        };
      }
      const match = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(trimmed);
      if (!match) {
        return {
          ok: false,
          reason: 'INVALID_FORMAT',
          message: 'Digite um número válido com até 2 casas decimais (ex.: 250 ou 12,5).',
        };
      }

      const intDigits = match[1] ?? '0';
      const fracDigits = match[2] ?? '';
      const intNormalized = intDigits.replace(/^0+/, '') || '0';
      if (intNormalized.length > CALCULATOR_LIMITS.MAX_INTEGER_DIGITS) {
        return {
          ok: false,
          reason: 'EXCEEDS_MAX_LIMIT',
          message: 'O código deve ser no máximo 999.999.999,99.',
        };
      }

      const fracPadded = fracDigits.padEnd(2, '0');
      const hundredths =
        Number.parseInt(intNormalized, 10) * CALCULATOR_LIMITS.CODE_SCALE +
        Number.parseInt(fracPadded, 10);

      if (hundredths > CALCULATOR_LIMITS.MAX_CODE_HUNDREDTHS) {
        return {
          ok: false,
          reason: 'EXCEEDS_MAX_LIMIT',
          message: 'O código deve ser no máximo 999.999.999,99.',
        };
      }
      if (hundredths < CALCULATOR_LIMITS.MIN_CODE_HUNDREDTHS) {
        return {
          ok: false,
          reason: 'NON_POSITIVE',
          message: 'O código deve ser maior que zero.',
        };
      }

      return { ok: true, code: hundredths / CALCULATOR_LIMITS.CODE_SCALE };
    },

    addOrIncrementCode(items: readonly CodeItem[], code: number): CodeItem[] {
      const targetKey = toCodeHundredths(code);
      const normalizedCode = targetKey / CALCULATOR_LIMITS.CODE_SCALE;
      const index = items.findIndex((item) => toCodeHundredths(item.code) === targetKey);
      if (index >= 0) {
        return items.map((item) =>
          toCodeHundredths(item.code) === targetKey
            ? {
                code: normalizedCode,
                quantity: Math.min(item.quantity + 1, CALCULATOR_LIMITS.MAX_ITEM_QUANTITY),
              }
            : { ...item }
        );
      }
      if (items.length >= CALCULATOR_LIMITS.MAX_STACK_ITEMS) {
        return items.map((item) => ({ ...item }));
      }
      return [{ code: normalizedCode, quantity: 1 }, ...items.map((item) => ({ ...item }))];
    },

    incrementQuantity(items: readonly CodeItem[], code: number): CodeItem[] {
      const targetKey = toCodeHundredths(code);
      return items.map((item) =>
        toCodeHundredths(item.code) === targetKey
          ? {
              code: item.code,
              quantity: Math.min(item.quantity + 1, CALCULATOR_LIMITS.MAX_ITEM_QUANTITY),
            }
          : { ...item }
      );
    },

    decrementQuantity(items: readonly CodeItem[], code: number): CodeItem[] {
      const targetKey = toCodeHundredths(code);
      const next: CodeItem[] = [];
      for (const item of items) {
        if (toCodeHundredths(item.code) !== targetKey) {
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
      let sumHundredths = 0n;
      for (const item of items) {
        sumHundredths += BigInt(toCodeHundredths(item.code)) * BigInt(item.quantity);
      }

      const quadrupledCentsBig = sumHundredths * 4n;
      const percent57CentsBig = (sumHundredths * 228n + 50n) / 100n;
      const percent50CentsBig = sumHundredths * 2n;

      return {
        codesSum: Number(sumHundredths) / 100,
        quadrupledCents: Number(quadrupledCentsBig),
        percent57Cents: Number(percent57CentsBig),
        percent50Cents: Number(percent50CentsBig),
        formattedCodesSum: formatHundredthsPtBr(sumHundredths),
        formattedQuadrupled: formatCentsBigIntToBrl(quadrupledCentsBig),
        formattedPercent57: formatCentsBigIntToBrl(percent57CentsBig),
        formattedPercent50: formatCentsBigIntToBrl(percent50CentsBig),
      };
    },

    formatIntegerPtBr,
    formatCentsToBrl,
    formatCodePtBr,
    formatCodeSubtotalPtBr,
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
