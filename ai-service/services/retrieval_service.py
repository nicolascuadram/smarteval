import logging
import math
from typing import Any, Dict, List, Optional
from core.supabase_client import get_supabase_client
from services.embedding_service import embedding_service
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
    Servicio de recuperación semántica vectorial sobre PostgreSQL (pgvector).
    Ejecuta búsquedas filtradas por evaluación y diversificación temática mediante MMR.
    """

    async def retrieve_context(
        self,
        ref_evaluacion: str,
        query: str,
        top_k: int = 5,
        fetch_k: int = 15,
        lambda_param: float = 0.65,
        use_mmr: bool = True,
        tracer: Optional[GenerationTracer] = None,
    ) -> List[Dict[str, Any]]:
        """
        Recupera los chunks más relevantes y diversos para una evaluación dada.
        Si la evaluación no tiene contexto indexado, retorna lista vacía con degradación airosa.
        """
        supabase = get_supabase_client()
        query_text = (query or "").strip()
        if not query_text:
            query_text = "Evaluación de conocimientos y conceptos fundamentales"

        logger.info(
            f"Iniciando recuperación RAG para evaluación '{ref_evaluacion}' (query: '{query_text[:60]}...')."
        )

        # 1. Generar embedding vectorial de la consulta
        try:
            embs = await embedding_service.generate_embeddings([query_text])
            query_emb = embs[0] if embs else []
        except Exception as e:
            logger.error(f"Fallo al computar embedding de consulta para RAG: {e}", exc_info=True)
            if tracer:
                tracer.log_rag_retrieval(
                    query=query_text,
                    embedding_dim=0,
                    raw_candidates_count=0,
                    selected_chunks=[],
                    no_context_fallback=True,
                )
            return []

        if not query_emb:
            return []

        # 2. Consultar candidatos con match_documents RPC en pgvector
        try:
            match_res = supabase.rpc(
                "match_documents",
                {
                    "query_embedding": query_emb,
                    "match_count": fetch_k,
                    "filter": {"ref_evaluacion": ref_evaluacion},
                },
            ).execute()
            candidates = match_res.data or []
        except Exception as e:
            logger.error(f"Fallo al invocar RPC match_documents en Postgres: {e}", exc_info=True)
            candidates = []

        if not candidates:
            logger.info(f"No se encontraron vectores de contexto para evaluación '{ref_evaluacion}'.")
            if tracer:
                tracer.log_rag_retrieval(
                    query=query_text,
                    embedding_dim=len(query_emb),
                    raw_candidates_count=0,
                    selected_chunks=[],
                    no_context_fallback=True,
                )
            return []

        logger.info(f"Recuperados {len(candidates)} chunks candidatos desde tabla_vector.")

        # 3. Aplicar MMR si está activado y hay múltiples candidatos
        selected_candidates = candidates
        if use_mmr and len(candidates) > top_k:
            candidate_ids = [str(c["id"]) for c in candidates if "id" in c]
            candidate_embeddings: Dict[str, List[float]] = {}

            # Obtener embeddings de los candidatos para el cálculo de similitud mutua
            try:
                vectors_res = (
                    supabase.table("tabla_vector")
                    .select("id, embedding")
                    .in_("id", candidate_ids)
                    .execute()
                )
                if vectors_res.data:
                    for row in vectors_res.data:
                        raw_emb = row.get("embedding")
                        if isinstance(raw_emb, list):
                            candidate_embeddings[str(row["id"])] = raw_emb
                        elif isinstance(raw_emb, str):
                            # Si pgvector lo devuelve como string "[0.1, 0.2...]"
                            cleaned = raw_emb.strip("[]").split(",")
                            candidate_embeddings[str(row["id"])] = [float(x) for x in cleaned if x.strip()]
            except Exception as e:
                logger.warning(f"No se pudieron consultar embeddings para MMR, usando Top-K por similitud: {e}")

            if candidate_embeddings:
                selected_candidates = apply_mmr(
                    candidates=candidates,
                    candidate_embeddings=candidate_embeddings,
                    top_k=top_k,
                    lambda_param=lambda_param,
                )
            else:
                selected_candidates = candidates[:top_k]
        else:
            selected_candidates = candidates[:top_k]

        # 4. Formatear salida estructurada de los chunks
        formatted_chunks = []
        for c in selected_candidates:
            meta = c.get("metadata") or {}
            formatted_chunks.append(
                {
                    "id": str(c.get("id", "")),
                    "content": c.get("content", ""),
                    "similarity": float(c.get("similarity", 0.0)),
                    "nombre_archivo": meta.get("nombre_archivo", "documento"),
                    "chunk_idx": meta.get("chunk_idx", 0),
                    "total_chunks": meta.get("total_chunks", 1),
                    "metadata": meta,
                }
            )

        # 5. Registrar en tracer
        if tracer:
            tracer.log_rag_retrieval(
                query=query_text,
                embedding_dim=len(query_emb),
                raw_candidates_count=len(candidates),
                selected_chunks=formatted_chunks,
                lambda_param=lambda_param,
                no_context_fallback=False,
            )

        return formatted_chunks


retrieval_service = RetrievalService()
