from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    PROJECT_NAME: str = "SmartEval AI Service"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api/v1"

    # Conectividad interna con Supabase (Kong Gateway en Docker)
    INTERNAL_SUPABASE_URL: str = "http://kong:8000"
    SUPABASE_SERVICE_ROLE_KEY: str = ""

    # Seguridad interna BFF <-> ai-service y CORS
    INTERNAL_ADMIN_KEY: str = ""
    ALLOWED_ORIGINS: str = ""
    SITE_URL: str = ""

    # Proveedor de Modelos de Lenguaje y Embeddings
    OPENROUTER_API_KEY: str = ""
    DEFAULT_MODEL_LLM: str = "google/gemini-2.5-flash"
    DEFAULT_MODEL_EMBEDDING: str = "openai/text-embedding-3-small"

    # Almacenamiento Supabase Storage
    STORAGE_BUCKET_MATERIAL: str = "material-evaluaciones"

    # Parámetros de RAG y Embeddings
    EMBEDDING_BATCH_SIZE: int = 25

    # Parámetros de Inferencia y Timeouts (6 minutos para soportar modelos masivos y pruebas extensas)
    OPENROUTER_TIMEOUT_SECONDS: float = 360.0

    # Directorio de Almacenamiento de Trazas y Logs de Generación
    LOGS_GENERATIONS_DIR: str = "/app/logs/generations"

    # Configuración de lectura de variables de entorno
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )

    def get_allowed_origins(self) -> list[str]:
        """Retorna la lista deduplicada de orígenes CORS permitidos."""
        raw = (self.ALLOWED_ORIGINS or "").strip()
        if raw:
            candidates = [origin.strip() for origin in raw.split(",") if origin.strip()]
        else:
            candidates = [
                origin.strip()
                for origin in (
                    self.SITE_URL,
                    "http://localhost:4321",
                    "http://127.0.0.1:4321",
                    "http://localhost:3000",
                    "https://localhost",
                )
                if origin and origin.strip()
            ]
        return list(dict.fromkeys(candidates))


settings = Settings()

