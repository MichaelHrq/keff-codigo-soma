# Arquitetura Técnica — `keff-codigo-soma` (v1.1)

Especificação arquitetural e contratos da **v1.1 (Issue #12)** para implementação paralela e sem conflitos de merge entre **Back-end (Issue #13)**, **Front-end (Issue #14)**, **QA (Issue #15)** e **Documentação (Issue #16)**.

---

## 1. Visão Geral, Escopo v1.1 e Stack Aprovada

Aplicativo móvel **100% local (offline)** em **tela única estilo calculadora** para empilhamento rápido de **códigos numéricos positivos inteiros ou decimais com até 2 casas (`.` ou `,`)**, controle de quantidade (`+` / `-` com remoção automática ao zerar), cálculo instantâneo em `BigInt` dos **4 relatórios comerciais** (**Códigos**, **Total**, **Cartão Crédito** e **À Vista**) e restauração automática da última interação via `AsyncStorage` mantendo **100% de compatibilidade com sessões salvas na v1.0**.

### Novidades da v1.1 em relação à v1.0
1. **Códigos decimais positivos (`.` ou `,`, até 2 casas decimais):** aceita entradas na faixa `0.01 .. 999_999_999.99` (ex.: `12`, `12,5`, `12.75`, `0,50`), tratando representações equivalentes como `12.5`, `12,50` e `012,5` como **o mesmo código** na pilha (`+1` na quantidade preservando a posição).
2. **Formatação inteligente de Códigos:** exibe inteiro limpo (`12`, `1.250`) quando não há fração e vírgula `pt-BR` sem zero supérfluo à direita (`12,5`, `12,75`, `0,05`, `1.250,5`) quando há fração.
3. **Renomeação comercial dos 4 relatórios (`REPORT_LABELS`):**
   - `Soma dos códigos` -> **Códigos** (número simples `pt-BR`, sem `R$`)
   - `Soma × 4` -> **Total** (`R$`)
   - `50% (Soma × 4)` -> **Cartão Crédito** (`R$`)
   - `43% (Soma × 4)` -> **À Vista** (`R$`) *(atualizado de `57%` na v1.2.0; nomes internos do contrato mantidos por retrocompatibilidade)*
4. **Novo App Icon Adaptativo Oficial (`version: "1.2.0"`, `android.versionCode: 3`):** ativos em `assets/` (`icon.png`, `adaptive-icon.png`, `adaptive-icon-background.png`, `adaptive-icon-monochrome.png` para Android 13+ Themed Icons e `favicon.png`, fundo `#171C53`).

| Camada / Recurso | Tecnologia | Versão / Escopo |
|---|---|---|
| Runtime & UI Mobile | React Native + Expo | Expo `~58.1.5`, React `19.3.0`, React Native `0.88.2`, App `1.2.0` (`versionCode: 3`) |
| Linguagem & Tipagem | TypeScript (`strict` + `noUncheckedIndexedAccess`) | `~6.0.3` |
| Área Segura de Tela | `react-native-safe-area-context` + `expo-status-bar` | `~5.11.1` / `~58.0.6` |
| Persistência Local | `@react-native-async-storage/async-storage` | `2.2.0` (`@keff_codigo_soma:last_session_v1`, `version: 1` retrocompatível) |
| Testes Automatizados | Jest + `jest-expo` + `@testing-library/react-native` | Jest `^29.7.0` (`testTimeout: 30000`), `jest-expo ~58.0.18`, RNTL `^14.1.1` |
| Integração Contínua & Build APK | GitHub Actions (`.github/workflows/ci.yml`) | `validate` (Node 22: `npm ci` -> `typecheck` -> `test`) + `build-android-apk` (Expo Prebuild + JDK 17 + `assembleRelease` -> `keff-codigo-soma-release-apk`) |

---

## 2. Estrutura de Pastas e Divisão Sem Conflitos (`#12`, `#13` e `#14`)

```text
keff-codigo-soma/
├── .github/
│   └── workflows/
│       └── ci.yml                             # [CONGELADO] CI Node 22 (validate) + Build APK Android assinado
├── assets/                                    # [Issue #12 - CONGELADO] App Icon e Adaptive Icon oficial Keff (#171C53)
│   ├── adaptive-icon-background.png           # Fundo sólido #171C53 (1024x1024)
│   ├── adaptive-icon-monochrome.png           # Silhueta monocromática branca (Android 13+ Themed Icons)
│   ├── adaptive-icon.png                      # Foreground transparente na zona segura
│   ├── favicon.png                            # Favicon web
│   └── icon.png                               # Ícone geral 1024x1024 (iOS / store / fallback)
├── docs/
│   └── ARCHITECTURE.md                        # [Issue #12] Especificação arquitetural v1.1 e contratos
├── src/
│   ├── contracts/                             # [Issue #12 - CONGELADO] Tipos, limites decimais, REPORT_LABELS e interfaces
│   │   ├── calculator.ts                      # CodeItem, CALCULATOR_LIMITS, REPORT_LABELS, ReportSummary, CalculatorEngine
│   │   ├── cache.ts                           # SessionCacheRepository, CachedSessionSnapshot (v1 compatível)
│   │   └── index.ts                           # Barrel público de contratos
│   ├── domain/                                # [Issue #13 - EXCLUSIVO BACK-END] Parse decimal, pilha em centésimos, BigInt e formatadores
│   │   ├── calculatorEngine.ts
│   │   ├── formatters.ts
│   │   └── index.ts                           # Exporta `calculatorEngine: CalculatorEngine`
│   ├── storage/                               # [Issue #13 - EXCLUSIVO BACK-END] Sanitização decimal compatível com cache v1
│   │   ├── sessionCacheRepository.ts
│   │   └── index.ts                           # Exporta `sessionCacheRepository: SessionCacheRepository`
│   └── ui/                                    # [Issue #14 - EXCLUSIVO FRONT-END] Input decimal, novos títulos dos 4 relatórios e formatação
│       ├── CalculatorScreen.tsx               # Exporta `CalculatorScreen(props?: CalculatorScreenProps)`
│       ├── CodeStackItem.tsx
│       ├── ReportsPanel.tsx
│       └── useCalculatorSession.ts
├── tests/
│   ├── contracts/
│   │   └── architectureSmoke.test.tsx         # [Issue #12 / #15] Smoke test dos contratos congelados v1.1
│   ├── backend/                               # [Issue #13 / #15 - EXCLUSIVO BACK-END/QA] Testes Jest decimais, BigInt e cache v1
│   ├── frontend/                              # [Issue #14 / #15 - EXCLUSIVO FRONT-END/QA] Testes Jest de UI decimal, fakes e novos rótulos
│   └── integration/
│       └── calculatorIntegration.test.tsx     # [Issue #15 - EXCLUSIVO QA] Integração ponta a ponta (inteiros v1.0 continuam verdes durante #13/#14)
├── App.tsx                                    # [CONGELADO] SafeAreaProvider + StatusBar + CalculatorScreen
├── app.json                                   # [CONGELADO] version 1.2.0, versionCode 3 e adaptiveIcon
├── package.json                               # [CONGELADO] Scripts e dependências
└── tsconfig.json                              # [CONGELADO] TypeScript estrito
```

### Matriz de Propriedade de Arquivos na v1.1 (Interseção Zero entre `#13` e `#14`)

| Responsável | Branch (base: `chore/12-arquitetura-v11`) | Pastas / Arquivos que PODE criar ou editar | Pastas / Arquivos PROIBIDOS de alterar |
|---|---|---|---|
| **Arquiteto (`#12`)** | `chore/12-arquitetura-v11` | `assets/*.png`, `app.json`, `src/contracts/**`, `tests/contracts/**`, `docs/ARCHITECTURE.md` | `src/domain/**`, `src/storage/**`, `src/ui/**`, `tests/backend/**`, `tests/frontend/**` |
| **Back-end (`#13`)** | `feat/13-...` | `src/domain/**`, `src/storage/**`, `tests/backend/**` | `src/ui/**`, `tests/frontend/**`, `tests/integration/**`, `src/contracts/**`, `app.json`, `assets/**` |
| **Front-end (`#14`)** | `feat/14-...` | `src/ui/**`, `tests/frontend/**` | `src/domain/**`, `src/storage/**`, `tests/backend/**`, `tests/integration/**`, `src/contracts/**`, `app.json`, `assets/**` |
| **QA (`#15`)** | `chore/15-...` | `tests/integration/**` e testes complementares após merge `#13` + `#14` | Alterar contratos sem alinhamento arquitetural |

> [!IMPORTANT]
> **Por que `#13` e `#14` compilam e passam em `npm test` isoladamente antes do merge:**
> 1. `CALCULATOR_LIMITS.MIN_CODE_VALUE` (`1`) e `CALCULATOR_LIMITS.MAX_CODE_VALUE` (`999_999_999`) foram preservados ao lado das novas constantes decimais (`MIN_DECIMAL_CODE_VALUE`, `MAX_DECIMAL_CODE_VALUE`, `MIN_CODE_HUNDREDTHS`, `MAX_CODE_HUNDREDTHS`, `MAX_INTEGER_DIGITS`, `MAX_DECIMAL_PLACES`, `CODE_SCALE`). Assim, na branch `#13` os testes de UI ainda em v1.0 continuam verdes, e na branch `#14` os testes de Back-end ainda em v1.0 continuam verdes.
> 2. Os novos métodos `formatCodePtBr` e `formatCodeSubtotalPtBr` são opcionais (`?`) na interface `CalculatorEngine`, mas **obrigatórios** na implementação real de `createCalculatorEngine()` (`#13`) e no fake `createFakeCalculatorEngine()` (`#14`). Na UI (`#14`), `CalculatorScreen` deve usar `engine.formatCodePtBr ? engine.formatCodePtBr(item.code) : ...` como fallback seguro para que `tests/integration/calculatorIntegration.test.tsx` passe mesmo antes de `#13` ser mesclado.
> 3. Front-end (`#14`) **deve preservar todos os `testID` existentes** (`report-codes-sum`, `report-quadrupled`, `report-percent-57`, `report-percent-50`, `code-input`, `add-code-button`, `clear-all-button`, `empty-stack-state`, `stack-item-${item.code}`, `quantity-${item.code}`, `subtotal-${item.code}`, `increment-${item.code}`, `decrement-${item.code}`), garantindo que `tests/integration/calculatorIntegration.test.tsx` passe sem edição paralela.

---

## 3. Representação Canônica de Códigos Decimais e Compatibilidade com Cache `v1`

### 3.1 Representação em Memória e Bijeção Exata em Centésimos
- Cada `CodeItem` mantém `{ readonly code: number; readonly quantity: number }`.
- Um código positivo com até 2 casas decimais na faixa `0.01 <= code <= 999_999_999.99` corresponde de forma **bijetiva (1-para-1 e sem perda em IEEE-754)** a um inteiro em **centésimos** (*hundredths*):
  $$c = \text{Math.round}(\text{code} \times 100) \in [1,\ 99\,999\,999\,999]$$
  Como $99\,999\,999\,999 < 2^{37} \ll 2^{53} - 1$ (`Number.MAX_SAFE_INTEGER = 9_007_199_254_740_991`), `c / 100` reconstrói exatamente o mesmo `number` canônico em JavaScript para qualquer par de entradas equivalentes:
  - `"12"`, `"012"`, `"12,0"`, `"12.00"` -> `c = 1200` -> `code = 12`
  - `"12.5"`, `"12,5"`, `"12.50"`, `"12,50"`, `"012,50"` -> `c = 1250` -> `code = 12.5`
  - `"12.75"`, `"12,75"` -> `c = 1275` -> `code = 12.75`
  - `"0,50"`, `"0.5"` -> `c = 50` -> `code = 0.5`
  - `"0,01"`, `"0.01"` -> `c = 1` -> `code = 0.01`
- **Regra obrigatória de comparação na pilha (`#13` e fakes de `#14`):** `addOrIncrementCode`, `incrementQuantity` e `decrementQuantity` devem comparar itens pela chave inteira em centésimos `toCodeHundredths(item.code) === toCodeHundredths(code)` (`Math.round(x * 100)`) e armazenar sempre `code = hundredths / 100`.

### 3.2 Retrocompatibilidade Total com o Cache `AsyncStorage` da v1.0 (`Issue #13`)
- **Chave e versão mantidas:** `CACHE_STORAGE_KEY = '@keff_codigo_soma:last_session_v1'` e `CACHE_SCHEMA_VERSION = 1`.
- Ao atualizar o APK da v1.0 (`versionCode: 1`) para a v1.1 (`versionCode: 2`), um snapshot salvo pela v1.0 como `{"version":1,"items":[{"code":250,"quantity":2}]}` tem `hundredths = 25000` -> restaura `{ code: 250, quantity: 2 }` **sem perda de dados e sem migração destrutiva**.
- **Regras atualizadas de `sanitizeCachedItems(rawItems)` em `src/storage/sessionCacheRepository.ts` (`#13`):**
  1. Verificar `isPlainRecord(entry)` e propriedades próprias `code` e `quantity` (`Object.prototype.hasOwnProperty.call`).
  2. Validar `typeof code === 'number' && Number.isFinite(code)` e `typeof quantity === 'number' && Number.isInteger(quantity) && quantity >= 1 && quantity <= CALCULATOR_LIMITS.MAX_ITEM_QUANTITY`.
  3. Calcular `const scaled = code * 100; const hundredths = Math.round(scaled);`.
  4. **Rejeitar números com 3+ casas decimais ou fora de faixa:** descartar o item se `Math.abs(scaled - hundredths) > 1e-6`, `hundredths < CALCULATOR_LIMITS.MIN_CODE_HUNDREDTHS` (`1`) ou `hundredths > CALCULATOR_LIMITS.MAX_CODE_HUNDREDTHS` (`99_999_999_999`).
  5. Normalizar `const normalizedCode = hundredths / 100;` e deduplicar usando `Map<number, number>` indexado por `hundredths` (somando `quantity` na primeira ocorrência até `MAX_ITEM_QUANTITY`, respeitando `MAX_STACK_ITEMS = 5_000` e construindo objetos literais limpos `{ code: normalizedCode, quantity }`).

---

## 4. Especificação de Parse Decimal, Fórmulas `BigInt` e Arredondamento (`Issue #13`)

### 4.1 Algoritmo Determinístico de `parsePositiveCode(rawInput)` (Sem `parseFloat`)
Após `const trimmed = rawInput.trim()`, avaliar **exatamente nesta ordem**:

| Ordem | Condição / Regex sobre `trimmed` | `ok` | `reason` | Exemplo de Entrada | Comportamento / Mensagem Sugerida |
|---|---|---|---|---|---|
| 1 | `trimmed.length === 0` | `false` | `'EMPTY'` | `""`, `"   "` | `"Informe um código numérico positivo."` |
| 2 | `/^-\d+(?:[.,]\d+)?$/.test(trimmed)` | `false` | `'NON_POSITIVE'` | `"-5"`, `"-0"`, `"-12,5"`, `"-0.01"` | `"O código deve ser maior que zero."` |
| 3 | `/^\d+[.,]\d{3,}$/.test(trimmed)` | `false` | `'TOO_MANY_DECIMALS'` | `"12,345"`, `"0.001"`, `"1.250"` | `"Use no máximo 2 casas decimais (ex.: 12,5 ou 12,75)."` |
| 4 | Não casa `/^(\d+)(?:[.,](\d{1,2}))?$/` | `false` | `'INVALID_FORMAT'` | `"abc"`, `"10a"`, `"12,"`, `",5"`, `"1.2.3"`, `"1.234,56"`, `"+5"`, `"-"` | `"Digite um número válido com até 2 casas decimais (ex.: 250 ou 12,5)."` |
| 5 | Parte inteira sem zeros à esquerda tem `> 9` dígitos, ou `hundredths > 99_999_999_999` | `false` | `'EXCEEDS_MAX_LIMIT'` | `"1000000000"`, `"1000000000,00"` | `"O código deve ser no máximo 999.999.999,99."` |
| 6 | `hundredths === 0` (`intPart === 0` e `fracPart === 0`) | `false` | `'NON_POSITIVE'` | `"0"`, `"000"`, `"0,0"`, `"0.00"`, `"00,00"` | `"O código deve ser maior que zero."` |
| 7 | `1 <= hundredths <= 99_999_999_999` | `true` | — | `"12"` -> `12`, `"12,5"` -> `12.5`, `"12.50"` -> `12.5`, `"12.75"` -> `12.75`, `"0,50"` -> `0.5` | `{ ok: true, code: hundredths / 100 }` |

**Conversão exata sem ponto flutuante no passo 5–7:**
```ts
const intNormalized = intDigits.replace(/^0+/, '') || '0';
if (intNormalized.length > CALCULATOR_LIMITS.MAX_INTEGER_DIGITS) {
  return { ok: false, reason: 'EXCEEDS_MAX_LIMIT', message: ... };
}
const fracPadded = (fracDigits ?? '').padEnd(2, '0'); // "" -> "00", "5" -> "50", "75" -> "75"
const hundredths = Number.parseInt(intNormalized, 10) * 100 + Number.parseInt(fracPadded, 10);
```

### 4.2 Formatação de Códigos e Subtotais (`formatCodePtBr` e `formatCodeSubtotalPtBr`)
Dado um valor em centésimos inteiros `H: bigint` (`>= 0n`):
1. `intPart = H / 100n` -> formatado com separador de milhar `.` (`groupThousandsPtBr(intPart.toString(10))`).
2. `frac = H % 100n` -> sempre formatado com **2 casas decimais** (`frac.toString(10).padStart(2, '0')`), retornando `${formattedInt},${fracPadded}` (`0n` -> `"0,00"`, `1200n` -> `"12,00"`, `1250n` -> `"12,50"`, `1275n` -> `"12,75"`, `5n` -> `"0,05"`).
3. `formatCodePtBr(value: number)`: converte `BigInt(Math.round(value * 100))` e aplica a regra acima.
4. `formatCodeSubtotalPtBr(code: number, quantity: number)`: calcula `BigInt(Math.round(code * 100)) * BigInt(Math.trunc(quantity))` em `BigInt` puro (eliminando erros como `12.1 * 3 = 36.300000000000004`) e aplica a regra acima (`"36,30"`).

### 4.3 Fórmulas Matemáticas Exatas em `BigInt` e Regra de Arredondamento *Half-Up*

Para cada item válido da pilha, seja:
$$c_i = \text{BigInt}(\text{Math.round}(\text{item}_i.\text{code} \times 100)), \qquad q_i = \text{BigInt}(\text{item}_i.\text{quantity})$$

A soma ponderada exata em **centésimos** é:
$$S_{100} = \sum_{i=1}^{n} (c_i \times q_i) \quad (\text{onde a soma real dos códigos é } S = \frac{S_{100}}{100})$$

Os **4 relatórios** são calculados em `BigInt` com **arredondamento determinístico *half-up* para o centavo mais próximo** ($\ge 0,5\text{ centavo}$ arredonda para cima: `divRoundHalfUp(num, 100n) = (num + 50n) / 100n`):

1. **Códigos (`codesSum` / `formattedCodesSum`):**
   - `codesSum = Number(S_100) / 100`
   - `formattedCodesSum = formatHundredthsPtBr(S_100)` (sem `R$`, sempre com 2 casas decimais: `"0,00"`, `"12,00"`, `"12,50"`, `"12,75"`).
2. **Total (`quadrupledCents` / `formattedQuadrupled`, antigo `Soma × 4`):**
   - Em Reais: $S \times 4 = \frac{S_{100}}{100} \times 4$. Em centavos:
     $$\text{quadrupledCentsBig} = S_{100} \times 4\text{n}$$
   - Sempre inteiro exato de centavos para qualquer código de até 2 casas decimais.
3. **À Vista (`percent57Cents` / `formattedPercent57`, `43%` do Total — v1.2.0):**
   - Valor exato em centavos: $\frac{43}{100} \times (4 \times S_{100}) = \frac{172 \times S_{100}}{100}$.
   - Com arredondamento *half-up* em `BigInt`:
     $$\text{percent57CentsBig} = \frac{S_{100} \times 172\text{n} + 50\text{n}}{100\text{n}}$$
   - *Nota de retrocompatibilidade:* os nomes internos de propriedade do contrato (`percent57Cents`, `formattedPercent57` e `testID="report-percent-57"`) foram preservados da v1.1.
4. **Cartão Crédito (`percent50Cents` / `formattedPercent50`, antigo `50% (Soma × 4)`):**
   - Valor exato em centavos: $\frac{50}{100} \times (4 \times S_{100}) = \frac{200 \times S_{100}}{100} = 2 \times S_{100}$:
     $$\text{percent50CentsBig} = S_{100} \times 2\text{n}$$
   - Sempre inteiro exato de centavos para qualquer código de até 2 casas decimais (idêntico a `(S_100 * 200n + 50n) / 100n`).

### 4.4 Vetores Oficiais de Teste da v1.2 (validados em `tests/backend/calculatorEngine.test.ts`)

| Pilha (`code × qty`) | `S_100` | 1. Códigos | 2. Total (`× 4`) | 3. À Vista (`43%`) | 4. Cartão Crédito (`50%`) |
|---|---|---|---|---|---|
| Vazia (`[]`) | `0n` | `0` (`"0,00"`) | `0` (`"R$ 0,00"`) | `0` (`"R$ 0,00"`) | `0` (`"R$ 0,00"`) |
| `[25 × 1]` *(sanidade v1.2)* | `2500n` | `25` (`"25,00"`) | `10000` (`"R$ 100,00"`) | `4300` (`"R$ 43,00"`) | `5000` (`"R$ 50,00"`) |
| `[7 × 1]` *(compat. v1.0 IEEE-754)* | `700n` | `7` (`"7,00"`) | `2800` (`"R$ 28,00"`) | `1204` (`"R$ 12,04"`) | `1400` (`"R$ 14,00"`) |
| `[12.5 × 1]` (`"12,5"` ou `"12.50"`) | `1250n` | `12.5` (`"12,50"`) | `5000` (`"R$ 50,00"`) | `2150` (`"R$ 21,50"`) | `2500` (`"R$ 25,00"`) |
| `["12.5" + "12,50"]` -> `[12.5 × 2]` | `2500n` | `25` (`"25,00"`) | `10000` (`"R$ 100,00"`) | `4300` (`"R$ 43,00"`) | `5000` (`"R$ 50,00"`) |
| `[12.75 × 1]` | `1275n` | `12.75` (`"12,75"`) | `5100` (`"R$ 51,00"`) | `2193` (`"R$ 21,93"`) | `2550` (`"R$ 25,50"`) |
| `[0.5 × 1]` (`"0,50"`) | `50n` | `0.5` (`"0,50"`) | `200` (`"R$ 2,00"`) | `86` (`"R$ 0,86"`) | `100` (`"R$ 1,00"`) |
| `[0.1 × 1]` *(half-up: `17,20` -> `17` centavos)* | `10n` | `0.1` (`"0,10"`) | `40` (`"R$ 0,40"`) | `17` (`"R$ 0,17"`) | `20` (`"R$ 0,20"`) |
| `[0.01 × 1]` *(half-up: `1,72` -> `2` centavos)* | `1n` | `0.01` (`"0,01"`) | `4` (`"R$ 0,04"`) | `2` (`"R$ 0,02"`) | `2` (`"R$ 0,02"`) |
| `[12.1 × 3]` *(float `12.1*3 = 36.300000000000004`)* | `3630n` | `36.3` (`"36,30"`) | `14520` (`"R$ 145,20"`) | `6244` (`"R$ 62,44"`) | `7260` (`"R$ 72,60"`) |
| `[999_999_999.99 × 999_999]` *(limite extremo)* | `99_999_899_999_000_001n` | `"999.998.999.990.000,01"` | `"R$ 3.999.995.999.960.000,04"` | `"R$ 1.719.998.279.982.800,02"` | `"R$ 1.999.997.999.980.000,02"` |

---

## 5. Diretrizes de Interface e Entrada Decimal (`Issue #14`)

### 5.1 Mapeamento Oficial dos 4 Cards de Relatório (`ReportsPanel.tsx`)
Consumir `REPORT_LABELS` de `src/contracts` mantendo os `testID` estáveis:

| Card | Constante `REPORT_LABELS` | Texto Visível | Campo de `ReportSummary` | `testID` (obrigatório manter) |
|---|---|---|---|---|
| 1 | `REPORT_LABELS.CODES_SUM` | **Códigos** | `summary.formattedCodesSum` | `report-codes-sum` |
| 2 | `REPORT_LABELS.QUADRUPLED_TOTAL` | **Total** | `summary.formattedQuadrupled` | `report-quadrupled` |
| 3 | `REPORT_LABELS.PERCENT_57_CASH` | **À Vista** | `summary.formattedPercent57` | `report-percent-57` |
| 4 | `REPORT_LABELS.PERCENT_50_CREDIT_CARD` | **Cartão Crédito** | `summary.formattedPercent50` | `report-percent-50` |

### 5.2 Teclado e Sanitização de Entrada Decimal (`CalculatorScreen.tsx` / `useCalculatorSession.ts`)
- Alterar o `TextInput` (`testID="code-input"`) de `keyboardType="number-pad"` para **`keyboardType="decimal-pad"`** e atualizar o `placeholder` (ex.: `"Digite o código (ex.: 250 ou 12,5)"`).
- **Sanitização durante a digitação (`sanitizeCodeInput`):**
  - Remover quaisquer caracteres que não sejam dígitos ASCII `0-9`, `.` ou `,`.
  - Permitir **no máximo um separador decimal** (`.` ou `,`, preservando o primeiro separador digitado pelo usuário e descartando separadores adicionais na digitação).
  - Se o texto começar direto por `.` ou `,` (ex.: `",5"`), prefixar automaticamente `"0"` (`"0,5"`) ou manter dígitos antes do separador até `CALCULATOR_LIMITS.MAX_INTEGER_DIGITS` (`9` dígitos inteiros) e limitar a parte fracionária digitada a `CALCULATOR_LIMITS.MAX_DECIMAL_PLACES` (`2` dígitos) — ou delegar entradas coladas com 3+ decimais ao `engine.parsePositiveCode` caso deseje exibir o erro `TOO_MANY_DECIMALS` (escolha documentada em `tests/frontend/`). Recomendação UX mais fluida para calculadora: filtrar letras/símbolos, aceitar no máximo 1 separador (`.` ou `,`), limitar parte inteira a `9` dígitos e parte decimal a `2` dígitos na digitação (prefixando `"0"` se iniciar por `,`/`.`), enquanto `engine.parsePositiveCode` continua validando tudo de forma independente e soberana no domínio.
- **Formatação dos itens da pilha (`CalculatorScreen.tsx` -> `CodeStackItem.tsx`):**
  - Usar `engine.formatCodePtBr ? engine.formatCodePtBr(item.code) : engine.formatIntegerPtBr(item.code)` para `formattedCode`.
  - Usar `engine.formatCodeSubtotalPtBr ? engine.formatCodeSubtotalPtBr(item.code, item.quantity) : engine.formatIntegerPtBr(item.code * item.quantity)` para `formattedSubtotal`.

---

## 6. Decisões Técnicas (Porquê para Operação Solo)

| Decisão | Escolha Adotada | Alternativa Descartada | Porquê (Custo / Benefício Solo) |
|---|---|---|---|
| Escala decimal interna | Centésimos inteiros em `BigInt` (`S_100 = Σ (c_i × q_i)`, *round half-up*) sem biblioteca externa | `decimal.js` / `big.js` / `float` nativo | `BigInt` já é nativo no Hermes (Expo SDK 58) e Node 22: zero dependências extras no bundle e zero erro binário IEEE-754. |
| Tipo de `CodeItem.code` no cache | `number` normalizado (`hundredths / 100`) mantendo `CACHE_SCHEMA_VERSION = 1` | Mudar `code` para centésimos inteiros no JSON ou criar schema `v2` | Mantém `250` salvo pela v1.0 valendo `250` (e não `2,50`) sem código de migração e com bijeção exata até `999.999.999,99` ($< 2^{37} \ll 2^{53}$). |
| Ícone adaptativo Android | `adaptiveIcon` com `foregroundImage`, `backgroundColor: "#171C53"` e `monochromeImage` (Android 13+) | Apenas `icon.png` quadrado com cantos arredondados | Evita bordas brancas nos launchers Android (círculo/squircle/gota) e habilita ícones temáticos nativos do Android 13+ sem peso extra. |
| Evolução sem conflito `#13` vs `#14` | `REPORT_LABELS` + constantes decimais aditivas + métodos opcionais `?` em `CalculatorEngine` | Quebrar assinaturas v1.0 em `src/contracts/` | Permite que a branch base `#12` e as branches `#13` e `#14` compilem e passem nos testes isoladamente antes do merge. |

---

## 7. Segurança, Validação de Entrada e Limites no Desenho

1. **Superfície Offline e Isolamento:** aplicativo **100% offline**, sem contas, sem rede e sem segredos armazenados. O `AsyncStorage` armazena apenas códigos numéricos e quantidades da última sessão na sandbox do SO.
2. **Validação Estrita sem `eval` ou `parseFloat`:** `parsePositiveCode` valida sintaxe por expressão regular estrita (`/^\d+(?:[.,]\d{1,2})?$/`) e converte partes inteira e decimal diretamente para inteiros, eliminando injeção de expressões, `NaN`, `Infinity`, notação científica (`"1e5"`) e imprecisões de `parseFloat`.
3. **Cache Tratado como Dado Não Confiável (`AsyncStorage`):** `sanitizeCachedItems` rejeita `NaN`, `Infinity`, `<= 0`, `> 999_999_999.99`, valores com 3+ casas decimais (`|code * 100 - Math.round(code * 100)| > 1e-6`), quantidades não-inteiras e propriedades extras (`__proto__` / `constructor`), deduplicando códigos equivalentes em centésimos.
4. **Prevenção de Overflow e DoS Local:** com `MAX_CODE_HUNDREDTHS = 99_999_999_999`, `MAX_ITEM_QUANTITY = 999_999` e `MAX_STACK_ITEMS = 5_000`, `BigInt` absorve somas de até $\approx 5 \times 10^{20}$ centésimos sem perda de 1 único centavo.

---

## 8. Pipeline CI e Geração de APK Android (`.github/workflows/ci.yml`)

```mermaid
flowchart LR
    TRG["push (main) / pull_request / workflow_dispatch"] --> VAL["Job: validate (Node 22: npm ci + typecheck + jest)"]
    VAL -- "Apenas push em main ou workflow_dispatch" --> APK["Job: build-android-apk (Expo Prebuild + JDK 17 + assembleRelease)"]
    APK --> VER["apksigner verify (app-release.apk)"]
    VER --> ART["Artifact: keff-codigo-soma-release-apk"]
```

- **CNG (`expo prebuild`):** `/android/` e `/ios/` permanecem ignorados no `.gitignore`. No CI (`ubuntu-latest`), `CI=1 npx expo prebuild --platform android --no-install` gera os recursos nativos a partir de `app.json` (`version: "1.2.0"`, `versionCode: 3`) e dos 5 PNGs em `assets/`, compilando `app-release.apk` assinado e verificado via `apksigner verify`.
- **Limite de segurança da assinatura:** o APK de CI utiliza `signingConfigs.debug` para instalação direta pessoal (*sideload*); eventual publicação na Google Play Store exigirá keystore privada dedicada fora do repositório.
