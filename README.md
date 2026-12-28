# KEFF Código Soma

Aplicativo móvel **100% offline** em **tela única estilo calculadora** para empilhamento rápido de códigos numéricos positivos (inteiros ou com até 2 casas decimais) com controle de quantidade (`+` / `-`), cálculo em tempo real de **4 relatórios comerciais** com precisão exata em `BigInt` e restauração automática da última interação via `AsyncStorage`.

## Stack Técnica

| Camada / Recurso | Tecnologia | Versão |
|---|---|---|
| Runtime & UI Mobile | React Native + Expo | Expo `~58.1.5`, React `19.3.0`, React Native `0.88.2` |
| Linguagem & Tipagem | TypeScript (`strict` + `noUncheckedIndexedAccess`) | `~6.0.3` |
| Área Segura de Tela | `react-native-safe-area-context` + `expo-status-bar` | `~5.11.1` / `~58.0.6` |
| Persistência Local | `@react-native-async-storage/async-storage` | `2.2.0` |
| Testes Automatizados | Jest + `jest-expo` + `@testing-library/react-native` | Jest `^29.7.0`, `jest-expo ~58.0.18`, RNTL `^14.1.1` |
| CI & Build APK | GitHub Actions (`.github/workflows/ci.yml`) | Node 22 + JDK 17 + Expo Prebuild + `assembleRelease` |

## Regras de Funcionamento e Relatórios

### Entrada e Deduplicação

- Aceita **códigos numéricos positivos com até 2 casas decimais**, usando `.` ou `,` (de **`0,01`** até **`999.999.999,99`**, teclado `decimal-pad`).
- Códigos equivalentes (como `12.5` e `12,50`) são tratados como o **mesmo item na pilha**, somando `+1` na quantidade sem duplicar linha e preservando a posição.
- Tanto a somatória **Códigos** quanto cada item da pilha (código e subtotal, ex.: `Subtotal: 12,00` ou `12,50 × 2 = 25,00`) exibem sempre **2 casas decimais** em `pt-BR` (`0,00`, `12,00`, `12,50`, `12,75`), mantendo livre a digitação de inteiros ou decimais com `.` ou `,` até 2 casas.

### Os 4 Relatórios em Tempo Real

A soma ponderada é calculada com precisão exata em **`BigInt`** (sem erros de ponto flutuante IEEE-754):

1. **Códigos:** soma dos códigos (`Σ código × quantidade`) em formato numérico `pt-BR` com 2 casas decimais fixas.
2. **Total:** soma dos códigos × 4 em Reais (`R$`).
3. **À Vista:** **43%** do **Total** em Reais (`R$`), com arredondamento *half-up* em `BigInt`.
4. **Cartão Crédito:** 50% do **Total** em Reais (`R$`).

Exemplo rápido (código `25`): **Códigos** `25,00` · **Total** `R$ 100,00` · **À Vista** `R$ 43,00` · **Cartão Crédito** `R$ 50,00`.

### Pilha e Cache Local

- **Empilhamento no topo:** códigos novos entram na primeira posição da lista.
- **Remoção automática ao zerar:** ao tocar em `-` quando a quantidade chega a `0`, o item é removido imediatamente.
- **Retrocompatibilidade do cache (`AsyncStorage`):** a última sessão é salva em `@keff_codigo_soma:last_session_v1` (schema v1), mantendo compatibilidade com sessões salvas na v1.0. A entrada é bloqueada durante `isHydrating` e as gravações passam pela fila sequencial `writeQueueRef`.
- **Botão `Limpar tudo`:** zera a pilha, limpa o campo de entrada e remove o cache local.

## Ícone Adaptativo e Versão (v1.2.0)

- Configurado em `app.json` e `assets/` com cor de fundo `#171C53`, camadas `foreground` e `monochrome`, `version: "1.2.0"` e `android.versionCode: 3`.

## Como Rodar Localmente

```bash
# Instalar dependências travadas
npm ci

# Iniciar o servidor de desenvolvimento Expo (abra no Expo Go)
npx expo start
```

Atalhos úteis:

- `npm run android` — abre no emulador/dispositivo Android.
- `npm run ios` — abre no simulador iOS (macOS).

## Como Rodar Validações e Testes

```bash
# Checagem de tipos TypeScript (0 erros)
npm run typecheck

# Testes automatizados (53 testes)
npm test
```

## Como Baixar o APK Android Assinado

O workflow [`.github/workflows/ci.yml`](.github/workflows/ci.yml) gera um APK Android release assinado (`app-release.apk`) em `push` para `main` ou disparo manual (`workflow_dispatch`):

1. Acesse a aba **Actions** do repositório no GitHub.
2. Abra a execução mais recente do workflow de CI (após o job `validate` passar, o job `build-android-apk` é executado).
3. Na seção **Artifacts**, baixe **`keff-codigo-soma-release-apk`** (retenção de 30 dias).

> **Observação:** o APK é assinado com a chave `debug.keystore` padrão do Expo SDK 58 para facilitar a instalação direta (*sideload*) em aparelho pessoal. Para publicação na Google Play Store ou distribuição ampla, configure uma keystore privada dedicada fora do repositório.

## Estrutura do Projeto

```text
keff-codigo-soma/
├── src/
│   ├── contracts/   # Tipos, limites e interfaces congelados
│   ├── domain/      # Validação, pilha, cálculos BigInt e formatação
│   ├── storage/     # Persistência AsyncStorage (schema v1)
│   └── ui/          # Tela única CalculatorScreen
├── tests/           # Testes de domínio, cache, contratos, UI e integração
├── assets/          # Ícone adaptativo (foreground + monochrome)
└── docs/            # Especificação arquitetural (ARCHITECTURE.md)
```

## Documentação Relacionada

- [Arquitetura Técnica (`docs/ARCHITECTURE.md`)](docs/ARCHITECTURE.md)
- [Changelog (`CHANGELOG.md`)](CHANGELOG.md)
