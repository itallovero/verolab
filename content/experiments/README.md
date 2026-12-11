# Arquivos de importação de experimentos

Cada arquivo `EXP-XXXX.json` descreve um experimento para `npm run admin -- import <arquivo>`.

- A importação é **idempotente** (pelo `slug`) e sempre cria o experimento como **rascunho**.
- Use `npm run admin -- import content/experiments/EXP-0001.json --update-draft` para aplicar o arquivo ao rascunho existente.
- O prompt original é lido de `prompt.content_file` (mesma pasta) **somente se o arquivo existir**.
  Nada é reconstruído ou inventado: sem arquivo, o prompt fica como pendência.
- O identificador `EXP-XXXX` é gerado pelo banco. O nome do arquivo é apenas referência.
- Nenhuma votação é aberta pela importação.

`EXP-0001.prompt.txt` ainda não existe: aguardando o conteúdo integral enviado pelo proprietário.
