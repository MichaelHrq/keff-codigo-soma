import {
  CALCULATOR_LIMITS,
  EMPTY_REPORT_SUMMARY,
  type CalculatorEngine,
  type CodeItem,
  type CodeValidationResult,
  type ReportSummary,
} from '../contracts';
import {
  formatBigIntCentsToBrl,
  formatBigIntPtBr,
  formatCentsToBrl,
  formatIntegerPtBr,
} from './formatters';

const NEGATIVE_INTEGER_REGEX = /^-\d+$/;
const POSITIVE_DIGITS_REGEX = /^\d+$/;
const MAX_CODE_DIGITS = CALCULATOR_LIMITS.MAX_CODE_VALUE.toString(10).length;

const CENTS_PER_REAL_QUADRUPLED = 400n; // S * 4 reais = S * 400 centavos
const CENTS_PER_UNIT_PERCENT_57 = 228n; // 57% de (S * 400) = S * 228 centavos
const CENTS_PER_UNIT_PERCENT_50 = 200n; // 50% de (S * 400) = S * 200 centavos

function isValidCode(code: number): boolean {
  return (
    Number.isInteger(code) &&
    code >= CALCULATOR_LIMITS.MIN_CODE_VALUE &&
    code <= CALCULATOR_LIMITS.MAX_CODE_VALUE
  );
}

function cloneItems(items: readonly CodeItem[]): CodeItem[] {
  return items.map((item) => ({ code: item.code, quantity: item.quantity }));
}

export function createCalculatorEngine(): CalculatorEngine {
  return {
    parsePositiveCode(rawInput: string): CodeValidationResult {
      const trimmed = rawInput.trim();

      if (trimmed.length === 0) {
        return {
          ok: false,
          reason: 'EMPTY',
          message: 'Informe um código inteiro positivo.',
        };
      }

      if (NEGATIVE_INTEGER_REGEX.test(trimmed)) {
        return {
          ok: false,
          reason: 'NON_POSITIVE',
          message: 'O código deve ser um número inteiro maior que zero.',
        };
      }

      if (!POSITIVE_DIGITS_REGEX.test(trimmed)) {
        return {
          ok: false,
          reason: 'NOT_AN_INTEGER',
          message: 'Digite apenas números inteiros (sem decimais, letras ou símbolos).',
        };
      }

      const normalized = trimmed.replace(/^0+/, '');
      if (normalized.length === 0) {
        return {
          ok: false,
          reason: 'NON_POSITIVE',
          message: 'O código deve ser um número inteiro maior que zero.',
        };
      }

      if (normalized.length > MAX_CODE_DIGITS) {
        return {
          ok: false,
          reason: 'EXCEEDS_MAX_LIMIT',
          message: `O código deve ser no máximo ${formatIntegerPtBr(CALCULATOR_LIMITS.MAX_CODE_VALUE)}.`,
        };
      }

      const parsed = Number.parseInt(normalized, 10);
      if (!Number.isSafeInteger(parsed) || parsed > CALCULATOR_LIMITS.MAX_CODE_VALUE) {
        return {
          ok: false,
          reason: 'EXCEEDS_MAX_LIMIT',
          message: `O código deve ser no máximo ${formatIntegerPtBr(CALCULATOR_LIMITS.MAX_CODE_VALUE)}.`,
        };
      }

      return { ok: true, code: parsed };
    },

    addOrIncrementCode(items: readonly CodeItem[], code: number): CodeItem[] {
      if (!isValidCode(code)) {
        return cloneItems(items);
      }

      const existingIndex = items.findIndex((item) => item.code === code);
      if (existingIndex !== -1) {
        return items.map((item, idx) =>
          idx === existingIndex
            ? {
                code: item.code,
                quantity: Math.min(item.quantity + 1, CALCULATOR_LIMITS.MAX_ITEM_QUANTITY),
              }
            : { code: item.code, quantity: item.quantity }
        );
      }

      if (items.length >= CALCULATOR_LIMITS.MAX_STACK_ITEMS) {
        return cloneItems(items);
      }

      return [{ code, quantity: 1 }, ...cloneItems(items)];
    },

    incrementQuantity(items: readonly CodeItem[], code: number): CodeItem[] {
      return items.map((item) =>
        item.code === code
          ? {
              code: item.code,
              quantity: Math.min(item.quantity + 1, CALCULATOR_LIMITS.MAX_ITEM_QUANTITY),
            }
          : { code: item.code, quantity: item.quantity }
      );
    },

    decrementQuantity(items: readonly CodeItem[], code: number): CodeItem[] {
      const next: CodeItem[] = [];
      for (const item of items) {
        if (item.code === code) {
          const updatedQty = item.quantity - 1;
          if (updatedQty > 0) {
            next.push({ code: item.code, quantity: updatedQty });
          }
        } else {
          next.push({ code: item.code, quantity: item.quantity });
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

      let codesSumBig = 0n;
      for (const item of items) {
        if (
          !Number.isInteger(item.code) ||
          !Number.isInteger(item.quantity) ||
          item.code < CALCULATOR_LIMITS.MIN_CODE_VALUE ||
          item.quantity < 1
        ) {
          continue;
        }
        codesSumBig += BigInt(item.code) * BigInt(item.quantity);
      }

      if (codesSumBig === 0n) {
        return EMPTY_REPORT_SUMMARY;
      }

      const quadrupledCentsBig = codesSumBig * CENTS_PER_REAL_QUADRUPLED;
      const percent57CentsBig = codesSumBig * CENTS_PER_UNIT_PERCENT_57;
      const percent50CentsBig = codesSumBig * CENTS_PER_UNIT_PERCENT_50;

      return {
        codesSum: Number(codesSumBig),
        quadrupledCents: Number(quadrupledCentsBig),
        percent57Cents: Number(percent57CentsBig),
        percent50Cents: Number(percent50CentsBig),
        formattedCodesSum: formatBigIntPtBr(codesSumBig),
        formattedQuadrupled: formatBigIntCentsToBrl(quadrupledCentsBig),
        formattedPercent57: formatBigIntCentsToBrl(percent57CentsBig),
        formattedPercent50: formatBigIntCentsToBrl(percent50CentsBig),
      };
    },

    formatIntegerPtBr,
    formatCentsToBrl,
  };
}
