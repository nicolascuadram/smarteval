import asyncio
import logging
from typing import Dict, Any, Optional, Set
from datetime import datetime, timezone

logger = logging.getLogger(__name__)


class GenerationTracker:
    """
    Rastreador pub/sub en memoria de trabajos de generación de IA.
    Gestiona el ciclo de vida de cada job_id y transmite eventos en tiempo real
    (SSE) mediante colas asíncronas concurrentes (asyncio.Queue).
    """

    def __init__(self, max_history: int = 200):
        self._jobs: Dict[str, Dict[str, Any]] = {}
        self._listeners: Dict[str, Set[asyncio.Queue]] = {}
        self.max_history = max_history

    def register_job(self, job_id: str, ref_evaluacion: str, tipo_generacion: str = "DOCUMENTO") -> None:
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
            "paso_actual": 0,
            "total_pasos": 5,
            "porcentaje": 0,
            "descripcion": "Iniciando generación...",
            "started_at": datetime.now(timezone.utc).isoformat(),
            "completed_at": None,
            "failed_at": None,
            "archivo_id": None,
            "nombre_archivo": None,
            "error": None,
        }
        logger.info(f"[Tracker] Trabajo '{job_id}' registrado para evaluación '{ref_evaluacion}'.")

    def subscribe(self, job_id: str) -> asyncio.Queue:
        """
        Crea y registra una cola para un job_id.
        Si el trabajo ya terminó (COMPLETADO o ERROR), encola inmediatamente el estado final.
        Si está en progreso, emite el evento 'connected' y el último paso registrado si existe.
        """
        queue: asyncio.Queue = asyncio.Queue()
        if job_id not in self._listeners:
            self._listeners[job_id] = set()
        self._listeners[job_id].add(queue)

        job = self._jobs.get(job_id)
        if job:
            status = job.get("status")
            if status == "COMPLETADO":
                completed_data = {
                    "job_id": job_id,
                    "status": "COMPLETADO",
                    "archivo_id": job.get("archivo_id"),
                    "nombre_archivo": job.get("nombre_archivo"),
                }
                for k in ("latencia_segundos", "tokens", "modelo_utilizado", "data", "url_editor"):
                    if k in job:
                        completed_data[k] = job[k]
                queue.put_nowait(("completed", completed_data))
                queue.put_nowait(None)  # Marcador de fin de stream
            elif status == "ERROR":
                error_data = {
                    "job_id": job_id,
                    "status": "ERROR",
                    "error": job.get("error", "Error desconocido"),
                }
                queue.put_nowait(("error", error_data))
                queue.put_nowait(None)  # Marcador de fin de stream
            else:
                queue.put_nowait(("connected", {"job_id": job_id, "status": "CONECTADO"}))
                if job.get("paso_actual", 0) > 0:
                    queue.put_nowait((
                        "step",
                        {
                            "job_id": job_id,
                            "pasoActual": job.get("paso_actual", 1),
                            "totalPasos": job.get("total_pasos", 5),
                            "descripcion": job.get("descripcion", ""),
                            "porcentaje": job.get("porcentaje", 0),
                        },
                    ))
        else:
            queue.put_nowait(("connected", {"job_id": job_id, "status": "CONECTADO"}))

        return queue

    def unsubscribe(self, job_id: str, queue: asyncio.Queue) -> None:
        """Desuscribe y remueve la cola para evitar fugas de memoria."""
        if job_id in self._listeners:
            self._listeners[job_id].discard(queue)
            if not self._listeners[job_id]:
                del self._listeners[job_id]

    def emit_event(self, job_id: str, event_type: str, data: Dict[str, Any]) -> None:
        """Pone el evento en todas las colas activas de ese job_id y actualiza el estado interno."""
        if not job_id:
            return

        job = self._jobs.get(job_id)
        if job:
            job["last_event"] = event_type
            job["last_event_at"] = datetime.now(timezone.utc).isoformat()

        listeners = self._listeners.get(job_id, set())
        for q in list(listeners):
            try:
                q.put_nowait((event_type, data))
            except Exception as e:
                logger.warning(f"[Tracker] Error al encolar evento '{event_type}' para job '{job_id}': {e}")

    def emit_step(
        self,
        job_id: str,
        paso_actual: int,
        total_pasos: int = 5,
        descripcion: str = "",
        porcentaje: int = 0,
    ) -> None:
        """Emite evento de progreso con tipo 'step' y actualiza el tracker interno."""
        if not job_id:
            return

        job = self._jobs.get(job_id)
        if job:
            job["status"] = "GENERANDO"
            job["paso_actual"] = paso_actual
            job["total_pasos"] = total_pasos
            job["descripcion"] = descripcion
            job["porcentaje"] = porcentaje

        step_data = {
            "job_id": job_id,
            "pasoActual": paso_actual,
            "totalPasos": total_pasos,
            "descripcion": descripcion,
            "porcentaje": porcentaje,
        }
        self.emit_event(job_id, "step", step_data)
        logger.info(f"[Tracker] Job '{job_id}' paso {paso_actual}/{total_pasos} ({porcentaje}%): {descripcion}")

    def emit_pulse(
        self,
        job_id: str,
        descripcion: str,
        porcentaje: int,
        tiempo_transcurrido: int,
    ) -> None:
        """
        Emite un pulso periódico de actividad ('pulse') durante fases largas (ej. inferencia LLM)
        para refrescar la UI, mantener la conexión SSE activa y brindar retroalimentación al usuario.
        """
        if not job_id:
            return

        job = self._jobs.get(job_id)
        if job:
            job["descripcion"] = descripcion
            job["porcentaje"] = porcentaje

        pulse_data = {
            "job_id": job_id,
            "descripcion": descripcion,
            "porcentaje": porcentaje,
            "tiempo_transcurrido": tiempo_transcurrido,
        }
        self.emit_event(job_id, "pulse", pulse_data)
        logger.debug(f"[Tracker] Job '{job_id}' pulso ({porcentaje}%, {tiempo_transcurrido}s): {descripcion}")

    def complete_job(
        self,
        job_id: str,
        archivo_id: str,
        nombre_archivo: str,
        extra: Optional[Dict[str, Any]] = None,
    ) -> None:
        if not job_id:
            return

        job = self._jobs.get(job_id)
        if not job:
            job = {
                "job_id": job_id,
                "started_at": datetime.now(timezone.utc).isoformat(),
            }
            self._jobs[job_id] = job

        job["status"] = "COMPLETADO"
        job["archivo_id"] = str(archivo_id)
        job["nombre_archivo"] = nombre_archivo
        job["porcentaje"] = 100
        job["descripcion"] = "Generación completada con éxito."
        job["completed_at"] = datetime.now(timezone.utc).isoformat()
        if extra:
            job.update(extra)

        completed_data = {
            "job_id": job_id,
            "status": "COMPLETADO",
            "archivo_id": str(archivo_id),
            "nombre_archivo": nombre_archivo,
        }
        if extra:
            for k, v in extra.items():
                completed_data[k] = v

        self.emit_event(job_id, "completed", completed_data)

        # Enviar marcador especial de finalización a todas las colas activas
        listeners = self._listeners.get(job_id, set())
        for q in list(listeners):
            try:
                q.put_nowait(None)
            except Exception:
                pass

        logger.info(f"[Tracker] Trabajo '{job_id}' marcado como COMPLETADO. Archivo: {archivo_id}")

    def fail_job(self, job_id: str, error_message: str) -> None:
        if not job_id:
            return

        job = self._jobs.get(job_id)
        if not job:
            job = {
                "job_id": job_id,
                "started_at": datetime.now(timezone.utc).isoformat(),
            }
            self._jobs[job_id] = job

        job["status"] = "ERROR"
        job["error"] = error_message
        job["failed_at"] = datetime.now(timezone.utc).isoformat()

        error_data = {
            "job_id": job_id,
            "status": "ERROR",
            "error": error_message,
        }
        self.emit_event(job_id, "error", error_data)

        # Enviar marcador especial de finalización a todas las colas activas
        listeners = self._listeners.get(job_id, set())
        for q in list(listeners):
            try:
                q.put_nowait(None)
            except Exception:
                pass

        logger.error(f"[Tracker] Trabajo '{job_id}' marcado como ERROR: {error_message}")

    def get_job(self, job_id: str) -> Optional[Dict[str, Any]]:
        return self._jobs.get(job_id)

    def clear(self) -> None:
        self._jobs.clear()
        self._listeners.clear()


generation_tracker = GenerationTracker()
