export function keywordScore(query, text) {
  const queryWords = query.toLowerCase().split(" ")
  const textWords = text.toLowerCase().split(" ")

  let score = 0

  for (const q of queryWords) {
    if (textWords.includes(q)) {
      score += 1
    }
  }

  return score / queryWords.length
}