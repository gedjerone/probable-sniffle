FROM python:3.13-slim
WORKDIR /app
RUN pip install --no-cache-dir uv==0.11.5
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev
ENV PATH="/app/.venv/bin:$PATH" PYTHONDONTWRITEBYTECODE=1
COPY . .
USER 10001:10001
CMD ["uvicorn","main:app","--host","0.0.0.0","--port","8000","--no-access-log"]
