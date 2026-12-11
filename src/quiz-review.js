export const MAX_REVIEWS = 3
export function nextReviewCount(value = 0) {
  if (!Number.isInteger(value) || value < 0) throw new Error('복습 횟수를 확인해 주세요.')
  if (value >= MAX_REVIEWS) throw new Error('복습은 최대 3회까지 가능합니다.')
  return value + 1
}
export function choiceOrder(questionIndex, reviewCount = 0) {
  const permutations = [[2, 0, 3, 1], [1, 3, 0, 2], [3, 2, 1, 0], [0, 1, 2, 3]]
  return [...permutations[(questionIndex + reviewCount) % permutations.length]]
}
