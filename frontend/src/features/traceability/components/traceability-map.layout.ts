import { Position } from '@xyflow/react'

export function nodeConnection(index: number, count: number) {
  const row = Math.floor(index / 4)
  const forwards = row % 2 === 0
  return {
    targetPosition: index > 0 && index % 4 === 0
      ? Position.Top
      : forwards ? Position.Left : Position.Right,
    sourcePosition: index < count - 1 && index % 4 === 3
      ? Position.Bottom
      : forwards ? Position.Right : Position.Left,
  }
}
