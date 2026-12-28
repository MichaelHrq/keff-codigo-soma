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
  formatCentsToBrl,
  formatCodePtBr,
  formatCodeSubtotalPtBr,
  formatHundredthsPtBr,
  formatIntegerPtBr,
} from './formatters';

const NEGATIVE_NUMBER_REGEX = /^-\d+(?:[.,]\d+)?$/;
const TOO_MANY_DECIMALS_REGEX = /^\d+[.,]\d{3,}$/;
const DECIMAL_CODE_REGEX = /^(\d+)(?:[.,](\d{1,2}))?$/;

const HUNDREDTHS_TOLERANCE = 1e-6;
const QUADRUPLED_CENTS_FACTOR = 4n; // (S_100 / 100) * 4 reais = S_100 * 4 centavos
const CASH_43_PERCENT_NUMERATOR = 172n; // 43% de (4 * S_100) = (S_100 * 172) / 100 centavos
const CASH_HALF_UP_BIAS = 50n;
const CASH_PERCENT_DENOMINATOR = 100n;
const PERCENT_50_CENTS_FACTOR = 2n; // 50% de (4 * S_100) = S_100 * 2 centavos

const EMPTY_CALCULATED_SUMMARY: ReportSummary = {
  ...EMPTY_REPORT_SUMMARY,
  formattedCodesSum: '0,00',
};

function toValidCodeHundredths(code: number): number | null {
  if (typeof code !== 'number' || !Number.isFinite(code)) {
    return null;
  }

  const scaled = code * CALCULATOR_LIMITS.CODE_SCALE;
  const hundredths = Math.round(scaled);

  if (
    Math.abs(scaled - hundredths) > HUNDREDTHS_TOLERANCE ||
    hundredths < CALCULATOR_LIMITS.MIN_CODE_HUNDREDTHS ||
    hundredths > CALCULATOR_LIMITS.MAX_CODE_HUNDREDTHS
  ) {
    return null;
  }

  return hundredths;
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
          message: 'Informe um código numérico positivo.',
        };
      }

      if (NEGATIVE_NUMBER_REGEX.test(trimmed)) {
        return {
          ok: false,
          reason: 'NON_POSITIVE',
          message: 'O código deve ser maior que zero.',
        };
      }

      if (TOO_MANY_DECIMALS_REGEX.test(trimmed)) {
        return {
          ok: false,
          reason: 'TOO_MANY_DECIMALS',
          message: 'Use no máximo 2 casas decimais (ex.: 12,5 ou 12,75).',
        };
      }

      const match = DECIMAL_CODE_REGEX.exec(trimmed);
      if (match === null) {
        return {
          ok: false,
          reason: 'INVALID_FORMAT',
          message: 'Digite um número válido com até 2 casas decimais (ex.: 250 ou 12,5).',
        };
      }

      const intDigits = match[1] ?? '';
      const fracDigits = match[2] ?? '';
      const intNormalized = intDigits.replace(/^0+/, '') || '0';

      if (intNormalized.length > CALCULATOR_LIMITS.MAX_INTEGER_DIGITS) {
        return {
          ok: false,
          reason: 'EXCEEDS_MAX_LIMIT',
          message: `O código deve ser no máximo ${formatCodePtBr(CALCULATOR_LIMITS.MAX_DECIMAL_CODE_VALUE)}.`,
        };
      }

      const fracPadded = fracDigits.padEnd(CALCULATOR_LIMITS.MAX_DECIMAL_PLACES, '0');
      const hundredths =
        Number.parseInt(intNormalized, 10) * CALCULATOR_LIMITS.CODE_SCALE +
        Number.parseInt(fracPadded, 10);

      if (!Number.isSafeInteger(hundredths) || hundredths > CALCULATOR_LIMITS.MAX_CODE_HUNDREDTHS) {
        return {
          ok: false,
          reason: 'EXCEEDS_MAX_LIMIT',
          message: `O código deve ser no máximo ${formatCodePtBr(CALCULATOR_LIMITS.MAX_DECIMAL_CODE_VALUE)}.`,
        };
      }

      if (hundredths === 0) {
        return {
          ok: false,
          reason: 'NON_POSITIVE',
          message: 'O código deve ser maior que zero.',
        };
      }

      return { ok: true, code: hundredths / CALCULATOR_LIMITS.CODE_SCALE };
    },

    addOrIncrementCode(items: readonly CodeItem[], code: number): CodeItem[] {
      const targetHundredths = toValidCodeHundredths(code);
      if (targetHundredths === null) {
        return cloneItems(items);
      }

      const normalizedCode = targetHundredths / CALCULATOR_LIMITS.CODE_SCALE;
      const existingIndex = items.findIndex(
        (item) => toValidCodeHundredths(item.code) === targetHundredths
      );

      if (existingIndex !== -1) {
        return items.map((item, idx) =>
          idx === existingIndex
            ? {
                code: normalizedCode,
                quantity: Math.min(item.quantity + 1, CALCULATOR_LIMITS.MAX_ITEM_QUANTITY),
              }
            : { code: item.code, quantity: item.quantity }
        );
      }

      if (items.length >= CALCULATOR_LIMITS.MAX_STACK_ITEMS) {
        return cloneItems(items);
      }

      return [{ code: normalizedCode, quantity: 1 }, ...cloneItems(items)];
    },

    incrementQuantity(items: readonly CodeItem[], code: number): CodeItem[] {
      const targetHundredths = toValidCodeHundredths(code);
      if (targetHundredths === null) {
        return cloneItems(items);
      }

      return items.map((item) =>
        toValidCodeHundredths(item.code) === targetHundredths
          ? {
              code: targetHundredths / CALCULATOR_LIMITS.CODE_SCALE,
              quantity: Math.min(item.quantity + 1, CALCULATOR_LIMITS.MAX_ITEM_QUANTITY),
            }
          : { code: item.code, quantity: item.quantity }
      );
    },

    decrementQuantity(items: readonly CodeItem[], code: number): CodeItem[] {
      const targetHundredths = toValidCodeHundredths(code);
      if (targetHundredths === null) {
        return cloneItems(items);
      }

      const next: CodeItem[] = [];
      for (const item of items) {
        if (toValidCodeHundredths(item.code) === targetHundredths) {
          const updatedQty = item.quantity - 1;
          if (updatedQty > 0) {
            next.push({
              code: targetHundredths / CALCULATOR_LIMITS.CODE_SCALE,
              quantity: updatedQty,
            });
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
        return EMPTY_CALCULATED_SUMMARY;
      }

      let totalHundredthsBig = 0n;
      for (const item of items) {
        const codeHundredths = toValidCodeHundredths(item.code);
        if (
          codeHundredths === null ||
          !Number.isInteger(item.quantity) ||
          item.quantity < 1 ||
          item.quantity > CALCULATOR_LIMITS.MAX_ITEM_QUANTITY
        ) {
          continue;
        }
        totalHundredthsBig += BigInt(codeHundredths) * BigInt(item.quantity);
      }

      if (totalHundredthsBig === 0n) {
        return EMPTY_CALCULATED_SUMMARY;
      }

      const quadrupledCentsBig = totalHundredthsBig * QUADRUPLED_CENTS_FACTOR;
      const cashPercentCentsBig =
        (totalHundredthsBig * CASH_43_PERCENT_NUMERATOR + CASH_HALF_UP_BIAS) /
        CASH_PERCENT_DENOMINATOR;
      const percent50CentsBig = totalHundredthsBig * PERCENT_50_CENTS_FACTOR;

      return {
        codesSum: Number(totalHundredthsBig) / CALCULATOR_LIMITS.CODE_SCALE,
        quadrupledCents: Number(quadrupledCentsBig),
        percent57Cents: Number(cashPercentCentsBig),
        percent50Cents: Number(percent50CentsBig),
        formattedCodesSum: formatHundredthsPtBr(totalHundredthsBig),
        formattedQuadrupled: formatBigIntCentsToBrl(quadrupledCentsBig),
        formattedPercent57: formatBigIntCentsToBrl(cashPercentCentsBig),
        formattedPercent50: formatBigIntCentsToBrl(percent50CentsBig),
      };
    },

    formatIntegerPtBr,
    formatCentsToBrl,
    formatCodePtBr,
    formatCodeSubtotalPtBr,
  };
}
