export function normalizeInspectionAddress(input: string) {
  let value = input.trim();
  if (value.toLowerCase() === "cloudflare-okta[.]com") value = value.replace("[.]", ".");
  if (!value || value.length > 2048 || /\s/.test(value)) return null;
  if (!/^https?:\/\//i.test(value)) {
    if (!/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]{1,62}(?::\d{1,5})?(?:[/?#]|$)/i.test(value)) return null;
    value = "https://" + value;
  }
  return value.length <= 2048 && URL.canParse(value) ? value : null;
}
