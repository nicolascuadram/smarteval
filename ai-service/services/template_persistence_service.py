import io
import re
import logging
from typing import Dict, Any, Optional
from datetime import datetime, timezone
from pypdf import PdfWriter

from core.config import settings
from core.supabase_client import get_supabase_client
from schemas.template_schemas import DocumentoPlantillaJSON

logger = logging.getLogger(__name__)


class TemplatePersistenceService:
    """
    Servicio encargado de persistir directamente en Supabase (Storage y tabla_archivo)
    los documentos e instrumentos de evaluación generados por IA.
    Garantiza que el archivo se almacena en el servidor sin depender de la conexión del navegador.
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
        ref_gestor: Optional[str] = None,
        nombre_docente: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Guarda el documento generado en tabla_archivo y su binario en Supabase Storage.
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

        # 2. Resolver ref_gestor si no viene en la solicitud
        if not ref_gestor:
            try:
                eval_res = (
                    supabase.table("tabla_evaluacion")
                    .select("ref_gestor")
                    .eq("id", eval_id)
                    .single()
                    .execute()
                )
                if eval_res.data and "ref_gestor" in eval_res.data:
                    ref_gestor = eval_res.data["ref_gestor"]
            except Exception as e:
                logger.warning(
                    f"[Persistence] No se pudo resolver ref_gestor desde tabla_evaluacion: {e}"
                )

        if not ref_gestor:
            raise ValueError(
                f"No se pudo determinar el docente gestor (ref_gestor) para la evaluación '{eval_id}'."
            )

        # 3. Construir nombres y rutas únicas de Storage
        timestamp = int(datetime.now(timezone.utc).timestamp() * 1000)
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


template_persistence_service = TemplatePersistenceService()
