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
