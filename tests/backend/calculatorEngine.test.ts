import { CALCULATOR_LIMITS, EMPTY_REPORT_SUMMARY, type CodeItem } from '../../src/contracts';
import { calculatorEngine } from '../../src/domain';

describe('calculatorEngine', () => {
  describe('parsePositiveCode', () => {
    it('rejeita entrada vazia ou apenas espaços', () => {
      expect(calculatorEngine.parsePositiveCode('')).toMatchObject({ ok: false, reason: 'EMPTY' });
      expect(calculatorEngine.parsePositiveCode('   \t\n ')).toMatchObject({ ok: false, reason: 'EMPTY' });
    });

    it('rejeita zero e números negativos', () => {
      expect(calculatorEngine.parsePositiveCode('0')).toMatchObject({ ok: false, reason: 'NON_POSITIVE' });
      expect(calculatorEngine.parsePositiveCode('0000')).toMatchObject({ ok: false, reason: 'NON_POSITIVE' });
      expect(calculatorEngine.parsePositiveCode('-0')).toMatchObject({ ok: false, reason: 'NON_POSITIVE' });
      expect(calculatorEngine.parsePositiveCode('-5')).toMatchObject({ ok: false, reason: 'NON_POSITIVE' });
      expect(calculatorEngine.parsePositiveCode('  -42  ')).toMatchObject({ ok: false, reason: 'NON_POSITIVE' });
    });

    it('rejeita decimais, letras, sinais inválidos e símbolos', () => {
      const invalidInputs = ['12.5', '12,5', 'abc', '10a', '-', '+', '+5', '1 2', '10#', 'R$10'];
      for (const raw of invalidInputs) {
        expect(calculatorEngine.parsePositiveCode(raw)).toMatchObject({
          ok: false,
          reason: 'NOT_AN_INTEGER',
        });
      }
    });

    it('rejeita códigos acima do limite máximo', () => {
      expect(calculatorEngine.parsePositiveCode('1000000000')).toMatchObject({
        ok: false,
        reason: 'EXCEEDS_MAX_LIMIT',
      });
      expect(calculatorEngine.parsePositiveCode('99999999999999999999')).toMatchObject({
        ok: false,
        reason: 'EXCEEDS_MAX_LIMIT',
      });
    });

    it('aceita inteiros positivos válidos e remove zeros à esquerda e espaços', () => {
      expect(calculatorEngine.parsePositiveCode('1')).toEqual({ ok: true, code: 1 });
      expect(calculatorEngine.parsePositiveCode('25')).toEqual({ ok: true, code: 25 });
      expect(calculatorEngine.parsePositiveCode('007')).toEqual({ ok: true, code: 7 });
      expect(calculatorEngine.parsePositiveCode('  0042  ')).toEqual({ ok: true, code: 42 });
      expect(calculatorEngine.parsePositiveCode('999999999')).toEqual({ ok: true, code: 999_999_999 });
    });
  });

  describe('empilhamento e controle de quantidade', () => {
    it('insere novo código no topo da pilha de forma imutável', () => {
      const initial: CodeItem[] = [{ code: 120, quantity: 1 }];
      const next = calculatorEngine.addOrIncrementCode(initial, 250);

      expect(next).toEqual([
        { code: 250, quantity: 1 },
        { code: 120, quantity: 1 },
      ]);
      // Não muta entrada original
      expect(initial).toEqual([{ code: 120, quantity: 1 }]);
    });

    it('soma +1 na quantidade de código repetido mantendo sua posição na pilha', () => {
      const initial: CodeItem[] = [
        { code: 300, quantity: 1 },
        { code: 200, quantity: 2 },
        { code: 100, quantity: 1 },
      ];

      const next = calculatorEngine.addOrIncrementCode(initial, 100);
      expect(next).toEqual([
        { code: 300, quantity: 1 },
        { code: 200, quantity: 2 },
        { code: 100, quantity: 2 },
      ]);
      expect(initial[2]?.quantity).toBe(1);
    });

    it('respeita MAX_ITEM_QUANTITY ao incrementar', () => {
      const initial: CodeItem[] = [{ code: 10, quantity: CALCULATOR_LIMITS.MAX_ITEM_QUANTITY }];
      expect(calculatorEngine.addOrIncrementCode(initial, 10)).toEqual([
        { code: 10, quantity: CALCULATOR_LIMITS.MAX_ITEM_QUANTITY },
      ]);
      expect(calculatorEngine.incrementQuantity(initial, 10)).toEqual([
        { code: 10, quantity: CALCULATOR_LIMITS.MAX_ITEM_QUANTITY },
      ]);
    });

    it('incrementQuantity soma +1 no item alvo e mantém inalterado se código não existir', () => {
      const initial: CodeItem[] = [
        { code: 50, quantity: 1 },
        { code: 20, quantity: 3 },
      ];
      expect(calculatorEngine.incrementQuantity(initial, 20)).toEqual([
        { code: 50, quantity: 1 },
        { code: 20, quantity: 4 },
      ]);
      expect(calculatorEngine.incrementQuantity(initial, 999)).toEqual(initial);
    });

    it('decrementQuantity subtrai -1 e remove o item automaticamente ao chegar a zero', () => {
      const initial: CodeItem[] = [
        { code: 50, quantity: 2 },
        { code: 20, quantity: 1 },
      ];

      const afterFirst = calculatorEngine.decrementQuantity(initial, 50);
      expect(afterFirst).toEqual([
        { code: 50, quantity: 1 },
        { code: 20, quantity: 1 },
      ]);

      const afterRemoving20 = calculatorEngine.decrementQuantity(afterFirst, 20);
      expect(afterRemoving20).toEqual([{ code: 50, quantity: 1 }]);

      const afterRemoving50 = calculatorEngine.decrementQuantity(afterRemoving20, 50);
      expect(afterRemoving50).toEqual([]);
    });

    it('clearAll retorna pilha vazia', () => {
      expect(calculatorEngine.clearAll()).toEqual([]);
    });
  });

  describe('calculateReports e formatação pt-BR (vetores oficiais e precisão inteira)', () => {
    it('retorna EMPTY_REPORT_SUMMARY para pilha vazia', () => {
      expect(calculatorEngine.calculateReports([])).toEqual(EMPTY_REPORT_SUMMARY);
    });

    it('calcula exatamente os vetores oficiais da arquitetura', () => {
      // [1 x 1]
      expect(calculatorEngine.calculateReports([{ code: 1, quantity: 1 }])).toEqual({
        codesSum: 1,
        quadrupledCents: 400,
        percent57Cents: 228,
        percent50Cents: 200,
        formattedCodesSum: '1',
        formattedQuadrupled: 'R$ 4,00',
        formattedPercent57: 'R$ 2,28',
        formattedPercent50: 'R$ 2,00',
      });

      // [7 x 1] — caso clássico de erro IEEE-754 (7 * 4 * 0.57 = 15.959999999999999)
      expect(calculatorEngine.calculateReports([{ code: 7, quantity: 1 }])).toEqual({
        codesSum: 7,
        quadrupledCents: 2800,
        percent57Cents: 1596,
        percent50Cents: 1400,
        formattedCodesSum: '7',
        formattedQuadrupled: 'R$ 28,00',
        formattedPercent57: 'R$ 15,96',
        formattedPercent50: 'R$ 14,00',
      });

      // [250 x 2, 750 x 1] -> S = 1250
      expect(
        calculatorEngine.calculateReports([
          { code: 250, quantity: 2 },
          { code: 750, quantity: 1 },
        ])
      ).toEqual({
        codesSum: 1250,
        quadrupledCents: 500_000,
        percent57Cents: 285_000,
        percent50Cents: 250_000,
        formattedCodesSum: '1.250',
        formattedQuadrupled: 'R$ 5.000,00',
        formattedPercent57: 'R$ 2.850,00',
        formattedPercent50: 'R$ 2.500,00',
      });
    });

    it('mantém precisão exata em somas grandes e usa espaço ASCII 0x20 (nunca NBSP)', () => {
      const summary = calculatorEngine.calculateReports([
        { code: 999_999, quantity: 100 },
        { code: 19, quantity: 1 },
      ]);
      // S = 99.999.919
      expect(summary.codesSum).toBe(99_999_919);
      expect(summary.quadrupledCents).toBe(99_999_919 * 400);
      expect(summary.percent57Cents).toBe(99_999_919 * 228);
      expect(summary.percent50Cents).toBe(99_999_919 * 200);
      expect(summary.formattedCodesSum).toBe('99.999.919');
      expect(summary.formattedQuadrupled).toBe('R$ 399.999.676,00');
      expect(summary.formattedPercent57).toBe('R$ 227.999.815,32');
      expect(summary.formattedPercent50).toBe('R$ 199.999.838,00');

      // Relatório 1 nunca contém R$; relatórios 2..4 usam espaço ASCII 0x20 e nunca \u00A0
      expect(summary.formattedCodesSum).not.toContain('R$');
      for (const brl of [
        summary.formattedQuadrupled,
        summary.formattedPercent57,
        summary.formattedPercent50,
      ]) {
        expect(brl.startsWith('R$ ')).toBe(true);
        expect(brl.charCodeAt(2)).toBe(0x20);
        expect(brl).not.toContain('\u00A0');
      }
    });

    it('preserva precisão exata de centavos via BigInt no limite extremo de CALCULATOR_LIMITS', () => {
      // S = 999_999_999 * 999_999 = 999_998_999_000_001
      // S * 400 = 399_999_599_600_000_400 (acima de Number.MAX_SAFE_INTEGER)
      // S * 228 = 227_999_771_772_000_228 (evita erro de 8 centavos do IEEE-754)
      // S * 200 = 199_999_799_800_000_200
      const summary = calculatorEngine.calculateReports([
        {
          code: CALCULATOR_LIMITS.MAX_CODE_VALUE,
          quantity: CALCULATOR_LIMITS.MAX_ITEM_QUANTITY,
        },
      ]);

      expect(summary.codesSum).toBe(999_998_999_000_001);
      expect(summary.formattedCodesSum).toBe('999.998.999.000.001');
      expect(summary.formattedQuadrupled).toBe('R$ 3.999.995.996.000.004,00');
      expect(summary.formattedPercent57).toBe('R$ 2.279.997.717.720.002,28');
      expect(summary.formattedPercent50).toBe('R$ 1.999.997.998.000.002,00');
    });

    it('formata inteiros e centavos isoladamente em pt-BR', () => {
      expect(calculatorEngine.formatIntegerPtBr(0)).toBe('0');
      expect(calculatorEngine.formatIntegerPtBr(999)).toBe('999');
      expect(calculatorEngine.formatIntegerPtBr(1_000_000)).toBe('1.000.000');

      expect(calculatorEngine.formatCentsToBrl(0)).toBe('R$ 0,00');
      expect(calculatorEngine.formatCentsToBrl(5)).toBe('R$ 0,05');
      expect(calculatorEngine.formatCentsToBrl(99)).toBe('R$ 0,99');
      expect(calculatorEngine.formatCentsToBrl(100)).toBe('R$ 1,00');
      expect(calculatorEngine.formatCentsToBrl(123_456_789)).toBe('R$ 1.234.567,89');
    });
  });
});
