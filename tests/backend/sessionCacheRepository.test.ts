import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  CACHE_SCHEMA_VERSION,
  CACHE_STORAGE_KEY,
  CALCULATOR_LIMITS,
  type CodeItem,
} from '../../src/contracts';
import {
  createSessionCacheRepository,
  sessionCacheRepository,
  type KeyValueStorageAdapter,
} from '../../src/storage';

describe('sessionCacheRepository (AsyncStorage — compatibilidade v1.0 + v1.1)', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('retorna lista vazia quando não há sessão salva', async () => {
    expect(await sessionCacheRepository.loadLastSession()).toEqual([]);
  });

  it('restaura sem perda sessão inteira legada salva pela v1.0 (version: 1)', async () => {
    const legacyV1Payload = JSON.stringify({
      version: 1,
      items: [
        { code: 250, quantity: 2 },
        { code: 750, quantity: 1 },
      ],
      updatedAtIso: '2026-12-26T19:00:00.000Z',
    });

    await AsyncStorage.setItem(CACHE_STORAGE_KEY, legacyV1Payload);
    const loaded = await sessionCacheRepository.loadLastSession();

    expect(loaded).toEqual([
      { code: 250, quantity: 2 },
      { code: 750, quantity: 1 },
    ]);
  });

  it('salva e restaura apenas a última interação com códigos inteiros e decimais preservando a ordem', async () => {
    const first: CodeItem[] = [{ code: 100, quantity: 1 }];
    const second: CodeItem[] = [
      { code: 12.5, quantity: 2 },
      { code: 250, quantity: 1 },
      { code: 0.01, quantity: 3 },
      { code: CALCULATOR_LIMITS.MAX_DECIMAL_CODE_VALUE, quantity: 1 },
    ];

    await sessionCacheRepository.saveLastSession(first);
    await sessionCacheRepository.saveLastSession(second);

    const raw = await AsyncStorage.getItem(CACHE_STORAGE_KEY);
    expect(raw).not.toBeNull();
    const parsed = JSON.parse(raw as string) as {
      version: number;
      items: CodeItem[];
      updatedAtIso: string;
    };
    expect(parsed.version).toBe(CACHE_SCHEMA_VERSION);
    expect(parsed.items).toEqual(second);
    expect(typeof parsed.updatedAtIso).toBe('string');

    const loaded = await sessionCacheRepository.loadLastSession();
    expect(loaded).toEqual(second);
  });

  it('remove a chave quando salva lista vazia ou quando clearLastSession é chamado', async () => {
    await sessionCacheRepository.saveLastSession([{ code: 42.5, quantity: 3 }]);
    expect(await AsyncStorage.getItem(CACHE_STORAGE_KEY)).not.toBeNull();

    await sessionCacheRepository.saveLastSession([]);
    expect(await AsyncStorage.getItem(CACHE_STORAGE_KEY)).toBeNull();
    expect(await sessionCacheRepository.loadLastSession()).toEqual([]);

    await sessionCacheRepository.saveLastSession([{ code: 99, quantity: 1 }]);
    await sessionCacheRepository.clearLastSession();
    expect(await AsyncStorage.getItem(CACHE_STORAGE_KEY)).toBeNull();
    expect(await sessionCacheRepository.loadLastSession()).toEqual([]);
  });

  it('recupera sem crash e limpa chave quando o JSON está corrompido', async () => {
    await AsyncStorage.setItem(CACHE_STORAGE_KEY, '{json-corrompido');

    const loaded = await sessionCacheRepository.loadLastSession();
    expect(loaded).toEqual([]);
    expect(await AsyncStorage.getItem(CACHE_STORAGE_KEY)).toBeNull();
  });

  it('recupera sem crash e limpa chave quando a versão do esquema é incompatível ou items não é array', async () => {
    await AsyncStorage.setItem(
      CACHE_STORAGE_KEY,
      JSON.stringify({ version: 999, items: [{ code: 10, quantity: 1 }] })
    );
    expect(await sessionCacheRepository.loadLastSession()).toEqual([]);
    expect(await AsyncStorage.getItem(CACHE_STORAGE_KEY)).toBeNull();

    await AsyncStorage.setItem(
      CACHE_STORAGE_KEY,
      JSON.stringify({ version: CACHE_SCHEMA_VERSION, items: 'not-an-array' })
    );
    expect(await sessionCacheRepository.loadLastSession()).toEqual([]);
    expect(await AsyncStorage.getItem(CACHE_STORAGE_KEY)).toBeNull();
  });

  it('sanitiza itens inválidos (incluindo 3+ casas decimais), remove propriedades extras e deduplica equivalentes (12.5 e 12.50)', async () => {
    const dirtyPayload = JSON.stringify({
      version: CACHE_SCHEMA_VERSION,
      items: [
        { code: 250, quantity: 2, extraEvil: 'ignored' },
        { code: 0, quantity: 1 },
        { code: -5, quantity: 2 },
        { code: 12.5, quantity: 1 },
        { code: 12.345, quantity: 1 },
        { code: 0.001, quantity: 1 },
        { code: CALCULATOR_LIMITS.MAX_DECIMAL_CODE_VALUE + 0.01, quantity: 1 },
        { code: 120, quantity: 0 },
        { code: 120, quantity: -1 },
        { code: 120, quantity: 1.5 },
        { code: '120', quantity: 1 },
        null,
        { code: 12.50, quantity: 2 },
        { code: 250, quantity: 3 },
        { code: 75.75, quantity: 1 },
      ],
      updatedAtIso: '2026-12-28T13:00:00.000Z',
    });

    await AsyncStorage.setItem(CACHE_STORAGE_KEY, dirtyPayload);
    const loaded = await sessionCacheRepository.loadLastSession();

    expect(loaded).toEqual([
      { code: 250, quantity: 5 },
      { code: 12.5, quantity: 3 },
      { code: 75.75, quantity: 1 },
    ]);
    expect(Object.keys(loaded[0] as CodeItem)).toEqual(['code', 'quantity']);
  });

  it('retorna lista vazia sem lançar erro se o adapter de storage falhar na leitura', async () => {
    const failingStorage: KeyValueStorageAdapter = {
      getItem: async () => {
        throw new Error('disk failure');
      },
      setItem: async () => undefined,
      removeItem: async () => undefined,
    };

    const repo = createSessionCacheRepository(failingStorage);
    expect(await repo.loadLastSession()).toEqual([]);
  });
});
