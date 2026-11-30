/**
 * Test-only module loader: maps the harness-only peers to local stubs so the
 * plugin modules and the Cordis glue can be imported by plain Node.
 */
export async function resolve(specifier, context, nextResolve) {
  if (specifier === '@deepseek-ai/schemastery') {
    return { url: new URL('./schemastery.mjs', import.meta.url).href, shortCircuit: true }
  }
  if (specifier === '@deepseek-ai/dsh-llm') {
    return { url: new URL('./dsh-llm.mjs', import.meta.url).href, shortCircuit: true }
  }
  return nextResolve(specifier, context)
}
