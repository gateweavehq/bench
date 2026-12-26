# The five tools at fixed versions, each at least three days old, and one Chromium for all of them.
FROM node:24-bookworm
RUN apt-get update -qq && apt-get install -y -qq python3-pip python3-venv >/dev/null
WORKDIR /race
RUN npm init -y >/dev/null && npm i --no-fund --no-audit @playwright/mcp@0.0.88 @playwright/cli@0.1.27 agent-browser@0.45.1 @browserbasehq/stagehand@4.5.0 @modelcontextprotocol/sdk@1 zod@4
RUN npx playwright install --with-deps chromium >/dev/null && ln -s "$(find /root/.cache/ms-playwright -name chrome -type f | head -1)" /usr/local/bin/chrome && chrome --version
RUN python3 -m venv /py && /py/bin/pip install -q browser-use==1.0.12
ENV ANONYMIZED_TELEMETRY=false BROWSER_USE_LOGGING_LEVEL=error DO_NOT_TRACK=1
