import AsyncStorage from '@react-native-async-storage/async-storage';
import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

import { CACHE_STORAGE_KEY, REPORT_LABELS } from '../../src/contracts';
import { CalculatorScreen } from '../../src/ui/CalculatorScreen';

describe('Integração real v1.0 + v1.1 (CalculatorScreen + calculatorEngine + sessionCacheRepository)', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('executa fluxo completo ponta a ponta com engine e AsyncStorage reais e restaura ao reabrir', async () => {
    const firstMount = await render(<CalculatorScreen />);

    await waitFor(() => {
      expect(firstMount.getByTestId('empty-stack-state')).toBeTruthy();
    });

    const input = firstMount.getByTestId('code-input');
    const addButton = firstMount.getByTestId('add-code-button');

    // 1. Adiciona código 7 (vetor clássico IEEE-754: 7 * 4 * 57% = R$ 15,96)
    await fireEvent.changeText(input, '7');
    await fireEvent.press(addButton);

    expect(firstMount.getByTestId('report-codes-sum').props.children).toBe('7');
    expect(firstMount.getByTestId('report-quadrupled').props.children).toBe('R$ 28,00');
    expect(firstMount.getByTestId('report-percent-57').props.children).toBe('R$ 15,96');
    expect(firstMount.getByTestId('report-percent-50').props.children).toBe('R$ 14,00');

    // 2. Código repetido (7 novamente) soma +1 sem duplicar linha
    await fireEvent.changeText(input, '007');
    await fireEvent.press(addButton);
    expect(firstMount.getByTestId('quantity-7').props.children).toBe(2);
    expect(firstMount.getByTestId('report-codes-sum').props.children).toBe('14');

    // 3. Novo código 250 entra no topo e botão + aumenta para 2
    await fireEvent.changeText(input, '250');
    await fireEvent.press(addButton);
    await fireEvent.press(firstMount.getByTestId('increment-250'));

    // Soma: 250*2 + 7*2 = 514
    expect(firstMount.getByTestId('report-codes-sum').props.children).toBe('514');
    expect(firstMount.getByTestId('report-quadrupled').props.children).toBe('R$ 2.056,00');
    expect(firstMount.getByTestId('report-percent-57').props.children).toBe('R$ 1.171,92');
    expect(firstMount.getByTestId('report-percent-50').props.children).toBe('R$ 1.028,00');

    // 4. Botão - reduz código 7 duas vezes até 0 e remove automaticamente
    await fireEvent.press(firstMount.getByTestId('decrement-7'));
    expect(firstMount.getByTestId('quantity-7').props.children).toBe(1);
    await fireEvent.press(firstMount.getByTestId('decrement-7'));
    expect(firstMount.queryByTestId('stack-item-7')).toBeNull();

    // Soma restante: 250*2 = 500
    expect(firstMount.getByTestId('report-codes-sum').props.children).toBe('500');

    // Confirma persistência real no AsyncStorage sob CACHE_STORAGE_KEY
    await waitFor(async () => {
      const raw = await AsyncStorage.getItem(CACHE_STORAGE_KEY);
      expect(raw).not.toBeNull();
      const parsed = JSON.parse(raw as string) as { version: number; items: unknown[] };
      expect(parsed.version).toBe(1);
      expect(parsed.items).toEqual([{ code: 250, quantity: 2 }]);
    });

    await firstMount.unmount();

    // 5. Reabre o aplicativo e confirma restauração automática da última interação
    const secondMount = await render(<CalculatorScreen />);
    await waitFor(() => {
      expect(secondMount.getByTestId('stack-item-250')).toBeTruthy();
    });
    expect(secondMount.getByTestId('quantity-250').props.children).toBe(2);
    expect(secondMount.getByTestId('report-codes-sum').props.children).toBe('500');
    expect(secondMount.getByTestId('report-quadrupled').props.children).toBe('R$ 2.000,00');
    expect(secondMount.getByTestId('report-percent-57').props.children).toBe('R$ 1.140,00');
    expect(secondMount.getByTestId('report-percent-50').props.children).toBe('R$ 1.000,00');

    // 6. Limpar tudo zera a pilha e apaga a chave no AsyncStorage
    await fireEvent.press(secondMount.getByTestId('clear-all-button'));
    expect(secondMount.getByTestId('empty-stack-state')).toBeTruthy();
    expect(secondMount.getByTestId('report-codes-sum').props.children).toBe('0');

    await waitFor(async () => {
      expect(await AsyncStorage.getItem(CACHE_STORAGE_KEY)).toBeNull();
    });
  });

  it('recupera sem crash quando AsyncStorage contém payload corrompido ao montar CalculatorScreen', async () => {
    await AsyncStorage.setItem(CACHE_STORAGE_KEY, '{payload-quebrado');

    const screen = await render(<CalculatorScreen />);

    await waitFor(() => {
      expect(screen.getByTestId('empty-stack-state')).toBeTruthy();
    });

    expect(await AsyncStorage.getItem(CACHE_STORAGE_KEY)).toBeNull();
    expect(screen.getByTestId('report-codes-sum').props.children).toBe('0');
  });

  it('executa fluxo v1.1 completo com códigos decimais (. e ,), deduplicação, half-up, novos rótulos e persistência real', async () => {
    const firstMount = await render(<CalculatorScreen />);

    await waitFor(() => {
      expect(firstMount.getByTestId('empty-stack-state')).toBeTruthy();
    });

    // Valida os 4 novos rótulos oficiais da v1.1
    expect(firstMount.getByText(REPORT_LABELS.CODES_SUM)).toBeTruthy();
    expect(firstMount.getByText(REPORT_LABELS.QUADRUPLED_TOTAL)).toBeTruthy();
    expect(firstMount.getByText(REPORT_LABELS.PERCENT_57_CASH)).toBeTruthy();
    expect(firstMount.getByText(REPORT_LABELS.PERCENT_50_CREDIT_CARD)).toBeTruthy();

    const input = firstMount.getByTestId('code-input');
    const addButton = firstMount.getByTestId('add-code-button');

    // 1. Adiciona 12.5 com ponto e depois 12,50 com vírgula -> deduplica no mesmo item (12.5 x 2 = 25)
    await fireEvent.changeText(input, '12.5');
    await fireEvent.press(addButton);
    await fireEvent.changeText(input, '12,50');
    await fireEvent.press(addButton);

    expect(firstMount.getByText('Código 12,5')).toBeTruthy();
    expect(firstMount.getByTestId('quantity-12.5').props.children).toBe(2);
    expect(firstMount.getByTestId('subtotal-12.5').props.children.join('')).toBe('Subtotal: 25');
    expect(firstMount.getByTestId('report-codes-sum').props.children).toBe('25');
    expect(firstMount.getByTestId('report-quadrupled').props.children).toBe('R$ 100,00');
    expect(firstMount.getByTestId('report-percent-57').props.children).toBe('R$ 57,00');
    expect(firstMount.getByTestId('report-percent-50').props.children).toBe('R$ 50,00');

    // 2. Adiciona 0,1 -> soma 25,1 com arredondamento half-up em À Vista (2510 * 228 / 100 = 5722,8 -> R$ 57,23)
    await fireEvent.changeText(input, ',1');
    expect(input.props.value).toBe('0,1');
    await fireEvent.press(addButton);

    expect(firstMount.getByTestId('report-codes-sum').props.children).toBe('25,1');
    expect(firstMount.getByTestId('report-quadrupled').props.children).toBe('R$ 100,40');
    expect(firstMount.getByTestId('report-percent-57').props.children).toBe('R$ 57,23');
    expect(firstMount.getByTestId('report-percent-50').props.children).toBe('R$ 50,20');

    // 3. Adiciona 12,1 e incrementa até 3 (evita erro IEEE-754 36.300000000000004)
    await fireEvent.changeText(input, '12,1');
    await fireEvent.press(addButton);
    await fireEvent.press(firstMount.getByTestId('increment-12.1'));
    await fireEvent.press(firstMount.getByTestId('increment-12.1'));
    expect(firstMount.getByTestId('subtotal-12.1').props.children.join('')).toBe('Subtotal: 36,3');

    // Soma total: 25 + 0,1 + 36,3 = 61,4
    expect(firstMount.getByTestId('report-codes-sum').props.children).toBe('61,4');
    expect(firstMount.getByTestId('report-quadrupled').props.children).toBe('R$ 245,60');
    expect(firstMount.getByTestId('report-percent-57').props.children).toBe('R$ 139,99');
    expect(firstMount.getByTestId('report-percent-50').props.children).toBe('R$ 122,80');

    // Confirma persistência real no AsyncStorage (version: 1) e restauração ao reabrir
    await waitFor(async () => {
      const raw = await AsyncStorage.getItem(CACHE_STORAGE_KEY);
      expect(raw).not.toBeNull();
      const parsed = JSON.parse(raw as string) as { version: number; items: unknown[] };
      expect(parsed.version).toBe(1);
      expect(parsed.items).toEqual([
        { code: 12.1, quantity: 3 },
        { code: 0.1, quantity: 1 },
        { code: 12.5, quantity: 2 },
      ]);
    });

    await firstMount.unmount();

    const secondMount = await render(<CalculatorScreen />);
    await waitFor(() => {
      expect(secondMount.getByTestId('stack-item-12.1')).toBeTruthy();
      expect(secondMount.getByTestId('stack-item-0.1')).toBeTruthy();
      expect(secondMount.getByTestId('stack-item-12.5')).toBeTruthy();
    });
    expect(secondMount.getByTestId('report-codes-sum').props.children).toBe('61,4');
    expect(secondMount.getByTestId('report-percent-57').props.children).toBe('R$ 139,99');
  });

  it('restaura sessão legada da v1.0 (inteiros puros) e permite continuar somando decimais na v1.1', async () => {
    await AsyncStorage.setItem(
      CACHE_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        items: [{ code: 250, quantity: 2 }],
        updatedAtIso: '2026-12-26T19:00:00.000Z',
      })
    );

    const screen = await render(<CalculatorScreen />);
    await waitFor(() => {
      expect(screen.getByTestId('stack-item-250')).toBeTruthy();
    });
    expect(screen.getByTestId('report-codes-sum').props.children).toBe('500');

    await fireEvent.changeText(screen.getByTestId('code-input'), '12,75');
    await fireEvent.press(screen.getByTestId('add-code-button'));

    // Soma: 500 + 12,75 = 512,75 -> Total: R$ 2.051,00 | À Vista: R$ 1.169,07 | Cartão Crédito: R$ 1.025,50
    expect(screen.getByTestId('report-codes-sum').props.children).toBe('512,75');
    expect(screen.getByTestId('report-quadrupled').props.children).toBe('R$ 2.051,00');
    expect(screen.getByTestId('report-percent-57').props.children).toBe('R$ 1.169,07');
    expect(screen.getByTestId('report-percent-50').props.children).toBe('R$ 1.025,50');
  });
});
