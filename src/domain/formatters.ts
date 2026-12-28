import { CALCULATOR_LIMITS } from '../contracts';

/**
 * Formatadores puros `pt-BR` sem dependência de `Intl.NumberFormat`,
 * garantindo separador de milhar `.`, decimal `,` e espaço ASCII `0x20`
 * idênticos no Android, iOS e Node/Jest.
 */

const ASCII_SPACE = ' ';

function groupThousandsPtBr(digits: string): string {
  const parts: string[] = [];
  for (let end = digits.length; end > 0; end -= 3) {
    const start = Math.max(0, end - 3);
    parts.push(digits.slice(start, end));
  }
  return parts.reverse().join('.');
}

/**
 * Formata um `bigint` como número simples `pt-BR` sem prefixo `R$` e sem casas decimais.
 */
export function formatBigIntPtBr(value: bigint): string {
  const isNegative = value < 0n;
  const absDigits = (isNegative ? -value : value).toString(10);
  const grouped = groupThousandsPtBr(absDigits);
  return isNegative ? `-${grouped}` : grouped;
}

/**
 * Formata um `bigint` em centésimos como número `pt-BR` sem prefixo `R$`:
 * - inteiro limpo quando não há fração (`0n` -> `"0"`, `1200n` -> `"12"`, `125000n` -> `"1.250"`);
 * - 1 casa decimal sem zero supérfluo à direita (`1250n` -> `"12,5"`, `50n` -> `"0,5"`);
 * - 2 casas decimais quando centésimos não são múltiplos de 10 (`1275n` -> `"12,75"`, `5n` -> `"0,05"`).
 */
export function formatHundredthsPtBr(hundredths: bigint): string {
  const isNegative = hundredths < 0n;
  const absHundredths = isNegative ? -hundredths : hundredths;
  const intPart = absHundredths / 100n;
  const frac = absHundredths % 100n;
  const formattedInt = groupThousandsPtBr(intPart.toString(10));
  const sign = isNegative ? '-' : '';

  if (frac === 0n) {
    return `${sign}${formattedInt}`;
  }

  if (frac % 10n === 0n) {
    return `${sign}${formattedInt},${(frac / 10n).toString(10)}`;
  }

  return `${sign}${formattedInt},${frac.toString(10).padStart(2, '0')}`;
}

/**
 * Formata um `bigint` em centavos como moeda BRL `pt-BR` com espaço ASCII `0x20` (`"R$ "`),
 * preservando precisão exata de centavos mesmo acima de `Number.MAX_SAFE_INTEGER`.
 */
export function formatBigIntCentsToBrl(cents: bigint): string {
  const isNegative = cents < 0n;
  const absCents = isNegative ? -cents : cents;
  const reais = absCents / 100n;
  const remainder = absCents % 100n;
  const formattedReais = groupThousandsPtBr(reais.toString(10));
  const formattedCents = remainder.toString(10).padStart(2, '0');
  const prefix = isNegative ? `-R$${ASCII_SPACE}` : `R$${ASCII_SPACE}`;
  return `${prefix}${formattedReais},${formattedCents}`;
}

/**
 * Formata um inteiro como número simples `pt-BR` sem prefixo `R$` e sem casas decimais.
 * Exemplos: `0` -> `"0"`, `7` -> `"7"`, `1250` -> `"1.250"`.
 */
export function formatIntegerPtBr(value: number): string {
  if (!Number.isFinite(value)) {
    return '0';
  }
  return formatBigIntPtBr(BigInt(Math.trunc(value)));
}

/**
 * Formata um inteiro em centavos como moeda BRL `pt-BR` com espaço ASCII `0x20` (`"R$ "`).
 * Exemplos: `0` -> `"R$ 0,00"`, `1596` -> `"R$ 15,96"`, `500000` -> `"R$ 5.000,00"`.
 */
export function formatCentsToBrl(cents: number): string {
  if (!Number.isFinite(cents)) {
    return `R$${ASCII_SPACE}0,00`;
  }
  return formatBigIntCentsToBrl(BigInt(Math.trunc(cents)));
}

/**
 * Formata um código ou soma de códigos (inteiro ou decimal até 2 casas) em `pt-BR` sem `R$`.
 * Exemplos: `12` -> `"12"`, `12.5` -> `"12,5"`, `12.75` -> `"12,75"`, `0.05` -> `"0,05"`.
 */
export function formatCodePtBr(value: number): string {
  if (!Number.isFinite(value)) {
    return '0';
  }
  const hundredths = BigInt(Math.round(value * CALCULATOR_LIMITS.CODE_SCALE));
  return formatHundredthsPtBr(hundredths);
}

/**
 * Calcula e formata com precisão `BigInt` o subtotal de um item (`code × quantity`) em `pt-BR` sem `R$`.
 * Exemplo: `code = 12.1, quantity = 3` -> `"36,3"`.
 */
export function formatCodeSubtotalPtBr(code: number, quantity: number): string {
  if (!Number.isFinite(code) || !Number.isFinite(quantity)) {
    return '0';
  }
  const codeHundredths = BigInt(Math.round(code * CALCULATOR_LIMITS.CODE_SCALE));
  const quantityBig = BigInt(Math.trunc(quantity));
  return formatHundredthsPtBr(codeHundredths * quantityBig);
}
