/**
 * Generates a unique, stable-ish key by combining a prefix with a random string.
 * While UUIDs are better, this is a lightweight alternative for React keys 
 * where server IDs might be duplicated or missing.
 */
export const generateRandomKey = (prefix: string = 'key'): string => {
  const randomPart = Math.random().toString(36).substring(2, 11);
  const timePart = Date.now().toString(36);
  return `${prefix}-${timePart}-${randomPart}`;
};

/**
 * Ensures a list of items have unique keys even if their IDs are duplicated.
 * Useful for FlatList keyExtractor.
 */
export const getSafeKey = (id: string | number | undefined | null, index: number): string => {
  if (id == null) return `fallback-${index}`;
  return `${id}-${index}`;
};
