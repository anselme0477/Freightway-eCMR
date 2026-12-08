import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';

GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();

export async function extractTextFromPdfFile(file: File): Promise<string> {
  const bytes = await file.arrayBuffer();
  const pdf = await getDocument({ data: bytes }).promise;
  const parts: string[] = [];
  for (let page = 1; page <= pdf.numPages; page += 1) {
    const pageDoc = await pdf.getPage(page);
    const content = await pageDoc.getTextContent();
    const line = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ');
    parts.push(line);
  }
  return parts.join('\n');
}