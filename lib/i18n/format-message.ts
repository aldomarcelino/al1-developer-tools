export function formatMessage(
  message: string,
  values: Record<string, number | string>
): string {
  return message.replace(/\{(\w+)\}/g, (placeholder, key: string) =>
    Object.hasOwn(values, key) ? String(values[key]) : placeholder
  );
}
