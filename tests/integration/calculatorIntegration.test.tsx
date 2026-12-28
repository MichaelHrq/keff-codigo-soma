import AsyncStorage from '@react-native-async-storage/async-storage';
import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

import { CACHE_STORAGE_KEY, REPORT_LABELS } from '../../src/contracts';
import { CalculatorScreen } from '../../src/ui/CalculatorScreen';

describe('Integração real v1.2 (CalculatorScreen + calculatorEngine + sessionCacheRepository)', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('executa fluxo completo ponta a ponta com engine e AsyncStorage reais (À Vista 43%, 2 casas fixas e restauração)', async () => {
    const firstMount = await render(<CalculatorScreen />);

    await waitFor(() => {
      expect(firstMount.getByTestId('empty-stack-state')).toBeTruthy();
    });

    expect(firstMount.getByTestId('report-codes-sum').props.children).toBe('0,00');
    expect(firstMount.getByTestId('report-quadrupled').props.children).toBe('R$ 0,00');
    expect(firstMount.getByTestId('report-percent-57').props.children).toBe('R$ 0,00');
    expect(firstMount.getByTestId('report-percent-50').props.children).toBe('R$ 0,00');

    const input = firstMount.getByTestId('code-input');
    const addButton = firstMount.getByTestId('add-code-button');

    // 1. Adiciona código 7 (7 * 4 = R$ 28,00; 43% = R$ 12,04; 50% = R$ 14,00)
    await fireEvent.changeText(input, '7');
    await fireEvent.press(addButton);

    expect(firstMount.getByText('Código 7,00')).toBeTruthy();
    expect(firstMount.getByTestId('subtotal-7').props.children).toBe('Subtotal: 7,00');
    expect(firstMount.getByTestId('report-codes-sum').props.children).toBe('7,00');
    expect(firstMount.getByTestId('report-quadrupled').props.children).toBe('R$ 28,00');
    expect(firstMount.getByTestId('report-percent-57').props.children).toBe('R$ 12,04');
    expect(firstMount.getByTestId('report-percent-50').props.children).toBe('R$ 14,00');

    // 2. Código repetido (007) soma +1 sem duplicar linha e usa formato "7,00 × 2 = 14,00"
    await fireEvent.changeText(input, '007');
    await fireEvent.press(addButton);
    expect(firstMount.getByTestId('quantity-7').props.children).toBe(2);
    expect(firstMount.getByTestId('subtotal-7').props.children).toBe('7,00 × 2 = 14,00');
    expect(firstMount.getByTestId('report-codes-sum').props.children).toBe('14,00');

    // 3. Novo código 250 entra no topo e botão + aumenta para 2
    await fireEvent.changeText(input, '250');
    await fireEvent.press(addButton);
    await fireEvent.press(firstMount.getByTestId('increment-250'));
    expect(firstMount.getByText('Código 250,00')).toBeTruthy();
    expect(firstMount.getByTestId('subtotal-250').props.children).toBe('250,00 × 2 = 500,00');

    // Soma: 250*2 + 7*2 = 514,00 -> Total R$ 2.056,00 | À Vista (43%) R$ 884,08 | Cartão Crédito R$ 1.028,00
    expect(firstMount.getByTestId('report-codes-sum').props.children).toBe('514,00');
    expect(firstMount.getByTestId('report-quadrupled').props.children).toBe('R$ 2.056,00');
    expect(firstMount.getByTestId('report-percent-57').props.children).toBe('R$ 884,08');
    expect(firstMount.getByTestId('report-percent-50').props.children).toBe('R$ 1.028,00');

    // 4. Botão - reduz código 7 duas vezes até 0 e remove automaticamente
    await fireEvent.press(firstMount.getByTestId('decrement-7'));
    expect(firstMount.getByTestId('quantity-7').props.children).toBe(1);
    expect(firstMount.getByTestId('subtotal-7').props.children).toBe('Subtotal: 7,00');
    await fireEvent.press(firstMount.getByTestId('decrement-7'));
    expect(firstMount.queryByTestId('stack-item-7')).toBeNull();

    // Soma restante: 250*2 = 500,00
    expect(firstMount.getByTestId('report-codes-sum').props.children).toBe('500,00');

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
    expect(secondMount.getByTestId('subtotal-250').props.children).toBe('250,00 × 2 = 500,00');
    expect(secondMount.getByTestId('report-codes-sum').props.children).toBe('500,00');
    expect(secondMount.getByTestId('report-quadrupled').props.children).toBe('R$ 2.000,00');
    expect(secondMount.getByTestId('report-percent-57').props.children).toBe('R$ 860,00');
    expect(secondMount.getByTestId('report-percent-50').props.children).toBe('R$ 1.000,00');

    // 6. Limpar tudo zera a pilha com "0,00" e apaga a chave no AsyncStorage
    await fireEvent.press(secondMount.getByTestId('clear-all-button'));
    expect(secondMount.getByTestId('empty-stack-state')).toBeTruthy();
    expect(secondMount.getByTestId('report-codes-sum').props.children).toBe('0,00');

    await waitFor(async () => {
      expect(await AsyncStorage.getItem(CACHE_STORAGE_KEY)).toBeNull();
    });
  });

  it('exibe "0,00" desde antes da hidratação e valida casos de sanidade/borda half-up da v1.2 (25, 0,01 e 0,03)', async () => {
    let resolveStorageRead: ((value: string | null) => void) | undefined;
    (AsyncStorage.getItem as jest.Mock).mockImplementationOnce(
      () =>
        new Promise<string | null>((resolve) => {
          resolveStorageRead = resolve;
        })
    );

    const screen = await render(<CalculatorScreen />);

    // Durante a hidratação real (antes do AsyncStorage responder), Códigos já deve exibir "0,00"
    expect(screen.getByTestId('hydrating-indicator')).toBeTruthy();
    expect(screen.getByTestId('report-codes-sum').props.children).toBe('0,00');

    resolveStorageRead?.(null);

    await waitFor(() => {
      expect(screen.getByTestId('empty-stack-state')).toBeTruthy();
    });

    const input = screen.getByTestId('code-input');
    const addButton = screen.getByTestId('add-code-button');
    const clearButton = screen.getByTestId('clear-all-button');

    // Sanidade v1.2: 25 -> Total R$ 100,00 | À Vista R$ 43,00 | Cartão Crédito R$ 50,00
    await fireEvent.changeText(input, '25');
    await fireEvent.press(addButton);
    expect(screen.getByText('Código 25,00')).toBeTruthy();
    expect(screen.getByTestId('report-codes-sum').props.children).toBe('25,00');
    expect(screen.getByTestId('report-quadrupled').props.children).toBe('R$ 100,00');
    expect(screen.getByTestId('report-percent-57').props.children).toBe('R$ 43,00');
    expect(screen.getByTestId('report-percent-50').props.children).toBe('R$ 50,00');

    // Borda half-up: 0,01 -> (1 * 172 + 50) / 100 = 2 centavos (R$ 0,02)
    await fireEvent.press(clearButton);
    await fireEvent.changeText(input, '0,01');
    await fireEvent.press(addButton);
    expect(screen.getByTestId('report-codes-sum').props.children).toBe('0,01');
    expect(screen.getByTestId('report-quadrupled').props.children).toBe('R$ 0,04');
    expect(screen.getByTestId('report-percent-57').props.children).toBe('R$ 0,02');
    expect(screen.getByTestId('report-percent-50').props.children).toBe('R$ 0,02');

    // Borda half-up: 0,03 -> (3 * 172 + 50) / 100 = 5 centavos (R$ 0,05)
    await fireEvent.press(clearButton);
    await fireEvent.changeText(input, '0,03');
    await fireEvent.press(addButton);
    expect(screen.getByTestId('report-codes-sum').props.children).toBe('0,03');
    expect(screen.getByTestId('report-quadrupled').props.children).toBe('R$ 0,12');
    expect(screen.getByTestId('report-percent-57').props.children).toBe('R$ 0,05');
    expect(screen.getByTestId('report-percent-50').props.children).toBe('R$ 0,06');
  });

  it('recupera sem crash quando AsyncStorage contém payload corrompido ao montar CalculatorScreen', async () => {
    await AsyncStorage.setItem(CACHE_STORAGE_KEY, '{payload-quebrado');

    const screen = await render(<CalculatorScreen />);

    await waitFor(() => {
      expect(screen.getByTestId('empty-stack-state')).toBeTruthy();
    });

    expect(await AsyncStorage.getItem(CACHE_STORAGE_KEY)).toBeNull();
    expect(screen.getByTestId('report-codes-sum').props.children).toBe('0,00');
  });

  it('executa fluxo decimal v1.2 completo (. e ,), deduplicação, 2 casas fixas, half-up e persistência real', async () => {
    const firstMount = await render(<CalculatorScreen />);

    await waitFor(() => {
      expect(firstMount.getByTestId('empty-stack-state')).toBeTruthy();
    });

    // Valida os 4 rótulos oficiais e ausência de menção a "57%"
    expect(firstMount.getByText(REPORT_LABELS.CODES_SUM)).toBeTruthy();
    expect(firstMount.getByText(REPORT_LABELS.QUADRUPLED_TOTAL)).toBeTruthy();
    expect(firstMount.getByText(REPORT_LABELS.PERCENT_57_CASH)).toBeTruthy();
    expect(firstMount.getByText(REPORT_LABELS.PERCENT_50_CREDIT_CARD)).toBeTruthy();
    expect(firstMount.queryByText(/57%/)).toBeNull();

    const input = firstMount.getByTestId('code-input');
    const addButton = firstMount.getByTestId('add-code-button');

    // 1. Adiciona 12.5 com ponto e depois 12,50 com vírgula -> deduplica no mesmo item (12,50 × 2 = 25,00)
    await fireEvent.changeText(input, '12.5');
    await fireEvent.press(addButton);
    await fireEvent.changeText(input, '12,50');
    await fireEvent.press(addButton);

    expect(firstMount.getByText('Código 12,50')).toBeTruthy();
    expect(firstMount.getByTestId('quantity-12.5').props.children).toBe(2);
    expect(firstMount.getByTestId('subtotal-12.5').props.children).toBe('12,50 × 2 = 25,00');
    expect(firstMount.getByTestId('report-codes-sum').props.children).toBe('25,00');
    expect(firstMount.getByTestId('report-quadrupled').props.children).toBe('R$ 100,00');
    expect(firstMount.getByTestId('report-percent-57').props.children).toBe('R$ 43,00');
    expect(firstMount.getByTestId('report-percent-50').props.children).toBe('R$ 50,00');

    // 2. Adiciona 0,1 -> soma 25,10 com À Vista (43%): (2510 * 172 + 50) / 100 = 4317 -> R$ 43,17
    await fireEvent.changeText(input, ',1');
    expect(input.props.value).toBe('0,1');
    await fireEvent.press(addButton);

    expect(firstMount.getByText('Código 0,10')).toBeTruthy();
    expect(firstMount.getByTestId('subtotal-0.1').props.children).toBe('Subtotal: 0,10');
    expect(firstMount.getByTestId('report-codes-sum').props.children).toBe('25,10');
    expect(firstMount.getByTestId('report-quadrupled').props.children).toBe('R$ 100,40');
    expect(firstMount.getByTestId('report-percent-57').props.children).toBe('R$ 43,17');
    expect(firstMount.getByTestId('report-percent-50').props.children).toBe('R$ 50,20');

    // 3. Adiciona 12,1 e incrementa até 3 (evita erro IEEE-754 36.300000000000004)
    await fireEvent.changeText(input, '12,1');
    await fireEvent.press(addButton);
    await fireEvent.press(firstMount.getByTestId('increment-12.1'));
    await fireEvent.press(firstMount.getByTestId('increment-12.1'));
    expect(firstMount.getByText('Código 12,10')).toBeTruthy();
    expect(firstMount.getByTestId('subtotal-12.1').props.children).toBe('12,10 × 3 = 36,30');

    // Soma total: 25,00 + 0,10 + 36,30 = 61,40 -> À Vista half-up: (6140 * 172 + 50) / 100 = 10561 -> R$ 105,61
    expect(firstMount.getByTestId('report-codes-sum').props.children).toBe('61,40');
    expect(firstMount.getByTestId('report-quadrupled').props.children).toBe('R$ 245,60');
    expect(firstMount.getByTestId('report-percent-57').props.children).toBe('R$ 105,61');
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
    expect(secondMount.getByTestId('report-codes-sum').props.children).toBe('61,40');
    expect(secondMount.getByTestId('report-percent-57').props.children).toBe('R$ 105,61');
  });

  it('restaura sessões legadas da v1.0 e v1.1 (inteiros e decimais) exibindo 2 casas fixas e recalculando À Vista em 43%', async () => {
    await AsyncStorage.setItem(
      CACHE_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        items: [
          { code: 250, quantity: 2 },
          { code: 12.5, quantity: 1 },
        ],
        updatedAtIso: '2026-12-26T19:00:00.000Z',
      })
    );

    const screen = await render(<CalculatorScreen />);
    await waitFor(() => {
      expect(screen.getByTestId('stack-item-250')).toBeTruthy();
      expect(screen.getByTestId('stack-item-12.5')).toBeTruthy();
    });
    expect(screen.getByText('Código 250,00')).toBeTruthy();
    expect(screen.getByTestId('subtotal-250').props.children).toBe('250,00 × 2 = 500,00');
    expect(screen.getByText('Código 12,50')).toBeTruthy();
    expect(screen.getByTestId('subtotal-12.5').props.children).toBe('Subtotal: 12,50');
    expect(screen.getByTestId('report-codes-sum').props.children).toBe('512,50');

    await fireEvent.changeText(screen.getByTestId('code-input'), '12,75');
    await fireEvent.press(screen.getByTestId('add-code-button'));

    // Soma: 512,50 + 12,75 = 525,25 -> Total: R$ 2.101,00 | À Vista (43%): R$ 903,43 | Cartão Crédito: R$ 1.050,50
    expect(screen.getByTestId('report-codes-sum').props.children).toBe('525,25');
    expect(screen.getByTestId('report-quadrupled').props.children).toBe('R$ 2.101,00');
    expect(screen.getByTestId('report-percent-57').props.children).toBe('R$ 903,43');
    expect(screen.getByTestId('report-percent-50').props.children).toBe('R$ 1.050,50');
  });
});
