import io
import logging
import re
from datetime import UTC, datetime
from typing import Any

from core.config import settings
from core.supabase_client import get_supabase_client
from pypdf import PdfWriter
from schemas.template_schemas import DocumentoPlantillaJSON

logger = logging.getLogger(__name__)


class TemplatePersistenceService:
    """
    Servicio encargado de persistir directamente en Supabase (Storage y tabla_archivo)
    los documentos e instrumentos de evaluación generados por IA, y de emitir de forma
    autónoma las notificaciones institucionales en tabla_notificacion sin depender del navegador.
    """

    def __init__(self, bucket_name: str = settings.STORAGE_BUCKET_MATERIAL):
        self.bucket_name = bucket_name

    def _generate_base_pdf(self, doc: DocumentoPlantillaJSON) -> bytes:
        """
        Genera un binario PDF mínimo válido utilizando pypdf que concuerda con
        las dimensiones de hoja configuradas (LETTER o A4).
        """
        writer = PdfWriter()
        tamano = getattr(doc.configuracion_global, "tamano_hoja", "LETTER")
        if str(tamano).upper() == "A4":
            writer.add_blank_page(width=595.28, height=841.89)
        else:
            writer.add_blank_page(width=612.0, height=792.0)

        buf = io.BytesIO()
        writer.write(buf)
        return buf.getvalue()

    def persist_generated_template(
        self,
        eval_id: str,
        doc: DocumentoPlantillaJSON,
        tipo_documento: str = "DOCUMENTO",
        ref_gestor: str | None = None,
        nombre_docente: str | None = None,
    ) -> dict[str, Any]:
        """
        Guarda el documento generado en tabla_archivo y su binario en Supabase Storage.
        Tras la persistencia exitosa, emite autónomamente una notificación en tabla_notificacion.
        """
        supabase = get_supabase_client()

        # 1. Inyectar nombre del docente si fue provisto
        if nombre_docente:
            for b in doc.bloques:
                if getattr(b, "tipo", None) == "ENCABEZADO_INSTITUCIONAL":
                    if hasattr(b.contenido, "docente"):
                        b.contenido.docente = nombre_docente
                    elif isinstance(b.contenido, dict):
                        b.contenido["docente"] = nombre_docente

        # 2. Resolver ref_gestor y ref_curso desde tabla_evaluacion
        ref_curso = None
        try:
            eval_res = (
                supabase.table("tabla_evaluacion")
                .select("ref_gestor, ref_curso")
                .eq("id", eval_id)
                .maybe_single()
                .execute()
            )
            if eval_res and eval_res.data:
                if not ref_gestor and "ref_gestor" in eval_res.data:
                    ref_gestor = eval_res.data["ref_gestor"]
                if "ref_curso" in eval_res.data:
                    ref_curso = eval_res.data["ref_curso"]
        except Exception as e:
            logger.warning(
                f"[Persistence] No se pudo resolver ref_gestor/ref_curso desde tabla_evaluacion: {e}"
            )

        if not ref_gestor:
            raise ValueError(
                f"No se pudo determinar el docente gestor (ref_gestor) para la evaluación '{eval_id}'."
            )

        # 3. Construir nombres y rutas únicas de Storage
        timestamp = int(datetime.now(UTC).timestamp() * 1000)
        raw_title = (getattr(doc, "titulo_documento", None) or "Documento").strip()
        slug = re.sub(r"[^a-zA-Z0-9.-]", "_", raw_title)

        if not slug.lower().endswith(".pdf"):
            final_name = f"{raw_title}.pdf"
            storage_file_name = f"{slug}.pdf"
        else:
            final_name = raw_title
            storage_file_name = slug

        storage_path = f"evaluaciones/{eval_id}/{timestamp}_{storage_file_name}"
        raw_storage_path = storage_path.replace(".pdf", "_raw.pdf")

        # 4. Generar binario PDF base en memoria
        pdf_bytes = self._generate_base_pdf(doc)

        # 5. Subir a Supabase Storage (ambas rutas: activa y _raw)
        try:
            file_options = {"content-type": "application/pdf", "upsert": "true"}
            supabase.storage.from_(self.bucket_name).upload(
                raw_storage_path, pdf_bytes, file_options
            )
            supabase.storage.from_(self.bucket_name).upload(
                storage_path, pdf_bytes, file_options
            )
        except Exception as e:
            logger.error(f"[Persistence] Error al subir PDF a Storage ({storage_path}): {e}")
            raise

        # 6. Insertar registro en tabla_archivo
        doc_dump = doc.model_dump() if hasattr(doc, "model_dump") else doc
        db_payload = {
            "ref_evaluacion": eval_id,
            "ref_gestor": str(ref_gestor),
            "nombre": final_name,
            "tipo_mime": "application/pdf",
            "storage_path": storage_path,
            "tipo_documento": tipo_documento,  # 'DOCUMENTO' o 'INSTRUMENTO'
            "origen": "IA",
            "qr_inyectado": False,
            "estado_visibilidad": "OCULTO",
            "datos_plantilla": doc_dump,
        }

        try:
            insert_res = (
                supabase.table("tabla_archivo")
                .insert(db_payload)
                .execute()
            )

            if not insert_res.data:
                raise RuntimeError("La inserción en tabla_archivo no retornó datos.")

            saved_record = insert_res.data[0] if isinstance(insert_res.data, list) else insert_res.data
            logger.info(
                f"[Persistence] ✅ Documento persistido exitosamente en tabla_archivo con ID: {saved_record['id']}"
            )

            # 7. Insertar notificación autónoma de generación completa en tabla_notificacion
            doc_clean_name = raw_title[:-4] if raw_title.lower().endswith(".pdf") else raw_title
            tipo_plantilla = getattr(doc, "tipo_plantilla", None) or tipo_documento
            if ref_curso:
                url_destino = (
                    f"/docente/curso/{ref_curso}/evaluacion/{eval_id}/plantilla"
                    f"?tipo={tipo_plantilla}&archivoId={saved_record['id']}"
                )
            else:
                url_destino = "/docente/notificaciones"

            notification_payload = {
                "ref_usuario": str(ref_gestor),
                "ref_evaluacion": eval_id,
                "ref_curso": str(ref_curso) if ref_curso else None,
                "ref_emisor": str(ref_gestor),
                "tipo_evento": "IA_GENERACION_COMPLETA",
                "titulo": f"Generación completada: {doc_clean_name}",
                "mensaje": f'El asistente IA finalizó la estructuración de "{doc_clean_name}". Haz clic para abrirlo en el editor.',
                "url_destino": url_destino,
                "metadata": {
                    "archivo_id": str(saved_record["id"]),
                    "nombre_archivo": final_name,
                    "tipo_documento": saved_record.get("tipo_documento", tipo_documento),
                    "origen": "IA",
                },
                "leido": False,
            }

            try:
                supabase.table("tabla_notificacion").insert(notification_payload).execute()
                logger.info(
                    f"[Persistence] ✅ Notificación 'IA_GENERACION_COMPLETA' emitida para usuario {ref_gestor}"
                )
            except Exception as notif_err:
                logger.error(
                    f"[Persistence] Error no bloqueante al registrar notificación en tabla_notificacion: {notif_err}",
                    exc_info=True,
                )

            return {
                "id": str(saved_record["id"]),
                "nombre": saved_record["nombre"],
                "storage_path": saved_record["storage_path"],
                "tipo_documento": saved_record["tipo_documento"],
            }
        except Exception as e:
            logger.error(f"[Persistence] Error al insertar en tabla_archivo: {e}", exc_info=True)
            # Limpiar archivo en storage si la inserción en DB falló
            try:
                supabase.storage.from_(self.bucket_name).remove([storage_path, raw_storage_path])
            except Exception:
                pass
            raise

    def notify_generation_error(
        self,
        eval_id: str,
        ref_gestor: str,
        doc_name: str,
        error_msg: str,
        course_id: str | None = None,
    ) -> dict[str, Any] | None:
        """
        Emite una notificación de fallo de generación en tabla_notificacion para el docente gestor.
        """
        supabase = get_supabase_client()
        clean_doc_name = doc_name[:-4] if doc_name.lower().endswith(".pdf") else doc_name

        if not course_id and eval_id:
            try:
                eval_res = (
                    supabase.table("tabla_evaluacion")
                    .select("ref_curso")
                    .eq("id", eval_id)
                    .single()
                    .execute()
                )
                if eval_res.data and "ref_curso" in eval_res.data:
                    course_id = eval_res.data["ref_curso"]
            except Exception as e:
                logger.warning(
                    f"[Persistence] No se pudo resolver ref_curso para notificación de error: {e}"
                )

        error_notification_payload = {
            "ref_usuario": str(ref_gestor),
            "ref_evaluacion": eval_id,
            "ref_curso": str(course_id) if course_id else None,
            "ref_emisor": str(ref_gestor),
            "tipo_evento": "IA_GENERACION_ERROR",
            "titulo": f"Error en generación: {clean_doc_name}",
            "mensaje": f'No se pudo completar la estructuración de "{clean_doc_name}". {error_msg}',
            "url_destino": (
                f"/docente/curso/{course_id}/evaluacion/{eval_id}/generar-ia"
                if course_id
                else "/docente/cursos"
            ),
            "metadata": {
                "eval_id": eval_id,
                "nombre_documento": doc_name,
                "error": error_msg,
                "origen": "IA",
            },
            "leido": False,
        }

        try:
            insert_res = supabase.table("tabla_notificacion").insert(error_notification_payload).execute()
            logger.info(
                f"[Persistence] ⚠️ Notificación 'IA_GENERACION_ERROR' registrada para gestor {ref_gestor}"
            )
            return insert_res.data[0] if insert_res.data and isinstance(insert_res.data, list) else (insert_res.data or None)
        except Exception as e:
            logger.error(
                f"[Persistence] Error no bloqueante al registrar notificación de error: {e}",
                exc_info=True,
            )
            return None


template_persistence_service = TemplatePersistenceService()
