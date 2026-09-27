import logging
from typing import Dict, Any, Optional
from datetime import datetime, timezone

logger = logging.getLogger(__name__)


class GenerationTracker:
    """
    Rastreador en memoria de trabajos de generación de IA.
    Permite consultar el estado de una tarea cuando el cliente se desconecta o recarga la página.
    """

    def __init__(self, max_history: int = 200):
        self._jobs: Dict[str, Dict[str, Any]] = {}
        self.max_history = max_history

    def register_job(self, job_id: str, ref_evaluacion: str, tipo_generacion: str = "DOCUMENTO"):
        if not job_id:
            return

        # Limitar tamaño de historial
        if len(self._jobs) >= self.max_history:
            oldest_key = next(iter(self._jobs))
            del self._jobs[oldest_key]

        self._jobs[job_id] = {
            "job_id": job_id,
            "ref_evaluacion": ref_evaluacion,
            "tipo_generacion": tipo_generacion,
            "status": "GENERANDO",
            "started_at": datetime.now(timezone.utc).isoformat(),
            "completed_at": None,
            "archivo_id": None,
            "nombre_archivo": None,
            "error": None,
        }
        logger.info(f"[Tracker] Trabajo '{job_id}' registrado para evaluación '{ref_evaluacion}'.")

    def complete_job(
        self,
        job_id: str,
        archivo_id: str,
        nombre_archivo: str,
        extra: Optional[Dict[str, Any]] = None,
    ):
        if not job_id:
            return

        job = self._jobs.get(job_id)
        if not job:
            job = {
                "job_id": job_id,
                "status": "COMPLETADO",
                "started_at": datetime.now(timezone.utc).isoformat(),
            }
            self._jobs[job_id] = job

        job["status"] = "COMPLETADO"
        job["archivo_id"] = str(archivo_id)
        job["nombre_archivo"] = nombre_archivo
        job["completed_at"] = datetime.now(timezone.utc).isoformat()
        if extra:
            job.update(extra)

        logger.info(f"[Tracker] Trabajo '{job_id}' marcado como COMPLETADO. Archivo: {archivo_id}")

    def fail_job(self, job_id: str, error_message: str):
        if not job_id:
            return

        job = self._jobs.get(job_id)
        if not job:
            job = {
                "job_id": job_id,
                "status": "ERROR",
                "started_at": datetime.now(timezone.utc).isoformat(),
            }
            self._jobs[job_id] = job

        job["status"] = "ERROR"
        job["error"] = error_message
        job["failed_at"] = datetime.now(timezone.utc).isoformat()
        logger.error(f"[Tracker] Trabajo '{job_id}' marcado como ERROR: {error_message}")

    def get_job(self, job_id: str) -> Optional[Dict[str, Any]]:
        return self._jobs.get(job_id)


generation_tracker = GenerationTracker()
