import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { ReportSummary } from '../contracts';

export interface ReportsPanelProps {
  readonly summary: ReportSummary;
}

export function ReportsPanel({ summary }: ReportsPanelProps): React.JSX.Element {
  return (
    <View style={styles.panel} accessibilityRole="summary" testID="reports-panel">
      <View style={styles.row}>
        <View
          style={[styles.card, styles.cardNeutral]}
          accessible
          accessibilityLabel={`Soma dos códigos: ${summary.formattedCodesSum}`}
        >
          <Text style={styles.label}>Soma dos códigos</Text>
          <Text
            style={[styles.value, styles.valueNeutral]}
            numberOfLines={1}
            adjustsFontSizeToFit
            testID="report-codes-sum"
          >
            {summary.formattedCodesSum}
          </Text>
        </View>

        <View
          style={[styles.card, styles.cardPrimary]}
          accessible
          accessibilityLabel={`Soma vezes 4: ${summary.formattedQuadrupled}`}
        >
          <Text style={[styles.label, styles.labelPrimary]}>Soma × 4</Text>
          <Text
            style={[styles.value, styles.valuePrimary]}
            numberOfLines={1}
            adjustsFontSizeToFit
            testID="report-quadrupled"
          >
            {summary.formattedQuadrupled}
          </Text>
        </View>
      </View>

      <View style={styles.row}>
        <View
          style={[styles.card, styles.cardAccent]}
          accessible
          accessibilityLabel={`57 por cento da soma vezes 4: ${summary.formattedPercent57}`}
        >
          <Text style={styles.label}>57% (Soma × 4)</Text>
          <Text
            style={[styles.value, styles.valueAccent]}
            numberOfLines={1}
            adjustsFontSizeToFit
            testID="report-percent-57"
          >
            {summary.formattedPercent57}
          </Text>
        </View>

        <View
          style={[styles.card, styles.cardAccent]}
          accessible
          accessibilityLabel={`50 por cento da soma vezes 4: ${summary.formattedPercent50}`}
        >
          <Text style={styles.label}>50% (Soma × 4)</Text>
          <Text
            style={[styles.value, styles.valueAccent]}
            numberOfLines={1}
            adjustsFontSizeToFit
            testID="report-percent-50"
          >
            {summary.formattedPercent50}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    gap: 10,
  },
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  card: {
    flex: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
  },
  cardNeutral: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
  },
  cardPrimary: {
    backgroundColor: '#0F172A',
    borderColor: '#0F172A',
  },
  cardAccent: {
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
    letterSpacing: 0.2,
  },
  labelPrimary: {
    color: '#CBD5E1',
  },
  value: {
    marginTop: 6,
    fontSize: 22,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  valueNeutral: {
    color: '#0F172A',
  },
  valuePrimary: {
    color: '#FFFFFF',
  },
  valueAccent: {
    color: '#1E3A8A',
  },
});
