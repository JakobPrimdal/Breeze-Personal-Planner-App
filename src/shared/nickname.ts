export const DEFAULT_NICKNAME = "friend";

const STORAGE_KEY = "planner-nickname";

export function getStoredNickname(): string {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved !== null) return saved;
  } catch {
    // localStorage unavailable: fall back to the default nickname
  }
  return DEFAULT_NICKNAME;
}

export function saveNickname(nickname: string) {
  try {
    localStorage.setItem(STORAGE_KEY, nickname);
  } catch {
    // Nickname still applies for this session even if it cannot be saved
  }
}

export function displayNickname(nickname: string): string {
  return nickname.trim() || DEFAULT_NICKNAME;
}
