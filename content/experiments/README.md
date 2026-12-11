# Arquivos de importação de experimentos

Cada arquivo `EXP-XXXX.json` descreve um experimento para `npm run admin -- import <arquivo>`.

- A importação é **idempotente** (pelo `slug`) e sempre cria o experimento como **rascunho**.
- Use `npm run admin -- import content/experiments/EXP-0001.json --update-draft` para aplicar o arquivo ao rascunho existente.
- O prompt original é lido de `prompt.content_file` (mesma pasta) **somente se o arquivo existir**.
  Nada é reconstruído ou inventado: sem arquivo, o prompt fica como pendência.
- O identificador `EXP-XXXX` é gerado pelo banco. O nome do arquivo é apenas referência.
- Nenhuma votação é aberta pela importação.

O original do EXP-0001 foi fornecido pelo proprietário e está na cópia local em `EXP-0001.prompt.txt`. O CLI lê esse arquivo durante a importação para cadastrar a primeira versão e registrar o SHA-256 do conteúdo integral.
