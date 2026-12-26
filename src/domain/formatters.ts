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
 * Formata um inteiro como número simples `pt-BR` sem prefixo `R$` e sem casas decimais.
 * Exemplos: `0` -> `"0"`, `7` -> `"7"`, `1250` -> `"1.250"`.
 */
export function formatIntegerPtBr(value: number): string {
  if (!Number.isFinite(value)) {
    return '0';
  }
  const intValue = Math.trunc(value);
  const isNegative = intValue < 0;
  const absDigits = Math.abs(intValue).toString(10);
  const grouped = groupThousandsPtBr(absDigits);
  return isNegative ? `-${grouped}` : grouped;
}

/**
 * Formata um inteiro em centavos como moeda BRL `pt-BR` com espaço ASCII `0x20` (`"R$ "`).
 * Exemplos: `0` -> `"R$ 0,00"`, `1596` -> `"R$ 15,96"`, `500000` -> `"R$ 5.000,00"`.
 */
export function formatCentsToBrl(cents: number): string {
  if (!Number.isFinite(cents)) {
    return `R$${ASCII_SPACE}0,00`;
  }
  const intCents = Math.trunc(cents);
  const isNegative = intCents < 0;
  const absCents = Math.abs(intCents);
  const reais = Math.floor(absCents / 100);
  const remainder = absCents % 100;
  const formattedReais = groupThousandsPtBr(reais.toString(10));
  const formattedCents = remainder.toString(10).padStart(2, '0');
  const prefix = isNegative ? `-R$${ASCII_SPACE}` : `R$${ASCII_SPACE}`;
  return `${prefix}${formattedReais},${formattedCents}`;
}
