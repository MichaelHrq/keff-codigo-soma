# Arquitetura Técnica — `keff-codigo-soma` (v1.0)

Especificação arquitetural e contratos da **Issue #1** para implementação paralela e sem conflitos de merge entre **Back-end (Issue #2)**, **Front-end (Issue #3)**, **QA (Issue #4)** e **Documentação (Issue #5)**.

---

## 1. Visão Geral e Stack Aprovada

Aplicativo móvel **100% local (offline)** em **tela única estilo calculadora** para empilhamento rápido de códigos inteiros positivos (`> 0`) com controle de quantidade (`+` / `-`), cálculo instantâneo de **4 relatórios comerciais** e restauração automática da última interação via cache local.

| Camada / Recurso | Tecnologia | Versão / Escopo |
|---|---|---|
| Runtime & UI Mobile | React Native + Expo | Expo `~58.1.5`, React `19.3.0`, React Native `0.88.2` |
| Linguagem & Tipagem | TypeScript (`strict` + `noUncheckedIndexedAccess`) | `~6.0.3` |
| Área Segura de Tela | `react-native-safe-area-context` + `expo-status-bar` | `~5.11.1` / `~58.0.6` (módulos nativos oficiais do Expo Go) |
| Persistência Local | `@react-native-async-storage/async-storage` | `2.2.0` (versão exata embarcada no Expo SDK 58) |
| Testes Automatizados | Jest + `jest-expo` + `@testing-library/react-native` | Jest `^29.7.0`, `jest-expo ~58.0.18`, RNTL `^14.1.1` |
| Integração Contínua & Build APK | GitHub Actions (`.github/workflows/ci.yml`) | `validate` (Node 22: `npm ci` -> `typecheck` -> `test`) + `build-android-apk` (Expo Prebuild + JDK 17 + `assembleRelease` -> artefato `keff-codigo-soma-release-apk`) |

---

## 2. Estrutura de Pastas e Divisão Sem Conflitos (`#1`, `#2` e `#3`)

```text
keff-codigo-soma/
├── .github/
│   └── workflows/
│       └── ci.yml                             # [Issue #1 - CONGELADO] CI Node 22 (validate) + Build APK Android assinado
├── docs/
│   └── ARCHITECTURE.md                        # [Issue #1] Especificação arquitetural e contratos
├── src/
│   ├── contracts/                             # [Issue #1 - CONGELADO] Tipos, limites, chaves e interfaces
│   │   ├── calculator.ts                      # CodeItem, ReportSummary, CalculatorEngine, limites
│   │   ├── cache.ts                           # SessionCacheRepository, CachedSessionSnapshot
│   │   └── index.ts                           # Barrel público de contratos
│   ├── domain/                                # [Issue #2 - EXCLUSIVO BACK-END] Validação, pilha, cálculos e formatação
│   │   └── index.ts                           # Exporta `calculatorEngine: CalculatorEngine`
│   ├── storage/                               # [Issue #2 - EXCLUSIVO BACK-END] Persistência AsyncStorage
│   │   └── index.ts                           # Exporta `sessionCacheRepository: SessionCacheRepository`
│   └── ui/                                    # [Issue #3 - EXCLUSIVO FRONT-END] Tela calculadora, hook de estado e componentes
│       └── CalculatorScreen.tsx               # Exporta `CalculatorScreen(props?: CalculatorScreenProps)`
├── tests/
│   ├── contracts/
│   │   └── architectureSmoke.test.ts          # [Issue #1 / #4] Smoke test estrutural (não depende de lógica interna)
│   ├── backend/                               # [Issue #2 / #4 - EXCLUSIVO BACK-END/QA] Testes Jest de domínio e AsyncStorage
│   └── frontend/                              # [Issue #3 / #4 - EXCLUSIVO FRONT-END/QA] Testes Jest de UI e hook
├── App.tsx                                    # [Issue #1 - CONGELADO] SafeAreaProvider + StatusBar + CalculatorScreen
├── index.ts                                   # [Issue #1 - CONGELADO] registerRootComponent(App)
├── app.json                                   # [Issue #1 - CONGELADO] Metadados Expo
├── babel.config.js                            # [Issue #1 - CONGELADO] babel-preset-expo
├── jest.config.js                             # [Issue #1 - CONGELADO] preset jest-expo + setupFiles
├── jest.setup.js                              # [Issue #1 - CONGELADO] Mock oficial do AsyncStorage no Jest
├── package.json                               # [Issue #1 - CONGELADO] Scripts e dependências travadas
└── tsconfig.json                              # [Issue #1 - CONGELADO] TypeScript estrito
```

### Matriz de Propriedade de Arquivos (Interseção Zero entre `#2` e `#3`)

| Responsável | Branch (base: `chore/1-arquitetura-expo`) | Pastas / Arquivos que PODE criar ou editar | Pastas / Arquivos PROIBIDOS de alterar |
|---|---|---|---|
| **Arquiteto (`#1`)** | `chore/1-arquitetura-expo` | Raiz Expo/TS/Jest/CI, `App.tsx`, `index.ts`, `src/contracts/**`, stubs iniciais em `src/domain/index.ts`, `src/storage/index.ts`, `src/ui/CalculatorScreen.tsx`, `tests/contracts/**`, `docs/ARCHITECTURE.md` | Lógica final de negócio ou layout final |
| **Back-end (`#2`)** | `feat/2-...` | `src/domain/**` (mantendo `export const calculatorEngine: CalculatorEngine` em `src/domain/index.ts`), `src/storage/**` (mantendo `export const sessionCacheRepository: SessionCacheRepository` em `src/storage/index.ts`), `tests/backend/**` | `src/ui/**`, `tests/frontend/**`, `src/contracts/**`, `App.tsx`, configs raiz |
| **Front-end (`#3`)** | `feat/3-...` | `src/ui/**` (mantendo `export function CalculatorScreen(props?: CalculatorScreenProps)` em `src/ui/CalculatorScreen.tsx`), `tests/frontend/**` | `src/domain/**`, `src/storage/**`, `tests/backend/**`, `src/contracts/**`, `App.tsx`, configs raiz |

### Como `#2` e `#3` Trabalham em Paralelo e Integram Automaticamente

```mermaid
flowchart LR
    APP["App.tsx (Congelado #1)"] --> UI["CalculatorScreen (Issue #3)"]
    UI -- "Default props em runtime" --> DOM["calculatorEngine (Issue #2)"]
    UI -- "Default props em runtime" --> STO["sessionCacheRepository (Issue #2)"]
    UI -- "Props injetadas em tests/frontend" --> FAKE["Fakes/Mocks locais do Front-end (#3)"]
    DOM --> CON["src/contracts/* (Congelado #1)"]
    STO --> CON
```

- `CalculatorScreen` recebe props opcionais `{ engine = calculatorEngine, cacheRepository = sessionCacheRepository }`.
- Enquanto a branch `#3` roda isolada (antes do merge com `#2`), seus testes em `tests/frontend/` passam implementações fake/mock via props para validar 100% da UI, pilha `+`/`-`, relatórios, hidratação de cache e **Limpar tudo**.
- Quando `#2` e `#3` são integradas, `App.tsx` chama `<CalculatorScreen />` sem argumentos e utiliza automaticamente `calculatorEngine` e `sessionCacheRepository` reais da Issue `#2`, sem tocar em nenhum arquivo em comum.

---

## 3. Modelo de Dados e Cache Local (`AsyncStorage`)

### 3.1 Modelo em Memória (`CodeItem`)
- `code: number` — inteiro positivo (`1 <= code <= 999_999_999`). Funciona como identificador natural único do item na pilha.
- `quantity: number` — inteiro positivo (`1 <= quantity <= 999_999`). Nunca existe item com `quantity <= 0` na pilha.

### 3.2 Esquema JSON no `AsyncStorage` (`CachedSessionSnapshot`)
- **Chave única:** `'@keff_codigo_soma:last_session_v1'` (`CACHE_STORAGE_KEY`).
- **Escopo:** armazena **apenas o estado da última interação** (não há histórico multi-sessão nem banco relacional).
- **Formato JSON serializado:**
  ```json
  {
    "version": 1,
    "items": [
      { "code": 250, "quantity": 2 },
      { "code": 120, "quantity": 1 }
    ],
    "updatedAtIso": "2026-12-26T19:00:00.000Z"
  }
  ```
- **Regras de resiliência obrigatórias no `SessionCacheRepository` (`Issue #2`):**
  1. `loadLastSession()`:
     - Se `AsyncStorage.getItem(CACHE_STORAGE_KEY)` retornar `null` -> retornar `[]`.
     - Se `JSON.parse` falhar, `version !== 1` ou `items` não for `Array` -> remover a chave corrompida (`AsyncStorage.removeItem(CACHE_STORAGE_KEY)` em `try/catch`) e retornar `[]` sem quebrar a abertura do app.
     - Filtrar/sanitizar cada elemento garantindo `Number.isInteger(code)`, `1 <= code <= MAX_CODE_VALUE`, `Number.isInteger(quantity)` e `1 <= quantity <= MAX_ITEM_QUANTITY`; caso o JSON contenha códigos duplicados, consolidar somando suas quantidades na primeira ocorrência.
  2. `saveLastSession(items)`:
     - Se `items.length === 0`, remover a chave (`removeItem`) ou gravar `items: []` de forma consistente.
     - Caso contrário, gravar `JSON.stringify({ version: 1, items, updatedAtIso: new Date().toISOString() })`.
  3. `clearLastSession()`:
     - Executar `AsyncStorage.removeItem(CACHE_STORAGE_KEY)`.

---

## 4. Contratos de Domínio, Regras da Pilha e Fórmulas Exatas

### 4.1 Validação de Entrada (`parsePositiveCode`)
Entrada bruta `rawInput` passa por `.trim()` e deve obedecer:

| Caso de Entrada | Resultado (`ok`) | `reason` | Comportamento Esperado |
|---|---|---|---|
| `""` ou `"   "` | `false` | `'EMPTY'` | Mensagem amigável orientando informar um código |
| `"12.5"`, `"12,5"`, `"abc"`, `"10a"`, `"-"` | `false` | `'NOT_AN_INTEGER'` | Rejeitar qualquer caractere fora de dígitos inteiros (regex `/^[+-]?\d+$/` para classificar negativo vs não-inteiro) |
| `"0"`, `"000"`, `"-5"` | `false` | `'NON_POSITIVE'` | Rejeitar zero e números negativos (`<= 0`) |
| `"1000000000"` (`> 999_999_999`) | `false` | `'EXCEEDS_MAX_LIMIT'` | Rejeitar valores acima de `CALCULATOR_LIMITS.MAX_CODE_VALUE` |
| `"1"`, `"25"`, `"007"` | `true` | — | Retorna `{ ok: true, code: 7 }` (`Number.parseInt(trimmed, 10)`) |

### 4.2 Comportamento Determinístico da Pilha (`CodeItem[]`)
1. **Novo código (`addOrIncrementCode(items, code)` quando `code` não está na pilha):**
   - Inserir no **topo da pilha** (`[{ code, quantity: 1 }, ...items]`), permitindo que o usuário veja imediatamente o último código digitado logo abaixo do visor sem precisar rolar a lista.
   - Se `items.length >= CALCULATOR_LIMITS.MAX_STACK_ITEMS` (`5.000`), manter a pilha atual inalterada (proteção contra exaustão de memória).
2. **Código repetido (`addOrIncrementCode(items, code)` quando `code` já está na pilha):**
   - **Não criar linha duplicada:** somar `+1` em `quantity` do item existente (limitado a `MAX_ITEM_QUANTITY`), **preservando sua posição atual** no array.
3. **Botão `+` (`incrementQuantity(items, code)`):**
   - Somar `+1` em `quantity` do item correspondente (limitado a `MAX_ITEM_QUANTITY`).
4. **Botão `-` (`decrementQuantity(items, code)`):**
   - Subtrair `-1` de `quantity` do item correspondente.
   - **Se `quantity - 1 <= 0`, remover o item do array imediatamente.**
5. **Botão `Limpar tudo`:**
   - Zera o estado da pilha em memória (`engine.clearAll()` -> `[]`), limpa o visor de entrada/erro na UI e chama `cacheRepository.clearLastSession()`.

### 4.3 Fórmulas Matemáticas Exatas em Centavos Inteiros (Zero Erro IEEE-754)
Em ponto flutuante JavaScript, expressões como `7 * 4 * 0.57` resultam em `15.959999999999999`. Para eliminar **100%** dos erros de arredondamento binário, todos os valores monetários são calculados exclusivamente com **inteiros em centavos**:

Seja a soma ponderada inteira:
$$S = \sum_{i=1}^{n} (\text{code}_i \times \text{quantity}_i)$$

1. **Relatório 1 — Soma dos códigos (`codesSum`):**
   - Valor bruto: `codesSum = S` (inteiro `>= 0`).
   - Formatação (`formattedCodesSum`): inteiro simples em `pt-BR` **sem `R$` e sem casas decimais**, agrupando milhares com `.` (ex.: `0` -> `"0"`, `7` -> `"7"`, `1250` -> `"1.250"`).
2. **Relatório 2 — Soma dos códigos × 4 (`quadrupledCents`):**
   - Em Reais: $S \times 4$. Em centavos inteiros:
     $$\text{quadrupledCents} = S \times 400$$
   - Formatação (`formattedQuadrupled`): moeda `pt-BR` com prefixo `"R$ "` (espaço ASCII padrão `0x20`, **nunca** `\u00A0` para consistência entre Android/iOS/Jest), separador de milhar `.` e `,` com 2 casas decimais.
3. **Relatório 3 — 57% da soma dos códigos × 4 (`percent57Cents`):**
   - Como $\frac{57}{100} \times (S \times 4\text{ reais}) = \frac{57}{100} \times (S \times 400\text{ centavos}) = S \times 228\text{ centavos}$:
     $$\text{percent57Cents} = S \times 228$$
   - **Nota de precisão:** como $400 / 100 = 4$ é inteiro exato, `57%` de `S × 4` **sempre produz um número inteiro exato de centavos para qualquer inteiro $S$**, sem fração residual de centavo.
4. **Relatório 4 — 50% da soma dos códigos × 4 (`percent50Cents`):**
   - Como $\frac{50}{100} \times (S \times 400\text{ centavos}) = S \times 200\text{ centavos}$:
     $$\text{percent50Cents} = S \times 200$$

### 4.4 Vetores Oficiais de Teste (para `#2`, `#3` e `#4`)

| Pilha (`code × qty`) | 1. Soma dos códigos | 2. Soma × 4 | 3. 57% de (Soma × 4) | 4. 50% de (Soma × 4) |
|---|---|---|---|---|
| Vazia (`[]`) | `0` (`"0"`) | `0` (`"R$ 0,00"`) | `0` (`"R$ 0,00"`) | `0` (`"R$ 0,00"`) |
| `[1 × 1]` | `1` (`"1"`) | `400` (`"R$ 4,00"`) | `228` (`"R$ 2,28"`) | `200` (`"R$ 2,00"`) |
| `[7 × 1]` *(caso clássico IEEE-754)* | `7` (`"7"`) | `2800` (`"R$ 28,00"`) | `1596` (`"R$ 15,96"`) | `1400` (`"R$ 14,00"`) |
| `[250 × 2, 750 × 1]` | `1250` (`"1.250"`) | `500000` (`"R$ 5.000,00"`) | `285000` (`"R$ 2.850,00"`) | `250000` (`"R$ 2.500,00"`) |

---

## 5. Fluxo de Interação e Cache na UI (`Issue #3`)

```mermaid
sequenceDiagram
    actor U as Usuário
    participant UI as CalculatorScreen / Hook (#3)
    participant ENG as CalculatorEngine (#2)
    participant CACHE as SessionCacheRepository (#2)

    UI->>CACHE: loadLastSession() (ao montar)
    CACHE-->>UI: CodeItem[] restaurados (ou [])
    UI->>ENG: calculateReports(items)
    ENG-->>UI: ReportSummary inicial

    U->>UI: Digita código no teclado/input e confirma
    UI->>ENG: parsePositiveCode(rawInput)
    alt Código válido (> 0)
        UI->>ENG: addOrIncrementCode(items, code)
        ENG-->>UI: nova pilha (novo item no topo ou +1 no existente)
        UI->>ENG: calculateReports(nextItems)
        UI->>CACHE: saveLastSession(nextItems)
    else Código inválido
        UI-->>U: Exibe feedback de validação sem alterar a pilha
    end

    U->>UI: Toca em "+" ou "-" em um item
    UI->>ENG: incrementQuantity / decrementQuantity (remove se chegar a 0)
    UI->>ENG: calculateReports(nextItems)
    UI->>CACHE: saveLastSession(nextItems)

    U->>UI: Toca em "Limpar tudo"
    UI->>ENG: clearAll()
    UI->>CACHE: clearLastSession()
```

### Diretrizes de UX, `testID` e Assinaturas Assíncronas do RNTL v14 (`Issue #3` e `#4`)
- **Estilo calculadora em tela única:** visor/input de código + teclado numérico (ou `TextInput` com `keyboardType="number-pad"` + botões rápidos de confirmação) no topo/base, painel compacto e sempre visível com os **4 relatórios** bem rotulados, lista rolável (`FlatList`) dos itens empilhados com código, quantidade, subtotal opcional e botões `-` / `+` com área de toque mínima de `44x44 dp`, além do botão **"Limpar tudo"**.
- **Hidratação sem condição de corrida:** aguardar `loadLastSession()` concluir antes de disparar gravações automáticas (`isHydrating` bloqueando a entrada durante a hidratação inicial) e serializar as escritas de cache com fila sequencial (`writeQueueRef`), evitando sobrescrever o cache salvo com `[]` ou fora de ordem.
- **API do `@testing-library/react-native` v14 (React 19):** nesta versão todas as primitivas retornam `Promise` — usar sempre `await render(<CalculatorScreen ... />)`, `await renderHook(...)`, `await fireEvent.changeText(...)` e `await fireEvent.press(...)` nos testes em `tests/frontend/` e `tests/`.

---

## 6. Decisões Técnicas (Porquê para Operação Solo)

| Decisão | Escolha Adotada | Alternativa Descartada | Porquê (Custo / Benefício Solo) |
|---|---|---|---|
| Gerenciamento de estado | Estado local React (`useState` / `useReducer` em hook customizado) + `CalculatorEngine` puro | Redux Toolkit / Zustand / MobX | É uma aplicação de tela única; bibliotecas globais de estado só adicionariam dependências e boilerplate sem ganho real. |
| Aritmética monetária | Centavos inteiros (`S * 400`, `S * 228`, `S * 200`) + formatador manual `pt-BR` | `float` (`* 4 * 0.57`) + `Intl.NumberFormat` | Elimina bugs de ponto flutuante (`15.959999999999999`) e diferenças de espaço não-quebrável (`\u00A0`) entre motores JS no Android, iOS e Node/Jest. |
| Persistência da última sessão | `@react-native-async-storage/async-storage` (`2.2.0` do Expo SDK 58) com JSON versionado | `expo-sqlite` / MMKV | Precisamos persistir apenas um único array da última interação; `AsyncStorage` já faz parte da stack definida, funciona direto no Expo Go sem prebuild nativo extra e tem mock oficial para Jest. |
| Área segura de tela | `react-native-safe-area-context` (`~5.11.1`) | `SafeAreaView` legado do `react-native` | O `SafeAreaView` do core foi descontinuado no React Native moderno e não protege contra barra de status/gestos Android edge-to-edge; o pacote oficial do Expo Go resolve sem custo de manutenção. |
| Desacoplamento `#2` vs `#3` | Contratos congelados em `src/contracts/` + injeção via default props em `CalculatorScreen` | Container DI complexo ou edição concorrente de `App.tsx` | Zero magia, 100% tipado e elimina qualquer arquivo compartilhado entre as branches de Back-end e Front-end. |

---

## 7. Segurança, Validação de Entrada e Limites no Desenho

1. **Superfície de Rede e Autenticação/Autorização:**
   - O aplicativo opera **100% offline no dispositivo**, sem backend remoto, sem contas de usuário e sem tráfego de rede. A autorização e confidencialidade dos códigos repousam no isolamento de sandbox do sistema operacional móvel (Android/iOS) por aplicativo.
   - Risco apontado: o `AsyncStorage` persiste dados em armazenamento privado do app, porém **não criptografado** contra acesso *root/jailbreak* físico ao aparelho. Como o domínio armazena apenas códigos numéricos inteiros e quantidades da última soma (sem CPF, senhas, tokens ou dados pessoais/bancários), esse nível é adequado e proporcional; jamais armazenar segredos ou dados sensíveis no `AsyncStorage`.
2. **Validação Estrita de Entrada (UI e Domínio):**
   - Nunca usar `eval()`, `Function()` ou parsers de expressão matemática sobre o texto digitado: validar estritamente string de dígitos inteiros (`/^\d+$/` após `trim()`) em `parsePositiveCode`.
3. **Proteção contra Corrupção/Injeção via Cache Local (`AsyncStorage`):**
   - Tratar todo conteúdo lido do `AsyncStorage` como **dado não confiável**: validar `version === 1`, tipo `Array`, `Number.isInteger`, limites `1..999_999_999` (`code`) e `1..999_999` (`quantity`), ignorando propriedades extras (prevenção de *prototype pollution*, ex.: nunca copiar `__proto__` ou `constructor`, construindo objetos literais limpos `{ code, quantity }`).
4. **Prevenção de Overflow Numérico e Exaustão de Memória (DoS Local):**
   - Com `MAX_CODE_VALUE = 999_999_999`, `MAX_ITEM_QUANTITY = 999_999` e `MAX_STACK_ITEMS = 5_000`, `calculateReports` e os formatadores utilizam **`BigInt`** para garantir precisão inteira exata mesmo nos limites superiores de `CALCULATOR_LIMITS`, evitando perda de precisão do tipo `number` IEEE-754.
5. **Configuração de Testes e Versionamento Android (v1.0.0):**
   - `jest.config.js` define `testTimeout: 30000` para evitar timeouts em execuções frias de CI (`--no-cache`).
   - `app.json` define `android.versionCode: 1` para o build Android release.

---

## 8. Pipeline CI e Geração de APK Android (`.github/workflows/ci.yml`)

```mermaid
flowchart LR
    TRG["push (main) / pull_request / workflow_dispatch"] --> VAL["Job: validate (Node 22: npm ci + typecheck + jest)"]
    VAL -- "Apenas push em main ou workflow_dispatch" --> APK["Job: build-android-apk (Expo Prebuild + JDK 17 + assembleRelease)"]
    APK --> VER["apksigner verify (app-release.apk)"]
    VER --> ART["Artifact: keff-codigo-soma-release-apk"]
```

### 8.1 Estratégia de Execução e Continuous Native Generation (CNG)
- **PRs rápidos, APK sob demanda e na `main`:** o job `validate` roda em todo `pull_request`, `push` na `main` e `workflow_dispatch`. O job `build-android-apk` (`needs: validate`) roda **somente** em `push` para `main` ou disparo manual (`workflow_dispatch`), evitando travar Pull Requests com compilação nativa C++/Gradle.
- **Diretório `android/` efêmero (CNG):** as pastas `/android/` e `/ios/` permanecem ignoradas no `.gitignore`. No runner `ubuntu-latest`, o projeto nativo é gerado de forma determinística via `CI=1 npx expo prebuild --platform android --no-install` (flag oficial não-interativa do Expo SDK 58, aproveitando o `node_modules` já instalado pelo `npm ci`).
- **Ordem do cache Gradle:** `actions/setup-java@v4` (`temurin` JDK 17, exigido por `JdkConfiguratorUtils` do React Native 0.88 / AGP 9.2.1 / Gradle 9.4.1, com `cache: gradle`) executa **após** o `expo prebuild`, garantindo que `android/build.gradle` e `gradle-wrapper.properties` já existam no cálculo do hash de cache.
- **Heap de compilação no runner:** `./gradlew assembleRelease --no-daemon` recebe `-Dorg.gradle.jvmargs="-Xmx4096m -XX:MaxMetaspaceSize=1024m"` para acomodar New Architecture + Kotlin 2.2 + R8 sem erro de memória nos 16 GB do `ubuntu-latest`.

### 8.2 Assinatura do APK e Limites de Segurança
- **APK diretamente instalável (`app-release.apk`):** o template Android do Expo SDK 58 configura `buildTypes.release` com `signingConfig signingConfigs.debug` (`android/app/debug.keystore`). Assim, `assembleRelease` produz `android/app/build/outputs/apk/release/app-release.apk` **empacotado com bundle JS Hermes standalone, otimizado por R8 e já assinado** (não `app-release-unsigned.apk`). O passo `Verify APK signature` executa `apksigner verify` antes de publicar o artefato `keff-codigo-soma-release-apk` (`retention-days: 30`).
- **Risco e limite de segurança da assinatura debug:** para instalação direta (*sideload*) no aparelho pessoal do usuário (habilitando instalação de fonte desconhecida no Android / aviso padrão do Play Protect), a assinatura `debug.keystore` elimina a necessidade de criar e gerenciar segredos de keystore no repositório. **Atenção:** a chave `androiddebugkey` é pública e padrão do SDK; caso o aplicativo venha a ser distribuído para terceiros ou publicado na Google Play Store, será obrigatório configurar uma keystore privada dedicada fora do código-fonte para impedir falsificação de atualizações.
