# Build and run tid-converter (Puppeteer + TiddlyWiki import)
# Volumes: DETAIL_HTML (dir with 0-detail.html), TID_DIR, DOWNLOAD_DIR, OUTPUT_HTML (dir for result)
FROM node:20-bookworm-slim

# Dependências para Chromium (Puppeteer)
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    fonts-liberation \
    libasound2 \
    libatk-bridge2.0-0 \
    libatk1.0-0 \
    libcups2 \
    libdbus-1-3 \
    libdrm2 \
    libgbm1 \
    libgtk-3-0 \
    libnspr4 \
    libnss3 \
    libxcomposite1 \
    libxdamage1 \
    libxfixes3 \
    libxkbcommon0 \
    libxrandr2 \
    xdg-utils \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json ./
RUN npm install --omit=dev

COPY index.js ./

# Caminhos padrão no container; override via -e e -v
ENV DETAIL_HTML=/data/0-detail.html
ENV TID_DIR=/data/logs/parsed/tid
ENV DOWNLOAD_DIR=/output
ENV OUTPUT_HTML=/output/result.html

# Volumes: montar no run com -v
# - DETAIL_HTML: diretório que contém 0-detail.html (ou montar o ficheiro em /data/0-detail.html)
# - TID_DIR: pasta com os .tid
# - DOWNLOAD_DIR / OUTPUT_HTML: pasta de saída (result.html)
VOLUME ["/data", "/output"]

CMD ["node", "index.js"]
