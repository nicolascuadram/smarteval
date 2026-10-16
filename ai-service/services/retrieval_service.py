import logging
import math
from collections import Counter
from typing import Any, Dict, List, Optional
from core.supabase_client import get_supabase_client
from services.embedding_service import embedding_service
from services.query_transformer import query_transformer
from services.trace_service import GenerationTracer

logger = logging.getLogger(__name__)


def cosine_similarity(v1: List[float], v2: List[float]) -> float:
    """Calcula la similitud coseno entre dos vectores numéricos."""
    if not v1 or not v2 or len(v1) != len(v2):
        return 0.0
    dot = sum(a * b for a, b in zip(v1, v2))
    norm1 = math.sqrt(sum(a * a for a in v1))
    norm2 = math.sqrt(sum(b * b for b in v2))
    if norm1 == 0.0 or norm2 == 0.0:
        return 0.0
    return dot / (norm1 * norm2)


def apply_mmr(
    candidates: List[Dict[str, Any]],
    candidate_embeddings: Dict[str, List[float]],
    top_k: int = 5,
    lambda_param: float = 0.65,
) -> List[Dict[str, Any]]:
    """
    Aplica el algoritmo Maximal Marginal Relevance (MMR) para seleccionar un subconjunto
    diverso de chunks que balancea relevancia con respecto a la consulta y mínima redundancia mutua.
    """
    if len(candidates) <= top_k:
        return candidates

    selected: List[Dict[str, Any]] = []
    remaining = list(candidates)

    # El primer elemento seleccionado es el de mayor similitud con la consulta
    first_choice = max(remaining, key=lambda c: c.get("similarity", 0.0))
    selected.append(first_choice)
    remaining.remove(first_choice)

    while len(selected) < top_k and remaining:
        best_score = -float("inf")
        best_candidate = None

        for cand in remaining:
            cand_id = str(cand["id"])
            cand_emb = candidate_embeddings.get(cand_id)
            query_sim = cand.get("similarity", 0.0)

            # Si tenemos embedding, calculamos similitud máxima con los ya seleccionados
            if cand_emb:
                max_sim_to_selected = 0.0
                for sel in selected:
                    sel_id = str(sel["id"])
                    sel_emb = candidate_embeddings.get(sel_id)
                    if sel_emb:
                        sim = cosine_similarity(cand_emb, sel_emb)
                        if sim > max_sim_to_selected:
                            max_sim_to_selected = sim
            else:
                max_sim_to_selected = 0.0

            # Fórmula MMR: lambda * sim(Query, cand) - (1 - lambda) * max(sim(cand, sel))
            mmr_score = (lambda_param * query_sim) - ((1.0 - lambda_param) * max_sim_to_selected)

            if mmr_score > best_score:
                best_score = mmr_score
                best_candidate = cand

        if best_candidate:
            selected.append(best_candidate)
            remaining.remove(best_candidate)
        else:
            break

    return selected


class RetrievalService:
    """
    Servicio de recuperación avanzada RAG V2 sobre PostgreSQL.
    
    Características:
    - Eje 1: Query Transformation & HyDE para mitigar Semantic Mismatch en órdenes procedurales.
    - Eje 3: Small-to-Big Reassembly (entrega párrafos completos de 1500 chars al LLM).
    - Eje 4: Búsqueda Híbrida (Dense Vector + BM25 Sparse vía RPC match_documents_hybrid con RRF).
    - Eje 5: Diversificación por Mapeo Curricular y cuotas de página.
    """

    async def retrieve_context(
        self,
        ref_evaluacion: str,
        query: str,
        top_k: int = 5,
        fetch_k: int = 20,
        lambda_param: float = 0.65,
        use_mmr: bool = True,
        tracer: Optional[GenerationTracer] = None,
        contexto_adicional: Optional[Dict[str, Any]] = None,
        tipo_evaluacion: str = "PRUEBA",
        archivos_ids: Optional[List[str]] = None,
    ) -> List[Dict[str, Any]]:
        """
        Recupera los chunks conceptuales más relevantes, íntegros y diversos para una evaluación,
        opcionalmente acotados a una lista específica de archivos seleccionados (archivos_ids).
        """
        raw_query = (query or "").strip()

        # Si se especificó explícitamente una lista vacía de archivos, omitir búsqueda RAG
        if archivos_ids is not None and len(archivos_ids) == 0:
            logger.info(
                f"RAG V2 | No se seleccionaron archivos de contexto para evaluación '{ref_evaluacion}'. Omitiendo búsqueda."
            )
            if tracer:
                tracer.log_rag_retrieval(
                    query=raw_query,
                    transformed_query="",
                    embedding_dim=0,
                    raw_candidates_count=0,
                    selected_chunks=[],
                    no_context_fallback=True,
                    retrieval_mode="OMITTED_NO_FILES",
                )
            return []

        supabase = get_supabase_client()

        # 1. Eje 1: Transformación Inteligente de la Consulta (Query Transformation)
        transformed_query = query_transformer.transform_query(
            raw_prompt=raw_query,
            contexto_adicional=contexto_adicional,
            tipo_evaluacion=tipo_evaluacion,
        )

        logger.info(
            f"RAG V2 | Evaluación '{ref_evaluacion}': Query Original='{raw_query[:50]}' -> "
            f"Query Transformada='{transformed_query[:80]}...' | Filtro Archivos={archivos_ids}"
        )

        # 2. Generar embedding vectorial de la consulta transformada
        try:
            embs = await embedding_service.generate_embeddings([transformed_query])
            query_emb = embs[0] if embs else []
        except Exception as e:
            logger.error(f"Fallo al computar embedding de consulta para RAG: {e}", exc_info=True)
            if tracer:
                tracer.log_rag_retrieval(
                    query=raw_query,
                    transformed_query=transformed_query,
                    embedding_dim=0,
                    raw_candidates_count=0,
                    selected_chunks=[],
                    no_context_fallback=True,
                )
            return []

        if not query_emb:
            return []

        # 3. Eje 4: Búsqueda Híbrida con RRF (Dense Vector + BM25 Sparse)
        candidates = []
        retrieval_mode = "HYBRID_RRF"
        sparse_query = f"{raw_query} {transformed_query}".strip()

        rpc_params: Dict[str, Any] = {
            "query_text": sparse_query,
            "query_embedding": query_emb,
            "match_count": fetch_k,
            "filter": {"ref_evaluacion": ref_evaluacion},
            "rrf_k": 60,
        }
        if archivos_ids:
            rpc_params["archivos_filter"] = archivos_ids

        try:
            match_res = supabase.rpc("match_documents_hybrid", rpc_params).execute()
            candidates = match_res.data or []
        except Exception as e:
            logger.warning(
                f"RPC match_documents_hybrid no disponible o falló ({e}). Ejecutando fallback denso match_documents..."
            )
            retrieval_mode = "DENSE_FALLBACK"
            fallback_params: Dict[str, Any] = {
                "query_embedding": query_emb,
                "match_count": fetch_k,
                "filter": {"ref_evaluacion": ref_evaluacion},
            }
            if archivos_ids:
                fallback_params["archivos_filter"] = archivos_ids

            try:
                match_res = supabase.rpc("match_documents", fallback_params).execute()
                candidates = match_res.data or []
            except Exception as e2:
                logger.error(f"Fallo total en RPCs de búsqueda vectorial: {e2}", exc_info=True)
                candidates = []

        if not candidates:
            logger.info(f"No se encontraron vectores de contexto para evaluación '{ref_evaluacion}'.")
            if tracer:
                tracer.log_rag_retrieval(
                    query=raw_query,
                    transformed_query=transformed_query,
                    embedding_dim=len(query_emb),
                    raw_candidates_count=0,
                    selected_chunks=[],
                    no_context_fallback=True,
                    retrieval_mode=retrieval_mode,
                )
            return []

        logger.info(f"Recuperados {len(candidates)} chunks candidatos mediante {retrieval_mode}.")

        # 4. Eje 5: Diversificación Curricular y Prevención de Concentración Espacial
        # Controlamos cuotas por página y deduplicamos por parent_id
        selected_candidates: List[Dict[str, Any]] = []
        seen_parent_ids: set[str] = set()
        page_counts: Counter[int] = Counter()
        deferred_candidates: List[Dict[str, Any]] = []

        for cand in candidates:
            meta = cand.get("metadata") or {}
            # Si no tiene parent_id, usar id de la fila
            p_id = meta.get("parent_id") or str(cand.get("id"))
            page_num = meta.get("page_number")

            # Deduplicación Small-to-Big: si dos child pertenecen al mismo parent, no repetir el parent
            if p_id in seen_parent_ids:
                continue

            # Si ya tenemos 2 fragmentos de esta misma página y hay otros candidatos disponibles
            if page_num is not None and page_counts[page_num] >= 2 and len(candidates) > top_k:
                deferred_candidates.append(cand)
                continue

            seen_parent_ids.add(p_id)
            if page_num is not None:
                page_counts[page_num] += 1
            selected_candidates.append(cand)

            if len(selected_candidates) >= top_k:
                break

        # Si no alcanzamos top_k por el límite de páginas, completar con diferidos
        if len(selected_candidates) < top_k and deferred_candidates:
            for cand in deferred_candidates:
                meta = cand.get("metadata") or {}
                p_id = meta.get("parent_id") or str(cand.get("id"))
                if p_id not in seen_parent_ids:
                    seen_parent_ids.add(p_id)
                    selected_candidates.append(cand)
                    if len(selected_candidates) >= top_k:
                        break

        # 5. Eje 3: Reensamblado Small-to-Big
        # Entregar al LLM el bloque completo (parent_content) para evitar frases o tablas truncadas
        formatted_chunks = []
        for c in selected_candidates:
            meta = c.get("metadata") or {}
            parent_text = meta.get("parent_content")
            # Fallback transparente a content si es un chunk legacy sin parent_content
            delivered_content = parent_text.strip() if parent_text else c.get("content", "").strip()

            formatted_chunks.append(
                {
                    "id": str(c.get("id", "")),
                    "content": delivered_content,
                    "similarity": float(c.get("similarity", 0.0)),
                    "nombre_archivo": meta.get("nombre_archivo", "documento"),
                    "chunk_idx": meta.get("chunk_idx", 0),
                    "page_number": meta.get("page_number"),
                    "section_title": meta.get("section_title"),
                    "total_chunks": meta.get("total_chunks", 1),
                    "metadata": meta,
                }
            )

        # 6. Registrar en tracer con auditoría de RAG V2
        if tracer:
            tracer.log_rag_retrieval(
                query=raw_query,
                transformed_query=transformed_query,
                embedding_dim=len(query_emb),
                raw_candidates_count=len(candidates),
                selected_chunks=formatted_chunks,
                lambda_param=lambda_param,
                no_context_fallback=False,
                retrieval_mode=f"{retrieval_mode}_SMALL_TO_BIG",
            )

        return formatted_chunks


retrieval_service = RetrievalService()
