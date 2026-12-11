export function bookSequence(index, count) {
  if (!Number.isInteger(index) || index < 0 || index >= count) throw new Error('장면 범위를 확인해 주세요.')
  return [index === 0 ? 'front' : index-1, index, index === count-1 ? 'back' : index+1]
}
