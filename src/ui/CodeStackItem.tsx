import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { CodeItem } from '../contracts';

export interface CodeStackItemProps {
  readonly item: CodeItem;
  readonly formattedCode: string;
  readonly formattedSubtotal: string;
  readonly onIncrement: (code: number) => void;
  readonly onDecrement: (code: number) => void;
}

export function CodeStackItem({
  item,
  formattedCode,
  formattedSubtotal,
  onIncrement,
  onDecrement,
}: CodeStackItemProps): React.JSX.Element {
  const subtotalDisplay =
    item.quantity > 1
      ? `${formattedCode} × ${item.quantity} = ${formattedSubtotal}`
      : `Subtotal: ${formattedSubtotal}`;

  return (
    <View style={styles.card} testID={`stack-item-${item.code}`}>
      <View style={styles.info}>
        <Text style={styles.codeLabel}>Código {formattedCode}</Text>
        <Text style={styles.subtotalText} testID={`subtotal-${item.code}`}>
          {subtotalDisplay}
        </Text>
      </View>

      <View style={styles.controls}>
        <Pressable
          onPress={() => onDecrement(item.code)}
          style={({ pressed }) => [
            styles.stepButton,
            styles.decrementButton,
            pressed && styles.buttonPressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel={`Diminuir quantidade do código ${formattedCode}`}
          testID={`decrement-${item.code}`}
        >
          <Text style={styles.decrementText}>−</Text>
        </Pressable>

        <Text
          style={styles.quantityText}
          accessibilityLabel={`Quantidade ${item.quantity}`}
          testID={`quantity-${item.code}`}
        >
          {item.quantity}
        </Text>

        <Pressable
          onPress={() => onIncrement(item.code)}
          style={({ pressed }) => [
            styles.stepButton,
            styles.incrementButton,
            pressed && styles.buttonPressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel={`Aumentar quantidade do código ${formattedCode}`}
          testID={`increment-${item.code}`}
        >
          <Text style={styles.incrementText}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 12,
  },
  info: {
    flex: 1,
  },
  codeLabel: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0F172A',
    fontVariant: ['tabular-nums'],
  },
  subtotalText: {
    marginTop: 2,
    fontSize: 13,
    color: '#475569',
    fontVariant: ['tabular-nums'],
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepButton: {
    minWidth: 44,
    minHeight: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  decrementButton: {
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  incrementButton: {
    backgroundColor: '#DBEAFE',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  buttonPressed: {
    opacity: 0.72,
  },
  decrementText: {
    fontSize: 22,
    fontWeight: '700',
    color: '#991B1B',
    lineHeight: 24,
  },
  incrementText: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1E40AF',
    lineHeight: 24,
  },
  quantityText: {
    minWidth: 32,
    textAlign: 'center',
    fontSize: 17,
    fontWeight: '700',
    color: '#0F172A',
    fontVariant: ['tabular-nums'],
  },
});
