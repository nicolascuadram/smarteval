from unittest.mock import MagicMock, patch

from schemas.template_schemas import DocumentoPruebaJSON
from services.template_persistence_service import TemplatePersistenceService


def test_persist_generated_template_creates_notification():
    """
    Verifica que al persistir exitosamente una plantilla generada, se consulte ref_curso
    de tabla_evaluacion y se inserte autónomamente el registro en tabla_notificacion
    con tipo_evento IA_GENERACION_COMPLETA y metadatos correctos.
    """
    mock_supabase = MagicMock()

    # Mock tabla_evaluacion
    mock_eval_table = MagicMock()
    mock_eval_table.select.return_value.eq.return_value.maybe_single.return_value.execute.return_value.data = {
        "ref_gestor": "docente_uuid_100",
        "ref_curso": "curso_uuid_200",
    }

    # Mock tabla_archivo
    mock_archivo_table = MagicMock()
    mock_archivo_table.insert.return_value.execute.return_value.data = [
        {
            "id": "archivo_uuid_300",
            "ref_evaluacion": "eval_uuid_50",
            "ref_gestor": "docente_uuid_100",
            "nombre": "Certamen de Algoritmos.pdf",
            "storage_path": "evaluaciones/eval_uuid_50/123_Certamen_de_Algoritmos.pdf",
            "tipo_documento": "DOCUMENTO",
            "origen": "IA",
        }
    ]

    # Mock tabla_notificacion
    mock_notif_table = MagicMock()
    mock_notif_table.insert.return_value.execute.return_value.data = [
        {"id": "notif_uuid_999"}
    ]

    def table_router(table_name):
        if table_name == "tabla_evaluacion":
            return mock_eval_table
        if table_name == "tabla_archivo":
            return mock_archivo_table
        if table_name == "tabla_notificacion":
            return mock_notif_table
        return MagicMock()

    mock_supabase.table.side_effect = table_router

    # Mock Storage bucket
    mock_storage_bucket = MagicMock()
    mock_supabase.storage.from_.return_value = mock_storage_bucket

    service = TemplatePersistenceService(bucket_name="material-evaluaciones")

    doc = DocumentoPruebaJSON(
        tipo_plantilla="PRUEBA",
        titulo_documento="Certamen de Algoritmos",
        configuracion_global={"tamano_hoja": "LETTER"},
        bloques=[],
    )

    with patch("services.template_persistence_service.get_supabase_client", return_value=mock_supabase):
        result = service.persist_generated_template(
            eval_id="eval_uuid_50",
            doc=doc,
            tipo_documento="DOCUMENTO",
            ref_gestor=None,
            nombre_docente="Dra. Ada Lovelace",
        )

    # Validar resultado de archivo
    assert result["id"] == "archivo_uuid_300"
    assert result["nombre"] == "Certamen de Algoritmos.pdf"

    # Validar inserción en tabla_notificacion
    assert mock_notif_table.insert.called
    notif_payload = mock_notif_table.insert.call_args[0][0]
    assert notif_payload["ref_usuario"] == "docente_uuid_100"
    assert notif_payload["ref_evaluacion"] == "eval_uuid_50"
    assert notif_payload["ref_curso"] == "curso_uuid_200"
    assert notif_payload["ref_emisor"] == "docente_uuid_100"
    assert notif_payload["tipo_evento"] == "IA_GENERACION_COMPLETA"
    assert notif_payload["titulo"] == "Generación completada: Certamen de Algoritmos"
    assert "Certamen de Algoritmos" in notif_payload["mensaje"]
    assert notif_payload["url_destino"] == (
        "/docente/curso/curso_uuid_200/evaluacion/eval_uuid_50/plantilla"
        "?tipo=PRUEBA&archivoId=archivo_uuid_300"
    )
    assert notif_payload["metadata"]["archivo_id"] == "archivo_uuid_300"
    assert notif_payload["metadata"]["nombre_archivo"] == "Certamen de Algoritmos.pdf"
    assert notif_payload["metadata"]["origen"] == "IA"
    assert notif_payload["leido"] is False


def test_notify_generation_error():
    """
    Verifica que notify_generation_error resuelva ref_curso si no es provisto
    e inserte un registro en tabla_notificacion con tipo_evento IA_GENERACION_ERROR.
    """
    mock_supabase = MagicMock()

    mock_eval_table = MagicMock()
    mock_eval_table.select.return_value.eq.return_value.single.return_value.execute.return_value.data = {
        "ref_curso": "curso_uuid_resuelto",
    }

    mock_notif_table = MagicMock()
    mock_notif_table.insert.return_value.execute.return_value.data = [
        {"id": "notif_err_1"}
    ]

    def table_router(table_name):
        if table_name == "tabla_evaluacion":
            return mock_eval_table
        if table_name == "tabla_notificacion":
            return mock_notif_table
        return MagicMock()

    mock_supabase.table.side_effect = table_router

    service = TemplatePersistenceService(bucket_name="material-evaluaciones")

    with patch("services.template_persistence_service.get_supabase_client", return_value=mock_supabase):
        res = service.notify_generation_error(
            eval_id="eval_fail_1",
            ref_gestor="docente_uuid_fail",
            doc_name="Pauta de Corrección.pdf",
            error_msg="OpenRouter rate limit superado (429)",
            course_id=None,
        )

    assert res == {"id": "notif_err_1"}
    assert mock_notif_table.insert.called
    notif_payload = mock_notif_table.insert.call_args[0][0]
    assert notif_payload["ref_usuario"] == "docente_uuid_fail"
    assert notif_payload["ref_evaluacion"] == "eval_fail_1"
    assert notif_payload["ref_curso"] == "curso_uuid_resuelto"
    assert notif_payload["tipo_evento"] == "IA_GENERACION_ERROR"
    assert notif_payload["titulo"] == "Error en generación: Pauta de Corrección"
    assert "OpenRouter rate limit superado (429)" in notif_payload["mensaje"]
    assert notif_payload["metadata"]["error"] == "OpenRouter rate limit superado (429)"
    assert notif_payload["leido"] is False


def test_notify_generation_error_with_explicit_course_id():
    """
    Verifica que cuando course_id es provisto explícitamente, se utilice para url_destino
    y no se requiera consultar tabla_evaluacion.
    """
    mock_supabase = MagicMock()
    mock_notif_table = MagicMock()
    mock_notif_table.insert.return_value.execute.return_value.data = [
        {"id": "notif_err_2"}
    ]

    mock_supabase.table.return_value = mock_notif_table

    service = TemplatePersistenceService(bucket_name="material-evaluaciones")

    with patch("services.template_persistence_service.get_supabase_client", return_value=mock_supabase):
        service.notify_generation_error(
            eval_id="eval_explicit",
            ref_gestor="docente_explicit",
            doc_name="Rúbrica de Proyecto",
            error_msg="Error de serialización JSON",
            course_id="curso_explicit_999",
        )

    assert mock_notif_table.insert.called
    payload = mock_notif_table.insert.call_args[0][0]
    assert payload["ref_curso"] == "curso_explicit_999"
    assert payload["url_destino"] == "/docente/curso/curso_explicit_999/evaluacion/eval_explicit/generar-ia"
    assert payload["titulo"] == "Error en generación: Rúbrica de Proyecto"


def test_notify_generation_error_without_course_id_uses_safe_fallback():
    """
    Verifica que si course_id es None y no se logra resolver desde tabla_evaluacion,
    url_destino use el fallback seguro '/docente/cursos' en lugar de una ruta 404.
    """
    mock_supabase = MagicMock()

    mock_eval_table = MagicMock()
    mock_eval_table.select.return_value.eq.return_value.single.return_value.execute.side_effect = Exception("DB timeout")

    mock_notif_table = MagicMock()
    mock_notif_table.insert.return_value.execute.return_value.data = [
        {"id": "notif_err_fallback"}
    ]

    def table_router(table_name):
        if table_name == "tabla_evaluacion":
            return mock_eval_table
        if table_name == "tabla_notificacion":
            return mock_notif_table
        return MagicMock()

    mock_supabase.table.side_effect = table_router

    service = TemplatePersistenceService(bucket_name="material-evaluaciones")

    with patch("services.template_persistence_service.get_supabase_client", return_value=mock_supabase):
        res = service.notify_generation_error(
            eval_id="eval_orphan",
            ref_gestor="docente_1",
            doc_name="Prueba Sin Curso",
            error_msg="Error de conexión",
            course_id=None,
        )

    assert res == {"id": "notif_err_fallback"}
    payload = mock_notif_table.insert.call_args[0][0]
    assert payload["ref_curso"] is None
    assert payload["url_destino"] == "/docente/cursos"
