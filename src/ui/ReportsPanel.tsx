import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { REPORT_LABELS, type ReportSummary } from '../contracts';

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
          accessibilityLabel={`${REPORT_LABELS.CODES_SUM}: ${summary.formattedCodesSum}`}
        >
          <Text style={styles.label}>{REPORT_LABELS.CODES_SUM}</Text>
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
          accessibilityLabel={`${REPORT_LABELS.QUADRUPLED_TOTAL}: ${summary.formattedQuadrupled}`}
        >
          <Text style={[styles.label, styles.labelPrimary]}>
            {REPORT_LABELS.QUADRUPLED_TOTAL}
          </Text>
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
          accessibilityLabel={`${REPORT_LABELS.PERCENT_57_CASH}: ${summary.formattedPercent57}`}
        >
          <Text style={styles.label}>{REPORT_LABELS.PERCENT_57_CASH}</Text>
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
          accessibilityLabel={`${REPORT_LABELS.PERCENT_50_CREDIT_CARD}: ${summary.formattedPercent50}`}
        >
          <Text style={styles.label}>{REPORT_LABELS.PERCENT_50_CREDIT_CARD}</Text>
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
