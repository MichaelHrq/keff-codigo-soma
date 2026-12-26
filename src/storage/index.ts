/**
 * Ponto de entrada público da camada de persistência local (`AsyncStorage`).
 *
 * PROPRIEDADE EXCLUSIVA DO BACK-END (Issue #2):
 * Substituir este stub inicial pela implementação real baseada em `@react-native-async-storage/async-storage`
 * mantendo a exportação nomeada `sessionCacheRepository`.
 */

import type { SessionCacheRepository } from '../contracts';

export const sessionCacheRepository: SessionCacheRepository = {
  loadLastSession: async () => [],
  saveLastSession: async () => undefined,
  clearLastSession: async () => undefined,
};
