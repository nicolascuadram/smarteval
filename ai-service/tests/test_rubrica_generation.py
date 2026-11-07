import uuid
import pytest
from pydantic import ValidationError
from schemas.template_schemas import (
    BloqueMatrizRubrica,
    MatrizRubricaPayload,
    NivelDesempeno,
    CriterioRubrica,
    DocumentoRubricaJSON,
    RespuestaBloquesRubricaJSON,
)
from api.v1.generate import GenerateInstrumentRequest
from services.prompt_service import prompt_service


def _crear_niveles(n: int) -> list[dict]:
    titulos = ["NIVEL " + str(i + 1) for i in range(n)]
    return [
        {"id": f"lvl_{i+1}", "titulo": titulos[i], "rango_nota": f"({i+1}.0)", "puntos": i + 1}
        for i in range(n)
    ]


def _crear_criterio(niveles_ids: list[str]) -> dict:
    return {
        "id": "crit_1",
        "nombre": "Criterio de Evaluación Principal",
        "peso_porcentaje": 100.0,
        "descriptores_por_nivel": {lvl_id: f"Descriptor para {lvl_id}" for lvl_id in niveles_ids},
    }


def test_generate_instrument_request_validation():
    eval_id = uuid.uuid4()
    # Válido con cantidad_columnas en rango [3, 7]
    for c in range(3, 8):
        req = GenerateInstrumentRequest(
            ref_evaluacion=eval_id,
            tipo_instrumento="RUBRICA",
            prueba_json={"titulo_documento": "Prueba"},
            cantidad_columnas=c,
        )
        assert req.cantidad_columnas == c

    # Válido con cantidad_columnas=None
    req_none = GenerateInstrumentRequest(
        ref_evaluacion=eval_id,
        tipo_instrumento="RUBRICA",
        prueba_json={"titulo_documento": "Prueba"},
        cantidad_columnas=None,
    )
    assert req_none.cantidad_columnas is None

    # Inválido: < 3 o > 7
    with pytest.raises(ValidationError):
        GenerateInstrumentRequest(
            ref_evaluacion=eval_id,
            tipo_instrumento="RUBRICA",
            prueba_json={"titulo_documento": "Prueba"},
            cantidad_columnas=2,
        )

    with pytest.raises(ValidationError):
        GenerateInstrumentRequest(
            ref_evaluacion=eval_id,
            tipo_instrumento="RUBRICA",
            prueba_json={"titulo_documento": "Prueba"},
            cantidad_columnas=8,
        )


def test_rubrica_prompt_with_explicit_columns():
    prueba_json = {
        "titulo_documento": "Taller Práctico de Algoritmos",
        "bloques": [
            {
                "tipo": "ITEM_PREGUNTA",
                "contenido": {"numero": "1", "enunciado": "Implementar Dijkstra.", "puntaje": 10.0},
            }
        ],
    }

    # Probar con 3, 4, 6 y 7 columnas parametrizadas en contexto_adicional
    for num_cols in [3, 4, 6, 7]:
        system_prompt, user_prompt = prompt_service.build_instrument_prompt(
            tipo_instrumento="RUBRICA",
            prueba_json=prueba_json,
            instrucciones="Enfocar en eficiencia temporal.",
            contexto_adicional={"cantidad_columnas": num_cols},
        )

        assert f"EXACTAMENTE {num_cols} NIVELES DE DESEMPEÑO" in system_prompt
        assert f'"cantidad_columnas": {num_cols}' in system_prompt


def test_rubrica_prompt_default_columns():
    prueba_json = {
        "titulo_documento": "Prueba Parcial 2",
        "bloques": [],
    }

    system_prompt, user_prompt = prompt_service.build_instrument_prompt(
        tipo_instrumento="RUBRICA",
        prueba_json=prueba_json,
        instrucciones="",
        contexto_adicional={},
    )

    assert "3 A 7 NIVELES GRADUADOS" in system_prompt
    assert "escala canónica institucional de 5 niveles" in system_prompt
    assert '"cantidad_columnas": 5' in system_prompt


def test_rubrica_schema_validation_adaptive_levels():
    # Validar que MatrizRubricaPayload acepta y sincroniza 3, 4, 5, 6 y 7 niveles
    for n in range(3, 8):
        niveles_data = _crear_niveles(n)
        niveles_ids = [lvl["id"] for lvl in niveles_data]
        criterio_data = _crear_criterio(niveles_ids)

        payload_data = {
            "niveles": niveles_data,
            "criterios": [criterio_data],
            "mostrar_peso": True,
            "mostrar_resumen_calificacion": True,
            "espacio_retroalimentacion": True,
        }

        # Validación directa del payload
        payload = MatrizRubricaPayload.model_validate(payload_data)
        assert len(payload.niveles) == n
        assert payload.cantidad_columnas == n

        # Validación dentro de un Bloque
        bloque = BloqueMatrizRubrica.model_validate({
            "id": f"b_rub_{n}",
            "tipo": "MATRIZ_RUBRICA",
            "contenido": payload_data,
        })
        assert bloque.contenido.cantidad_columnas == n
        assert len(bloque.contenido.niveles) == n


def test_rubrica_schema_rejection_out_of_bounds():
    # Menos de 3 niveles debe ser rechazado
    niveles_2 = _crear_niveles(2)
    with pytest.raises(ValidationError):
        MatrizRubricaPayload.model_validate({
            "niveles": niveles_2,
            "criterios": [_crear_criterio(["lvl_1", "lvl_2"])],
        })

    # Más de 7 niveles debe ser rechazado
    niveles_8 = _crear_niveles(8)
    with pytest.raises(ValidationError):
        MatrizRubricaPayload.model_validate({
            "niveles": niveles_8,
            "criterios": [_crear_criterio([f"lvl_{i+1}" for i in range(8)])],
        })
