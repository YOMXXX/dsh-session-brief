/** Minimal stand-in for the harness `createUserMessage` helper. */

let counter = 0

export function createUserMessage(input) {
  counter += 1
  return {
    id: `test-message-${counter}`,
    role: 'user',
    content: input.content,
    source: input.source,
  }
}
