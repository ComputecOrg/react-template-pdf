# react-template-pdf — Design Spec

## Visão Geral

Pacote npm open source que permite desenvolver templates de PDF com React + TypeScript (DX), compilar para HTML + Handlebars (build), e gerar PDFs em produção com puppeteer-core (runtime).

### Problema

- Puppeteer com React runtime em produção é pesado e lento
- Libs como `@react-pdf/renderer` geram PDFs em buffer mas são muito pesadas
- Ambientes serverless/restritos sofrem com cold start do Chromium
- Falta de padronização entre diferentes abordagens de geração de PDF

### Solução

Separar o ciclo em 3 fases: dev (React), build (compilação para Handlebars), runtime (Handlebars + Puppeteer-core). O React é usado apenas como linguagem de template — só a parte de renderização, sem hooks ou estado.

### Contexto de uso

- Documentos de seguro (cotações, apólices, recibos) com preços dinâmicos
- ~5 templates iniciais, crescimento orgânico
- Volume: 200 PDFs em 5 minutos
- Ambiente: aplicação Node.js com Chromium instalado via bootstrap.sh
- Pacote publicado no npm público

---

## Fluxo Completo

```
[DEV]                      [BUILD]                     [RUNTIME]
React + TypeScript  →  HTML/CSS + Handlebars  →  transform(payload)
  + Proxy ($)              (sem React)              + Handlebars preenche
  + Tailwind               + CSS inline              + Puppeteer-core
  + Preview CLI            + imagens base64            → PDF Buffer
```

---

## API do Template

### Proxy `useTemplate`

O dev usa um Proxy `$` que tem dois modos de operação:
- **Dev mode:** retorna valores reais — React funciona normalmente
- **Build mode:** emite sintaxe Handlebars (`{{campo}}`, `{{#each}}`, `{{#if}}`)

```tsx
import { useTemplate, PageBreak, KeepTogether, asset } from 'react-template-pdf'

type CotacaoInput = {
  nomeCliente: string
  cpf: string
  valorMensal: number
  temDesconto: boolean
  coberturas: { nome: string; valor: number }[]
  fotoVeiculo: string
}

type CotacaoView = CotacaoInput & {
  valorFormatado: string
  classificacao: string
  mostrarDesconto: boolean
  totalCoberturas: number
  coberturas: (CotacaoInput['coberturas'][number] & {
    valorFormatado: string
    risco: string
  })[]
}

// Transformer — roda no runtime com dados reais do payload
export function transform(data: CotacaoInput): CotacaoView {
  return {
    ...data,
    valorFormatado: formatarMoeda(data.valorMensal),
    classificacao: data.valorMensal > 500 ? 'Premium' : 'Básico',
    mostrarDesconto: data.coberturas.length > 3,
    totalCoberturas: data.coberturas.reduce((acc, c) => acc + c.valor, 0),
    coberturas: data.coberturas.map((c) => ({
      ...c,
      valorFormatado: formatarMoeda(c.valor),
      risco: c.valor > 100000 ? 'Alto' : c.valor > 50000 ? 'Médio' : 'Baixo',
    })),
  }
}

function formatarMoeda(valor: number) {
  return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

// Template — usa dados já processados pelo transform
export default function Cotacao(props: CotacaoView) {
  const $ = useTemplate(props)

  return (
    <div className="p-8 font-sans">
      <header className="flex justify-between items-center mb-8 border-b pb-4">
        <img src={asset('logo.png')} className="h-12" />
        <span className="text-gray-500 text-sm">Cotação</span>
      </header>

      <h1 className="text-2xl font-bold">Olá, {$.nomeCliente}</h1>
      <p>CPF: {$.cpf}</p>
      <span className="badge">{$.classificacao}</span>

      <table className="w-full mt-6">
        <thead>
          <tr className="bg-gray-100">
            <th className="p-3 text-left">Cobertura</th>
            <th className="p-3 text-right">Valor</th>
            <th className="p-3 text-right">Risco</th>
          </tr>
        </thead>
        <tbody>
          {$.coberturas.$each((c) => (
            <tr className="border-b">
              <td className="p-3">{c.nome}</td>
              <td className="p-3 text-right">{c.valorFormatado}</td>
              <td className="p-3 text-right">{c.risco}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {$.mostrarDesconto.$if(() => (
        <p className="text-green-600 mt-4">Desconto por múltiplas coberturas!</p>
      ))}

      <img src={$.fotoVeiculo} className="mt-6 rounded" />

      <PageBreak />

      <KeepTogether>
        <h2 className="text-xl font-bold">Resumo</h2>
        <p>Valor mensal: {$.valorFormatado}</p>
      </KeepTogether>
    </div>
  )
}
```

### API do Proxy

| Método | Dev mode | Build mode |
|--------|----------|------------|
| `{$.campo}` | Renderiza valor real | `{{campo}}` |
| `{$.lista.$each((item) => ...)}` | `.map()` normal | `{{#each lista}}...{{/each}}` |
| `{$.flag.$if(() => ...)}` | Renderiza ou não | `{{#if flag}}...{{/if}}` |
| `{$.flag.$if(() => A, () => B)}` | Renderiza A ou B | `{{#if flag}}A{{else}}B{{/if}}` |

### Componentes Helper

| Componente | Descrição |
|------------|-----------|
| `asset(path)` | Converte imagem local para base64 no build |
| `<PageBreak />` | Força quebra de página |
| `<KeepTogether>` | Impede quebra de página no meio do bloco |

### Data Transformers

Função `transform` exportada no mesmo arquivo do template. Roda no runtime com os dados reais do payload antes do Handlebars preencher o template.

- Lógica JS completa (condicionais, cálculos, formatação)
- Função pura — testável unitariamente sem gerar PDF
- Tipagem: `Input → transform → View` — tudo tipado
- Performance: ~0.1ms (desprezível comparado aos ~250ms do Puppeteer)

### Restrições do Template

**Permitido:**
- Componentes com props (composição livre)
- Props default / destructuring
- Funções helper puras (formatação, etc.)
- CSS Modules / Tailwind
- Proxy `$` (`$each`, `$if`)
- Componentes reutilizáveis com Tailwind

**Proibido:**
- `useState`, `useEffect`, `useRef`, `useContext`
- Event handlers (`onClick`, etc.)
- Qualquer hook do React

O build valida e emite erro claro se detectar uso proibido.

---

## CSS e Paginação

### Tailwind

Suportado nativamente. Classes são strings no atributo `className` — passam direto para o HTML. No build, o Tailwind CLI gera apenas o CSS usado e inline no template final.

O dev usa `tailwind.config.js` do projeto normalmente.

### Paginação Inteligente

3 níveis de controle:

**1. Automático (CSS base do pacote):**
```css
tr { page-break-inside: avoid; }
h1, h2, h3, h4, h5, h6 { page-break-after: avoid; orphans: 2; widows: 2; }
figure { page-break-inside: avoid; }
dl, .field-group { page-break-inside: avoid; }
```

**2. `<KeepTogether>`** — dev marca blocos que não podem ser separados

**3. `<PageBreak />`** — dev força quebra em ponto específico

### Header e Footer

Templates separados usando API nativa do Puppeteer (`page.pdf()`):
- `pageNumber` e `totalPages` injetados automaticamente pelo Puppeteer

---

## Imagens

| Tipo | Estratégia | Performance |
|------|-----------|-------------|
| Estática (logo, ícones) | `asset()` → base64 inline no build | Instantâneo |
| Dinâmica (URL no payload) | Pré-download + base64 no runtime | ~50-100ms |
| Condicional | `$if` + `asset()` inline | Instantâneo |

---

## Compiler (Build)

**Comando:** `npx rtpdf build ./src/templates`

### Processo de compilação

1. Descobre os `.tsx` no diretório
2. Para cada template:
   a. Importa o componente
   b. Cria o Proxy `$` em modo "build" (emite sintaxe Handlebars)
   c. Chama `renderToStaticMarkup(Componente(proxyProps))`
   d. Coleta o CSS (Tailwind ou CSS Modules)
   e. Converte imagens estáticas (`asset()`) para base64
   f. Inline tudo em um único `.html`
   g. Pré-compila o template Handlebars
3. Extrai a função `transform` via bundler (esbuild) — compila apenas o export `transform` para um JS isolado que roda no runtime
4. Valida (hooks proibidos, erros de sintaxe)
5. Gera output

### Estrutura de entrada vs saída

```
# Entrada (dev)
src/templates/
├── cotacao.tsx
├── cotacao.module.css
├── apolice.tsx
└── assets/
    └── logo.png

# Saída (build)
dist/templates/
├── cotacao.html              # HTML + Handlebars + CSS inline + imagens base64
├── cotacao.precompiled.js    # Template Handlebars pré-compilado
├── cotacao.transform.js      # Função transform extraída
├── apolice.html
├── apolice.precompiled.js
└── apolice.transform.js
```

### Validações

```
✓ cotacao.tsx — compilado com sucesso (12kb)
✓ apolice.tsx — compilado com sucesso (8kb)
✗ sinistro.tsx — erro: useEffect detectado na linha 23
```

---

## Runtime (Produção)

### API

```ts
import { PdfEngine, generatePDF } from 'react-template-pdf/runtime'

// Uso simples
const pdf = await generatePDF('./dist/templates/cotacao', {
  nomeCliente: 'João Silva',
  valorMensal: 189.90,
  coberturas: [
    { nome: 'Incêndio', valor: 50000 },
    { nome: 'Roubo', valor: 30000 },
  ]
})

// Pool para alta vazão (recomendado)
const engine = new PdfEngine({
  chromiumPath: '/usr/bin/chromium',
  poolSize: 4,
})

await engine.start()
const pdf = await engine.generate('./dist/templates/cotacao', payload)
await engine.stop()
```

### Fluxo interno do `engine.generate()`

```
1. Carrega template pré-compilado (.precompiled.js)     ~0ms (cache)
2. Executa transform(payload) → dados enriquecidos      ~0.1ms
3. Handlebars preenche com dados enriquecidos            ~1ms
4. Pré-download de imagens dinâmicas → base64            ~50ms
5. Pega aba livre do pool                                ~0ms
6. Puppeteer carrega HTML e gera PDF                     ~200ms
                                                  Total: ~251ms
```

### Pool de abas

O `PdfEngine` mantém o Chromium rodando com N abas prontas:

```
Chromium (1 processo)
├── Aba 1 → gerando cotacao João
├── Aba 2 → gerando apolice Maria
├── Aba 3 → livre
└── Aba 4 → livre
```

Com `poolSize: 4` e ~250ms por PDF: ~960 PDFs/5min (4.8x acima dos 200 necessários).

### Configuração do PDF

```ts
const pdf = await engine.generate('./dist/templates/cotacao', payload, {
  format: 'A4',
  margin: { top: '20mm', bottom: '20mm', left: '15mm', right: '15mm' },
  landscape: false,
  printBackground: true,
})
```

### Tipagem em produção

```ts
// Erro de tipo em compile-time
await engine.generate<CotacaoInput>('cotacao', { nomeCliente: 123 })
//                                               ^^^^^^^^^ type error
```

---

## CLI

3 comandos:

### preview
```bash
npx rtpdf preview ./src/templates/cotacao.tsx --data mock.json
npx rtpdf preview ./src/templates/cotacao.tsx --data mock.json --out cotacao.pdf
```

### build
```bash
npx rtpdf build ./src/templates
npx rtpdf build ./src/templates/cotacao.tsx
npx rtpdf build ./src/templates --out ./dist/pdf-templates
```

### validate
```bash
npx rtpdf validate ./src/templates
# ✓ cotacao.tsx — válido
# ✓ apolice.tsx — válido
# ✗ sinistro.tsx — useEffect na linha 23
```

---

## Estrutura do Pacote

Pacote único com múltiplos entry points:

```
react-template-pdf/
├── src/
│   ├── core/                  # Proxy $, componentes (PageBreak, KeepTogether, asset)
│   │   ├── proxy.ts           # useTemplate, lógica do Proxy
│   │   ├── components.tsx     # PageBreak, KeepTogether
│   │   └── asset.ts           # asset() — converte imagens para base64
│   │
│   ├── compiler/              # Build: React → Handlebars
│   │   ├── compile.ts         # renderToStaticMarkup + Proxy build mode
│   │   ├── css.ts             # Extração e inline de CSS/Tailwind
│   │   ├── images.ts          # Processamento de imagens estáticas
│   │   ├── transform.ts       # Extração da função transform
│   │   └── validate.ts        # Validação (hooks proibidos, etc.)
│   │
│   ├── runtime/               # Produção: Handlebars + Puppeteer → PDF
│   │   ├── engine.ts          # PdfEngine, pool de abas
│   │   ├── generate.ts        # generatePDF (uso simples)
│   │   └── images.ts          # Pré-download de imagens dinâmicas
│   │
│   └── cli/                   # Comandos: preview, build, validate
│       └── index.ts
│
├── package.json
└── tsconfig.json
```

### Exports

```ts
// Dev — o dev importa no template
import { useTemplate, PageBreak, KeepTogether, asset } from 'react-template-pdf'

// Runtime — a aplicação importa em produção
import { PdfEngine, generatePDF } from 'react-template-pdf/runtime'
```

### Dependências

| Módulo | Dependências |
|--------|-------------|
| core | zero (só tipos) |
| compiler | react, react-dom, handlebars, tailwindcss |
| runtime | handlebars, puppeteer-core |
| cli | compiler + runtime |

A separação via `exports` no `package.json` garante que quem importa `/runtime` em produção não carrega React, Tailwind ou dependências de dev.
