import AsyncStorage from '@react-native-async-storage/async-storage';
import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

import { CACHE_STORAGE_KEY } from '../../src/contracts';
import { CalculatorScreen } from '../../src/ui/CalculatorScreen';

describe('Integração real #1 + #2 + #3 (CalculatorScreen + calculatorEngine + sessionCacheRepository)', () => {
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
});
