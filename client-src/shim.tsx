export function SafeAreaTopScrim(_props: any) { return null; }
export async function fileToBase64(file: File): Promise<{ dataBase64: string; mimeType: string }> {
  const buf = await file.arrayBuffer();
  let bin = ""; const bytes = new Uint8Array(buf);
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return { dataBase64: btoa(bin), mimeType: file.type || "application/octet-stream" };
}
