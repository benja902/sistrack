import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import {
  createInventoryMovement,
  fetchCuyBalances,
  fetchCuyCounts,
  fetchCuyKardex,
  fetchInventorySource,
  fetchInventoryExistence,
  fetchInventoryExistences,
  fetchInventoryMovement,
  fetchInventoryMovements,
} from '../api/inventory.api'

export const inventoryQueryKeys = {
  all: ['inventory'] as const,
  source: ['inventory', 'source'] as const,
  cuyBalances: (centerCode?: string) => ['inventory', 'cuy-balances', centerCode ?? 'all'] as const,
  cuyCounts: (centerCode?: string, onlyDifferences = false) => [
    'inventory',
    'cuy-counts',
    centerCode ?? 'all',
    onlyDifferences,
  ] as const,
  cuyKardex: (centerCode?: string) => ['inventory', 'cuy-kardex', centerCode ?? 'all'] as const,
  existences: (centerCode?: string) => [
    ...inventoryQueryKeys.all,
    'existences',
    centerCode ?? 'all',
  ] as const,
  existence: (existenceId: string) => [
    ...inventoryQueryKeys.all,
    'existence',
    existenceId,
  ] as const,
  movements: (centerCode?: string) => [
    ...inventoryQueryKeys.all,
    'movements',
    centerCode ?? 'all',
  ] as const,
  movement: (movementId: string) => [
    ...inventoryQueryKeys.all,
    'movement',
    movementId,
  ] as const,
}

export function useInventoryExistences(centerCode?: string) {
  return useQuery({
    queryKey: inventoryQueryKeys.existences(centerCode),
    queryFn: () => fetchInventoryExistences(centerCode),
  })
}

export function useInventoryExistence(existenceId: string) {
  return useQuery({
    queryKey: inventoryQueryKeys.existence(existenceId),
    queryFn: () => fetchInventoryExistence(existenceId),
    enabled: Boolean(existenceId),
  })
}

export function useInventoryMovements(centerCode?: string) {
  return useQuery({
    queryKey: inventoryQueryKeys.movements(centerCode),
    queryFn: () => fetchInventoryMovements(centerCode),
  })
}

export function useInventoryMovement(movementId: string) {
  return useQuery({
    queryKey: inventoryQueryKeys.movement(movementId),
    queryFn: () => fetchInventoryMovement(movementId),
    enabled: Boolean(movementId),
  })
}

export function useCreateInventoryMovement() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createInventoryMovement,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: inventoryQueryKeys.all }),
  })
}


export function useInventorySource() {
  return useQuery({
    queryKey: inventoryQueryKeys.source,
    queryFn: fetchInventorySource,
    staleTime: 5 * 60 * 1000,
  })
}

export function useCuyBalances(centerCode?: string) {
  return useQuery({
    queryKey: inventoryQueryKeys.cuyBalances(centerCode),
    queryFn: () => fetchCuyBalances(centerCode),
  })
}

export function useCuyKardex(centerCode?: string) {
  return useQuery({
    queryKey: inventoryQueryKeys.cuyKardex(centerCode),
    queryFn: () => fetchCuyKardex(centerCode),
  })
}

export function useCuyCounts(centerCode?: string, onlyDifferences = false) {
  return useQuery({
    queryKey: inventoryQueryKeys.cuyCounts(centerCode, onlyDifferences),
    queryFn: () => fetchCuyCounts(centerCode, onlyDifferences),
  })
}
