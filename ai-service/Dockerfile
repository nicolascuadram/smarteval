# =========================================================================
# SmartEval — Dockerfile del Microservicio de Inteligencia Artificial (FastAPI)
# =========================================================================
FROM python:3.12-slim

WORKDIR /app

# Configuración de Python para entornos contenerizados
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

# Instalar dependencias del sistema mínimas necesarias
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Copiar e instalar dependencias de Python
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copiar el código fuente del microservicio
COPY . .

# Exponer el puerto del microservicio
EXPOSE 8001

# Ejecutar con Uvicorn
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8001"]
