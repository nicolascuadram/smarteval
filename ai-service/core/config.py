from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    PROJECT_NAME: str = "SmartEval AI Service"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api/v1"

    # Conectividad interna con Supabase (Kong Gateway en Docker)
    INTERNAL_SUPABASE_URL: str = "http://kong:8000"
    SUPABASE_SERVICE_ROLE_KEY: str = ""

    # Proveedor de Modelos de Lenguaje y Embeddings
    OPENROUTER_API_KEY: str = ""
    DEFAULT_MODEL_LLM: str = "google/gemini-2.5-flash"
    DEFAULT_MODEL_EMBEDDING: str = "openai/text-embedding-3-small"

    # Configuración de lectura de variables de entorno
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )


settings = Settings()
