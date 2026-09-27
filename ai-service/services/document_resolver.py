import json
import logging
from typing import Any, Dict, List, Optional
from core.supabase_client import get_supabase_client
from services.storage_service import storage_service
from services.parsers.factory import ParserFactory

logger = logging.getLogger(__name__)


def extract_questions_from_blocks(bloques: List[Dict[str, Any]]) -> str:
    """Extrae un resumen textual formateado de preguntas y secciones de bloques JSON."""
    if not isinstance(bloques, list):
        return ""

    extracted = []
    for b in bloques:
        tipo = b.get("tipo")
        contenido = b.get("contenido", {})
        if tipo == "SECCION_TITULO":
            num = contenido.get("numero_seccion", "")
            tit = contenido.get("titulo", "")
            extracted.append(f"\n[Sección {num}]: {tit}")
        elif tipo == "ITEM_PREGUNTA":
            num = contenido.get("numero", "")
            enunciado = contenido.get("enunciado", "")
            puntaje = contenido.get("puntaje", "")
            modalidad = contenido.get("modalidad", "DESARROLLO")
            extracted.append(f"• Pregunta {num} ({puntaje}): {enunciado} [Modalidad: {modalidad}]")
            for sub in contenido.get("sub_incisos", []):
                extracted.append(
                    f"    - Subinciso {sub.get('letra', '')} ({sub.get('puntaje', '')}): {sub.get('enunciado', '')}"
                )
            for opt in contenido.get("opciones_alternativas", []):
                extracted.append(f"    - Alternativa {opt.get('letra', '')}) {opt.get('texto', '')}")

    return "\n".join(extracted)


class DocumentResolver:
    """
    Servicio encargado de recuperar y resolver el contenido textual de una evaluación base
    para formular instrumentos pedagógicos (Rúbricas y Listas de Cotejo).
    Soporta documentos nacidos de plantillas JSON y archivos subidos (PDF, Word, etc.).
    """

    async def resolve_base_document(
        self,
        ref_evaluacion: str,
        prueba_json: Dict[str, Any],
        ref_archivo_base: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Resuelve el contenido del examen base.
        Retorna diccionario con:
          - fuente: "PLANTILLA" | "VECTORES_CONTEXTO" | "PARSER_DIRECTO" | "JSON_RAW"
          - nombre_documento: str
          - contenido_texto: str
          - resumen_preguntas: str (texto formateado para el prompt LLM)
        """
        supabase = get_supabase_client()
        titulo_doc = prueba_json.get("titulo_documento") or "Evaluación Base"

        # 1. Caso A: prueba_json contiene bloques estructurados con preguntas
        bloques = prueba_json.get("bloques", [])
        if isinstance(bloques, list) and len(bloques) > 0:
            has_questions = any(b.get("tipo") in ("ITEM_PREGUNTA", "SECCION_TITULO") for b in bloques)
            if has_questions:
                resumen = extract_questions_from_blocks(bloques)
                logger.info(f"Evaluación base resuelta desde bloques JSON estructurados ('{titulo_doc}').")
                return {
                    "fuente": "PLANTILLA",
                    "nombre_documento": titulo_doc,
                    "contenido_texto": json.dumps(prueba_json, ensure_ascii=False),
                    "resumen_preguntas": resumen,
                }

        # 2. Caso B: No hay bloques, pero se proporcionó el UUID del archivo base
        if ref_archivo_base:
            ref_archivo_str = str(ref_archivo_base)
            logger.info(f"Resolviendo contenido de archivo base '{ref_archivo_str}'...")

            doc_nombre = titulo_doc
            file_data = None
            try:
                file_query = (
                    supabase.table("tabla_archivo")
                    .select("id, nombre, storage_path, tipo_mime, datos_plantilla")
                    .eq("id", ref_archivo_str)
                    .maybe_single()
                    .execute()
                )
                file_data = file_query.data if file_query else None
                if file_data and file_data.get("nombre"):
                    doc_nombre = file_data["nombre"]
            except Exception as e_file:
                logger.warning(f"No se pudo consultar metadata de tabla_archivo para '{ref_archivo_str}': {e_file}")

            # 2.1 Verificar si tiene fragmentos de texto en tabla_vector (ya indexado como contexto)
            try:
                vec_res = (
                    supabase.table("tabla_vector")
                    .select("content, metadata")
                    .eq("ref_archivo", ref_archivo_str)
                    .execute()
                )
                rows = vec_res.data or []
                if len(rows) > 0:
                    # Ordenar por chunk_idx si está en metadata
                    def get_idx(row: dict) -> int:
                        meta = row.get("metadata") or {}
                        return meta.get("chunk_idx", 0)

                    sorted_rows = sorted(rows, key=get_idx)
                    chunks_text = "\n\n".join([r.get("content", "").strip() for r in sorted_rows if r.get("content")])
                    if len(chunks_text) >= 20:
                        logger.info(f"Contenido base resuelto desde {len(sorted_rows)} chunks en tabla_vector.")
                        return {
                            "fuente": "VECTORES_CONTEXTO",
                            "nombre_documento": doc_nombre,
                            "contenido_texto": chunks_text,
                            "resumen_preguntas": chunks_text,
                        }
            except Exception as e_vec:
                logger.warning(f"No se pudieron leer vectores de tabla_vector para '{ref_archivo_str}': {e_vec}")

            # 2.2 Si no tiene vectores, revisar datos_plantilla en BD o parsear archivo físico
            try:
                if file_data:
                    # Si tenía datos_plantilla en BD pero no se pasaron en prueba_json
                    db_plantilla = file_data.get("datos_plantilla")
                    if db_plantilla and isinstance(db_plantilla, dict) and db_plantilla.get("bloques"):
                        resumen = extract_questions_from_blocks(db_plantilla.get("bloques", []))
                        if resumen:
                            return {
                                "fuente": "PLANTILLA_BD",
                                "nombre_documento": doc_nombre,
                                "contenido_texto": json.dumps(db_plantilla, ensure_ascii=False),
                                "resumen_preguntas": resumen,
                            }

                    storage_path = file_data.get("storage_path")
                    tipo_mime = file_data.get("tipo_mime") or ""

                    if storage_path:
                        logger.info(f"Descargando y parseando archivo base '{storage_path}' ({tipo_mime})...")
                        file_bytes = storage_service.download_file(storage_path)
                        parser = ParserFactory.get_parser(mime_type=tipo_mime, filename=doc_nombre)
                        parsed_text = await parser.parse(
                            file_bytes=file_bytes, filename=doc_nombre, mime_type=tipo_mime
                        )

                        if parsed_text and len(parsed_text.strip()) >= 10:
                            logger.info(
                                f"Contenido base extraído exitosamente ({len(parsed_text)} chars) con {parser.__class__.__name__}."
                            )
                            return {
                                "fuente": "PARSER_DIRECTO",
                                "nombre_documento": doc_nombre,
                                "contenido_texto": parsed_text,
                                "resumen_preguntas": parsed_text,
                            }
            except Exception as e_parse:
                logger.error(f"Fallo al descargar/parsear archivo base '{ref_archivo_str}': {e_parse}", exc_info=True)

        # 3. Fallback: Dump serializado del objeto recibido
        logger.warning(f"No se pudo extraer contenido estructurado ni archivo base. Usando fallback crudo.")
        fallback_text = json.dumps(prueba_json, ensure_ascii=False, indent=2)[:3000]
        return {
            "fuente": "JSON_RAW",
            "nombre_documento": titulo_doc,
            "contenido_texto": fallback_text,
            "resumen_preguntas": fallback_text,
        }


document_resolver = DocumentResolver()
