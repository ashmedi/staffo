/** "Not now" is remembered per user in the same local storage the session uses. */
const key = (userId: string) => `push.prompt.answered.${userId}`;

export function hasAnsweredPrompt(userId: string): boolean {
  try {
    return localStorage.getItem(key(userId)) !== null;
  } catch {
    return false;
  }
}

export function markPromptAnswered(userId: string): void {
  try {
    localStorage.setItem(key(userId), '1');
  } catch {
    // Not remembering is harmless: the prompt may show once more.
  }
}
