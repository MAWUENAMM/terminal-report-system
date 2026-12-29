// Both storage lookup and image conversion can fail for old or removed assets.
export async function printableLogo(
  path: string | null | undefined,
  resolve: (path: string) => Promise<string | null>,
  convert: (url: string) => Promise<string>,
) {
  if (!path) return undefined;
  try {
    const url = await resolve(path);
    return url ? await convert(url) : undefined;
  } catch {
    return undefined;
  }
}
