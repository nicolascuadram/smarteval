import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AdminIaService } from '../services/ai/AdminIaService';

describe('AdminIaService', () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    it('getCatalog debe invocar el endpoint sin force_refresh por defecto', async () => {
        const mockResponse = {
            models: [
                {
                    id: 'openai/text-embedding-3-small',
                    name: 'Text Embedding 3 Small',
                    description: 'Embeddings de OpenAI',
                    context_length: 8191,
                    is_free: false,
                    is_embedding: true,
                    is_vision: false,
                    is_multimodal: false,
                },
            ],
            cached: true,
        };

        const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
            ok: true,
            json: async () => mockResponse,
        } as Response);

        const result = await AdminIaService.getCatalog();
        expect(fetchSpy).toHaveBeenCalledWith('/api/admin/config-ia?action=catalog');
        expect(result.models).toHaveLength(1);
        expect(result.models[0].is_embedding).toBe(true);
    });

    it('getCatalog(true) debe invocar el endpoint con force_refresh=true', async () => {
        const mockResponse = {
            models: [],
            cached: false,
        };

        const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
            ok: true,
            json: async () => mockResponse,
        } as Response);

        const result = await AdminIaService.getCatalog(true);
        expect(fetchSpy).toHaveBeenCalledWith('/api/admin/config-ia?action=catalog&force_refresh=true');
        expect(result.cached).toBe(false);
    });

    it('probeEmbedding debe invocar action=probe-embedding con el ID del modelo', async () => {
        const mockResponse = {
            model_id: 'liquid/lfm-2.5-embedding-350m:free',
            detected_dimension: 1024,
            current_db_dimension: 1536,
            is_compatible: false,
            source: 'known_registry' as const,
        };

        const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
            ok: true,
            json: async () => mockResponse,
        } as Response);

        const result = await AdminIaService.probeEmbedding('liquid/lfm-2.5-embedding-350m:free');
        expect(fetchSpy).toHaveBeenCalledWith(
            '/api/admin/config-ia?action=probe-embedding',
            expect.objectContaining({
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ model_id: 'liquid/lfm-2.5-embedding-350m:free' }),
            })
        );
        expect(result.detected_dimension).toBe(1024);
        expect(result.is_compatible).toBe(false);
    });

    it('migrateDimension debe invocar action=migrate-dimension con la nueva dimensión', async () => {
        const mockResponse = {
            status: 'success',
            new_dimension: 1024,
            message: 'Migración exitosa',
        };

        const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
            ok: true,
            json: async () => mockResponse,
        } as Response);

        const result = await AdminIaService.migrateDimension(1024);
        expect(fetchSpy).toHaveBeenCalledWith(
            '/api/admin/config-ia?action=migrate-dimension',
            expect.objectContaining({
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ new_dimension: 1024 }),
            })
        );
        expect(result.new_dimension).toBe(1024);
    });
});
