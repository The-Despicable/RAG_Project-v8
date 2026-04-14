export function buildContext(docs) {
  const topK = 3;
  return docs
    .slice(0, topK)
    .map(doc => `[Doc ${docs.indexOf(doc) + 1}]: ${doc.text.slice(0, 500)}`)
    .join("\n\n");
}