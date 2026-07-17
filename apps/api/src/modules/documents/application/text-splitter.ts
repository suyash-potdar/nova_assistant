export class TextSplitter {
  static split(text: string, chunkSize = 800, overlap = 150): string[] {
    if (!text) {
      return [];
    }
    const chunks: string[] = [];
    let start = 0;

    while (start < text.length) {
      let end = start + chunkSize;
      if (end > text.length) {
        end = text.length;
      }

      if (end < text.length) {
        const nextSpace = text.lastIndexOf(" ", end);
        // Align to space boundaries near threshold to keep words whole
        if (nextSpace > start + chunkSize - overlap) {
          end = nextSpace;
        }
      }

      chunks.push(text.substring(start, end).trim());
      start = end - overlap;

      if (start < 0) {
        start = 0;
      }
      if (end === text.length) {
        break;
      }
    }

    return chunks.filter((c) => c.length > 0);
  }
}
