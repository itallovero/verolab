# GTA AI Challenge

O experimento usa o catálogo, o armazenamento, a votação autenticada e o ranking popular do VERO LAB. A avaliação técnica tem um campo próprio no experimento. Os resultados técnicos e os prêmios não entram no cálculo de vitórias populares.

## Conteúdo e administração

- A [ficha de importação](../content/experiments/GTA-AI-CHALLENGE.json) contém os quatro participantes, tempos, links, notas oficiais e materiais. Pode ser importada pelo CLI ou pelo painel autenticado. A importação trabalha em rascunhos pelo slug e preserva votos existentes.
- Os tempos informados foram 28, 113, 236 e 263 minutos. As somas das nove notas foram conferidas e resultaram em 79, 81, 77 e 53. O radar normaliza cada nota pelo limite do respectivo critério.
- O catálogo reaproveita os registros existentes de Codex, Claude e Gemini. GLM 5.3 e Z.ai entram pelo identificador do catálogo quando ausentes.
- A migração `20261212164450_experiment_technical_evaluation.sql` acrescenta um campo JSON opcional. Experimentos anteriores continuam usando os dados e a apresentação já existentes.

## Fontes e materiais

- Os quatro endereços oficiais do GitHub Pages e seus repositórios responderam em consulta pública. As entregas dos participantes foram preservadas.
- Oito capturas vieram dos clipes de gameplay fornecidos no ambiente. A capa tipográfica do design system fica disponível até a thumbnail oficial ser localizada. O vídeo final e as instruções operacionais complementares seguem pendentes.
- O arquivo separado descrito no pedido não veio anexado. O documento-fonte `prompt gta` foi localizado no Drive. A exportação direta em PDF contém 19 páginas, as 27 seções do prompt mestre e as oito da diretriz gráfica. O texto foi obtido da exportação integral do mesmo documento.
- SHA-256 do PDF exportado: `5653d7abd88460f27d48fa3ba8cbdae51f6d9a298115446b858b635b6d1776ad`.
- SHA-256 da exportação integral em texto: `390008e9221c70848ba6d71dd9683ebf311863c94327a5d8222cc0f22529b745`.

## Verificações

- Validação da ficha de importação, somas totais, limites dos critérios e hashes dos arquivos.
- O funcionamento para novos eleitores depende de um método público de autenticação habilitado no projeto Supabase. O login com Google estava desativado na verificação prévia e o envio padrão do Supabase atende apenas endereços da equipe.

## Publicação

- [Experimento público](https://verolab-psi.vercel.app/experimentos/gta-ai-challenge) como EXP-0002, com quatro participantes e nove materiais vinculados. [Prompt público](https://verolab-psi.vercel.app/prompts/gta-ai-challenge-prompt-original) como PRM-0002, versão 1.
- Votação aberta em 12 de dezembro de 2026 às 13h58, horário de Brasília. A política atual é de encerramento manual pelo proprietário. As quatro opções apareceram na página pública e as parciais permanecem ocultas até o encerramento.
- A migração passou na suíte SQL em PostgreSQL 16 isolado e foi aplicada pelo SQL Editor do projeto de produção. O painel confirmou o tipo JSONB e a persistência dos resultados.
- O build inicial saiu pelo [deploy de produção](https://vercel.com/itallocaladointenseadm-4106s-projects/verolab/39BSgEeASLg3TFFjTKyGFu8aFbBx), commit `c18db5959f6ac61cd64b65dcb5cf98c2b5620a05`. A verificação de navegador identificou um erro de hidratação do título do gráfico. O título foi convertido em uma única string.
- Cadastros externos seguem limitados pelo login. Permanecem pendentes a thumbnail oficial, o vídeo final do experimento e os textos operacionais complementares.
