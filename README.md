# ⚡ SolarLeads — Prospecção Inteligente

Ferramenta de prospecção B2B com IA para encontrar empresas de energia solar que precisam de marketing digital.

## Como funciona

1. Informe uma cidade/região e o segmento de interesse
2. A IA pesquisa empresas reais via web search
3. Cada lead é qualificado com score, dados de contato, análise de presença digital e um pitch de abordagem personalizado
4. Gerencie o status de cada lead (Pendente / Não quis / Converteu em reunião)

## Estrutura do projeto

```
solarleads/
├── index.html       # Estrutura HTML
├── css/
│   └── style.css    # Estilos (tema dark, neon green)
├── js/
│   └── app.js       # Lógica: busca, render, filtros, status
└── README.md
```

## Configuração

Este projeto usa a [API da Anthropic](https://anthropic.com) diretamente no browser.

> ⚠️ **Atenção:** A chave de API deve ser configurada via proxy seguro ou variável de ambiente no servidor. **Nunca exponha sua API key no frontend em produção.**

Para rodar localmente, substitua a URL da API por um proxy que injete a `x-api-key`:

```js
// js/app.js — linha do fetch
const response = await fetch("/api/proxy", { ... });
```

Ou utilize um serviço como Cloudflare Workers / Vercel Edge Functions para proteger a chave.

## Deploy

Compatível com qualquer hospedagem estática:

- [GitHub Pages](https://pages.github.com/)
- [Vercel](https://vercel.com/)
- [Netlify](https://netlify.com/)

## Tecnologias

- HTML/CSS/JS puro — sem dependências ou frameworks
- Anthropic API (`claude-sonnet-4-20250514`) + web search tool
- `localStorage` para persistência de status dos leads
- Fontes: Bebas Neue, DM Sans, JetBrains Mono (Google Fonts)

## Licença

MIT
