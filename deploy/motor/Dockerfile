# cwb-motor: Claude Code baut Kundenseiten im Kundenmodus (MOTOR_PLAN.md).
# Laeuft ohne Docker-Socket, ohne Host-Netz, ausgehend nur ueber den Proxy (nur Anthropic).
FROM node:22-bookworm

RUN apt-get update && apt-get install -y --no-install-recommends \
      python3 python3-pil python3-numpy python3-yaml python3-markdown python3-fonttools \
      fonts-liberation fonts-noto-color-emoji ca-certificates jq git curl \
      libnss3 libatk1.0-0 libatk-bridge2.0-0 libcups2 libdrm2 libxkbcommon0 libxcomposite1 \
      libxdamage1 libxfixes3 libxrandr2 libgbm1 libasound2 libpango-1.0-0 libcairo2 libxshmfence1 \
    && rm -rf /var/lib/apt/lists/*

RUN npm install -g @anthropic-ai/claude-code@2.1.292

USER node
WORKDIR /home/node
COPY --chown=node:node kontext/browser/ /home/node/.cache/ms-playwright/
COPY --chown=node:node kontext/skills/ /home/node/.claude/skills/
COPY --chown=node:node kontext/bwa/ /referenz/bwa-heckmann-web/
# Pruefwerkzeuge vorab installieren: zur Laufzeit gibt es kein npm-Netz.
RUN cd /home/node/.claude/skills/website-meisterwerk/vorlage/tools \
    && PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm install --silent --no-audit --no-fund

ENV CHROME=/home/node/.cache/ms-playwright/chromium-1248/chrome-linux-arm64/chrome \
    PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 \
    DISABLE_TELEMETRY=1 \
    DISABLE_ERROR_REPORTING=1 \
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1

COPY --chown=node:node worker.sh auftrag.md /motor/
ENTRYPOINT ["bash", "/motor/worker.sh"]
