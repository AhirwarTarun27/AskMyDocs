/** A page of text lines, or a scanned page: an image with no text layer. */
export type FixturePage = string[] | 'scanned';

/** Builds a minimal valid PDF, so tests need no binary fixture files. */
export function makePdf(pages: FixturePage[]): Buffer {
  const objects: string[] = ['', '']; // 1: catalog, 2: page tree; filled in last
  const add = (body: string) => objects.push(body);
  const font = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');

  const pageIds = pages.map((page) => {
    let content: string;
    let resources: string;
    if (page === 'scanned') {
      const image = add(
        '<< /Type /XObject /Subtype /Image /Width 2 /Height 2 /ColorSpace /DeviceGray ' +
          '/BitsPerComponent 8 /Length 4 >>\nstream\n\x80\x80\x80\x80\nendstream',
      );
      content = 'q 500 0 0 700 50 50 cm /Im1 Do Q';
      resources = `<< /XObject << /Im1 ${image} 0 R >> >>`;
    } else {
      const lines = page.map((line) => `(${escapeText(line)}) Tj 0 -14 Td`).join(' ');
      content = `BT /F1 11 Tf 50 750 Td ${lines} ET`;
      resources = `<< /Font << /F1 ${font} 0 R >> >>`;
    }
    const stream = add(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
    return add(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] ` +
        `/Contents ${stream} 0 R /Resources ${resources} >>`,
    );
  });

  objects[0] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

  let out = '%PDF-1.4\n';
  const offsets = objects.map((body, i) => {
    const offset = out.length;
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
    return offset;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  out += offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('');
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, 'latin1');
}

function escapeText(line: string) {
  return line.replace(/[\\()]/g, (c) => `\\${c}`);
}
