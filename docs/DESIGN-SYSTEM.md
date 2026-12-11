# Design system — Deep Blue

Tokens em `src/app/globals.css` (`@theme` do Tailwind 4). Use as classes do Tailwind (`bg-navy-900`,
`text-muted`, `border-navy-700`…) e nunca cores soltas.

## Cores

| Token | Hex | Uso |
| --- | --- | --- |
| `navy-950` | #060D1B | Fundo principal |
| `navy-900` | #0B1730 | Fundo secundário |
| `navy-800` | #142440 | Cards e superfícies |
| `navy-700` | #233B60 | Bordas e divisores |
| `royal` | #2563EB | Cor primária, botões |
| `electric` | #3B82F6 | Interação, foco |
| `sky` | #60A5FA | Ícones, links, detalhes |
| `ice` | #F1F5FF | Texto principal |
| `muted` | #94A9C9 | Texto secundário |
| `success` / `warning` / `danger` | #22C55E / #F59E0B / #EF4444 | Estados |

## Tipografia

Geist Sans (texto) e Geist Mono (códigos, prompts, números), servidas localmente pelo pacote `geist`.
Títulos com `tracking-tight`; códigos de experimento (`EXP-0001`) sempre em mono.

## Componentes (`src/components/ui`)

`Button` (primary, secondary, ghost, danger), `Card`, `Badge`, `Dot`, `Eyebrow`, `SectionHeader`,
`EmptyState`, `Skeleton`, `Stat`, `DefinitionList`, `Markdown` (sem HTML bruto), `CopyButton`, `ShareButton`.
Formulários usam a classe `.field`; textos longos, `.prose-vero`; fundos de destaque, `.bg-grid`.

## Princípios

- Mobile-first; alvos de toque ≥ 44 px; navegação móvel em menu dedicado.
- Neutralidade: capas tipográficas sem favorecer participante; resultados em escala fixa 0–100%.
- Estados vazios explicam o que falta, sem dados inventados.
- Contraste AA, foco visível (`outline` electric), `prefers-reduced-motion` respeitado.
