/**
 * Tela principal única estilo calculadora.
 *
 * PROPRIEDADE EXCLUSIVA DO FRONT-END (Issue #3):
 * Substituir este placeholder inicial pela interface completa (entrada numérica, pilha com +/- e remoção em zero,
 * 4 cards de relatórios em tempo real, restauração do cache AsyncStorage e botão "Limpar tudo"),
 * mantendo a assinatura opcional `CalculatorScreenProps` para permitir testes isolados com mocks
 * e integração automática com `src/domain` + `src/storage` após o merge com a Issue #2.
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { CalculatorEngine, SessionCacheRepository } from '../contracts';
import { calculatorEngine } from '../domain';
import { sessionCacheRepository } from '../storage';

export interface CalculatorScreenProps {
  readonly engine?: CalculatorEngine;
  readonly cacheRepository?: SessionCacheRepository;
}

export function CalculatorScreen({
  engine = calculatorEngine,
  cacheRepository = sessionCacheRepository,
}: CalculatorScreenProps = {}): React.JSX.Element {
  const summary = engine.calculateReports([]);
  void cacheRepository;

  return (
    <View style={styles.container}>
      <Text style={styles.title}>KEFF Código Soma</Text>
      <Text style={styles.subtitle}>Soma atual: {summary.formattedCodesSum}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    padding: 24,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
  },
  subtitle: {
    marginTop: 8,
    fontSize: 16,
    color: '#4B5563',
  },
});
