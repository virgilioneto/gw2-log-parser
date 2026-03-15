# tid-converter

Aplicação Node.js com Puppeteer que:

1. Carrega o arquivo `0-detail.html` (TiddlyWiki) na raiz do projeto
2. Abre a tiddler **$:/Import** e simula o arrasto dos arquivos da pasta `logs/parsed/tid` para a janela (drop)
3. Clica no botão **Import**
4. Clica no botão **Save changes**
5. Salva o HTML resultante em `tid-converter/result.html`

## Uso

```bash
cd tid-converter
npm install
npm start
```

Ou a partir da raiz do repositório:

```bash
node tid-converter/index.js
```

## Requisitos

- Node.js >= 18
- Arquivo `../0-detail.html` existente
- Pasta `../logs/parsed/tid` com arquivos `.tid`

## Saída

- `tid-converter/result.html` — HTML do TiddlyWiki após import e “Save changes”

## Docker

Build e execução com volumes para os paths configuráveis:

- **DETAIL_HTML** — ficheiro `0-detail.html` (ex.: `/data/0-detail.html`)
- **TID_DIR** — pasta com os `.tid` (ex.: `/data/logs/parsed/tid`)
- **DOWNLOAD_DIR** — pasta onde o browser grava o save (ex.: `/output`)
- **OUTPUT_HTML** — path final do resultado (ex.: `/output/result.html`)

```bash
# Build
docker build -t tid-converter ./tid-converter

# Run (montar raiz do projeto em /data e pasta de saída em ./out)
docker run --rm \
  -e DETAIL_HTML=/data/0-detail.html \
  -e TID_DIR=/data/logs/parsed/tid \
  -e DOWNLOAD_DIR=/output \
  -e OUTPUT_HTML=/output/result.html \
  -v "$(pwd):/data" \
  -v "$(pwd)/tid-converter/out:/output" \
  tid-converter
```

O resultado ficará em `tid-converter/out/result.html`. Garanta que `0-detail.html` e `logs/parsed/tid` existam na raiz do projeto.
