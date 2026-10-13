import { useMutation } from '@tanstack/react-query'

import { ApiError } from '@/services/http'

import { analyzeDifferences, explainTraceability, queryAiContext } from '../api/ai.api'
import type { AiContext, AiResponse } from '../types/ai.types'

export type AiAction =
  | { operation: 'query'; question: string }
  | { operation: 'explain' }
  | { operation: 'difference'; dispatchId: string }

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string')
}

function isAiFallbackResponse(value: unknown): value is AiResponse {
  if (typeof value !== 'object' || value === null) return false
  const response = value as Record<string, unknown>
  if (response.fallback_used !== true || response.success !== false ||
      response.provider_available !== false ||
      !(response.error_code === null || typeof response.error_code === 'string') ||
      !isStringArray(response.evidencia) || !isStringArray(response.advertencias) ||
      !isStringArray(response.informacion_no_disponible)) return false
  if (response.tipo === 'trazabilidad') {
    return typeof response.resumen === 'string' && typeof response.estado_actual === 'string' &&
      isStringArray(response.observaciones)
  }
  if (response.tipo === 'analisis_diferencia') {
    return typeof response.interpretacion === 'string' &&
      (response.diferencia === null || typeof response.diferencia === 'string') &&
      typeof response.accion_sugerida === 'string'
  }
  return response.tipo === 'consulta_contextual' && typeof response.respuesta === 'string'
}

export function useAiAssistant(context: AiContext) {
  return useMutation({
    retry: false,
    mutationFn: async ({ action, signal }: { action: AiAction; signal: AbortSignal }): Promise<AiResponse> => {
      try {
        if (action.operation === 'explain') return await explainTraceability(context, signal)
        if (action.operation === 'difference') return await analyzeDifferences(action.dispatchId, signal)
        return await queryAiContext(context, action.question, signal)
      } catch (error) {
        if (error instanceof ApiError && error.status === 503 && isAiFallbackResponse(error.body)) {
          return error.body
        }
        throw error
      }
    },
  })
}
