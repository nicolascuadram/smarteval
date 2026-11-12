from fastapi import APIRouter

from api.v1.admin import router as admin_router
from api.v1.context import router as context_router
from api.v1.generate import router as generate_router
from api.v1.health import router as health_router

api_router = APIRouter()
api_router.include_router(health_router, tags=["Diagnóstico y Salud"])
api_router.include_router(context_router, prefix="/context", tags=["Contexto de Evaluación"])
api_router.include_router(admin_router, tags=["Administración de IA"])
api_router.include_router(generate_router, prefix="/generate", tags=["Generación de Evaluaciones e Instrumentos"])
