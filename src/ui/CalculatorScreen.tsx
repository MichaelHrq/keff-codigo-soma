/**
 * Tela principal única estilo calculadora (Issue #3).
 *
 * Recebe `engine` e `cacheRepository` via default props para permitir testes isolados
 * com mocks/fakes e conexão automática com `src/domain` + `src/storage` após o merge com #2.
 */

import React, { useCallback } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ListRenderItemInfo,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { CalculatorEngine, CodeItem, SessionCacheRepository } from '../contracts';
import { calculatorEngine } from '../domain';
import { sessionCacheRepository } from '../storage';
import { CodeStackItem } from './CodeStackItem';
import { ReportsPanel } from './ReportsPanel';
import { useCalculatorSession } from './useCalculatorSession';

export interface CalculatorScreenProps {
  readonly engine?: CalculatorEngine;
  readonly cacheRepository?: SessionCacheRepository;
}

function StackItemSeparator(): React.JSX.Element {
  return <View style={styles.separator} />;
}

function groupThousandsPtBr(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function formatHundredthsFixedTwoPtBr(hundredths: bigint): string {
  const safe = hundredths < 0n ? 0n : hundredths;
  const intPart = safe / 100n;
  const fracPart = (safe % 100n).toString(10).padStart(2, '0');
  return `${groupThousandsPtBr(intPart.toString(10))},${fracPart}`;
}

function formatCodeFallbackPtBr(value: number): string {
  if (!Number.isFinite(value) || value <= 0) {
    return '0,00';
  }
  return formatHundredthsFixedTwoPtBr(BigInt(Math.round(value * 100)));
}

function formatSubtotalFallbackPtBr(code: number, quantity: number): string {
  if (
    !Number.isFinite(code) ||
    !Number.isFinite(quantity) ||
    code <= 0 ||
    quantity <= 0
  ) {
    return '0,00';
  }
  const subtotalHundredths =
    BigInt(Math.round(code * 100)) * BigInt(Math.trunc(quantity));
  return formatHundredthsFixedTwoPtBr(subtotalHundredths);
}

export function CalculatorScreen({
  engine = calculatorEngine,
  cacheRepository = sessionCacheRepository,
}: CalculatorScreenProps = {}): React.JSX.Element {
  const {
    items,
    summary,
    totalUnits,
    isEmpty,
    inputValue,
    errorMessage,
    cacheError,
    isHydrating,
    handleInputChange,
    submitCode,
    incrementCode,
    decrementCode,
    clearAll,
  } = useCalculatorSession({ engine, cacheRepository });

  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<CodeItem>) => {
      const formattedCode = engine.formatCodePtBr
        ? engine.formatCodePtBr(item.code)
        : formatCodeFallbackPtBr(item.code);
      const formattedSubtotal = engine.formatCodeSubtotalPtBr
        ? engine.formatCodeSubtotalPtBr(item.code, item.quantity)
        : formatSubtotalFallbackPtBr(item.code, item.quantity);

      return (
        <CodeStackItem
          item={item}
          formattedCode={formattedCode}
          formattedSubtotal={formattedSubtotal}
          onIncrement={incrementCode}
          onDecrement={decrementCode}
        />
      );
    },
    [decrementCode, engine, incrementCode]
  );

  const keyExtractor = useCallback((item: CodeItem) => String(item.code), []);

  const stackSubtitle = isEmpty
    ? 'Nenhum código adicionado'
    : `${items.length} ${items.length === 1 ? 'código' : 'códigos'} · ${totalUnits} ${
        totalUnits === 1 ? 'unidade' : 'unidades'
      }`;

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.container}>
          <View style={styles.header}>
            <View style={styles.headerTitles}>
              <Text style={styles.title} accessibilityRole="header">
                KEFF Código Soma
              </Text>
              <Text style={styles.headerSubtitle}>Calculadora de códigos</Text>
            </View>

            <Pressable
              onPress={clearAll}
              disabled={isEmpty}
              style={({ pressed }) => [
                styles.clearButton,
                isEmpty && styles.clearButtonDisabled,
                pressed && !isEmpty && styles.buttonPressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Limpar tudo"
              accessibilityState={{ disabled: isEmpty }}
              testID="clear-all-button"
            >
              <Text
                style={[
                  styles.clearButtonText,
                  isEmpty && styles.clearButtonTextDisabled,
                ]}
              >
                Limpar tudo
              </Text>
            </Pressable>
          </View>

          <ReportsPanel summary={summary} />

          <View style={styles.inputSection}>
            <Text style={styles.inputLabel}>Código</Text>
            <View style={styles.inputRow}>
              <TextInput
                value={inputValue}
                onChangeText={handleInputChange}
                onSubmitEditing={submitCode}
                editable={!isHydrating}
                placeholder="Digite o código (ex.: 250 ou 12,5)"
                placeholderTextColor="#94A3B8"
                keyboardType="decimal-pad"
                returnKeyType="done"
                submitBehavior="submit"
                style={[
                  styles.input,
                  isHydrating && styles.inputDisabled,
                  errorMessage ? styles.inputErrorBorder : null,
                ]}
                accessibilityLabel="Código numérico com até 2 casas decimais"
                testID="code-input"
              />
              <Pressable
                onPress={submitCode}
                disabled={isHydrating}
                style={({ pressed }) => [
                  styles.addButton,
                  isHydrating && styles.addButtonDisabled,
                  pressed && !isHydrating && styles.buttonPressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Adicionar código"
                accessibilityState={{ disabled: isHydrating }}
                testID="add-code-button"
              >
                <Text style={styles.addButtonText}>Adicionar</Text>
              </Pressable>
            </View>

            {errorMessage ? (
              <Text
                style={styles.errorText}
                accessibilityLiveRegion="polite"
                testID="input-error"
              >
                {errorMessage}
              </Text>
            ) : null}

            {cacheError ? (
              <Text
                style={styles.cacheWarningText}
                accessibilityLiveRegion="polite"
                testID="cache-error"
              >
                {cacheError}
              </Text>
            ) : null}
          </View>

          <View style={styles.stackHeader}>
            <Text style={styles.stackTitle}>Pilha de códigos</Text>
            <Text style={styles.stackCount} testID="stack-summary-count">
              {stackSubtitle}
            </Text>
          </View>

          {isHydrating ? (
            <View style={styles.centerState} testID="hydrating-indicator">
              <ActivityIndicator size="small" color="#0F172A" />
              <Text style={styles.stateDescription}>Carregando última sessão…</Text>
            </View>
          ) : (
            <FlatList
              data={items}
              keyExtractor={keyExtractor}
              renderItem={renderItem}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={
                isEmpty ? styles.emptyListContent : styles.listContent
              }
              ItemSeparatorComponent={StackItemSeparator}
              ListEmptyComponent={
                <View style={styles.emptyCard} testID="empty-stack-state">
                  <Text style={styles.emptyTitle}>Nenhum código na pilha</Text>
                  <Text style={styles.stateDescription}>
                    Digite um código numérico acima e toque em Adicionar para calcular
                    os 4 relatórios em tempo real.
                  </Text>
                </View>
              }
            />
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F1F5F9',
  },
  flex: {
    flex: 1,
  },
  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    gap: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerTitles: {
    flex: 1,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
  },
  headerSubtitle: {
    marginTop: 2,
    fontSize: 13,
    color: '#475569',
  },
  clearButton: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FCA5A5',
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearButtonDisabled: {
    borderColor: '#E2E8F0',
    backgroundColor: '#E2E8F0',
  },
  clearButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#B91C1C',
  },
  clearButtonTextDisabled: {
    color: '#94A3B8',
  },
  inputSection: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
    gap: 8,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  input: {
    flex: 1,
    minHeight: 48,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 14,
    fontSize: 18,
    fontWeight: '600',
    color: '#0F172A',
    fontVariant: ['tabular-nums'],
  },
  inputDisabled: {
    opacity: 0.6,
  },
  inputErrorBorder: {
    borderColor: '#DC2626',
  },
  addButton: {
    minHeight: 48,
    paddingHorizontal: 18,
    borderRadius: 10,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addButtonDisabled: {
    backgroundColor: '#94A3B8',
  },
  addButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  buttonPressed: {
    opacity: 0.78,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#DC2626',
  },
  cacheWarningText: {
    fontSize: 12,
    color: '#B45309',
  },
  stackHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  stackTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  stackCount: {
    fontSize: 13,
    color: '#475569',
  },
  listContent: {
    paddingBottom: 20,
  },
  emptyListContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingBottom: 24,
  },
  separator: {
    height: 8,
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 20,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  stateDescription: {
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
  },
});
