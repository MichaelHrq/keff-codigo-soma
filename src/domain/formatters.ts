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
