import { call } from './api';
import { saveBlob } from './files';
import { partyLabel, regLabel, thaiDate, typeLabel } from './format';
import type { Doc } from './types';

// อักขระควบคุมทำให้ไฟล์ Word เสีย
const clean = (text: string): string => text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '');

export async function exportWord(id: string): Promise<void> {
  const [{ doc, content }, docx] = await Promise.all([
    call<{ doc: Doc; content: string }>('documents.get', { id }),
    import('docx'),
  ]);
  const { Document, HeadingLevel, Packer, Paragraph, TextRun } = docx;
  const line = (label: string, value: string) =>
    new Paragraph({
      children: [new TextRun({ text: `${label}: `, bold: true }), new TextRun(clean(value || '-'))],
    });
  const heading = (text: string) => new Paragraph({ text, heading: HeadingLevel.HEADING_2 });
  const lines = (text: string) => clean(text).split('\n').map((t) => new Paragraph(t));

  const file = new Document({
    styles: { default: { document: { run: { font: 'TH Sarabun New', size: 32 } } } },
    sections: [
      {
        children: [
          new Paragraph({ text: clean(doc.subject), heading: HeadingLevel.HEADING_1 }),
          line('ทะเบียน', `${typeLabel(doc.type)} ${regLabel(doc)}`),
          line('วันลงทะเบียน', thaiDate(doc.regDate)),
          line('เลขหนังสือ', doc.docNo),
          line('ลงวันที่', thaiDate(doc.docDate)),
          line('หน่วยงานเจ้าของเรื่อง', doc.ownerAgency),
          line(partyLabel(doc.type), doc.fromTo),
          line('ชั้นความเร็ว', doc.urgency),
          heading('สรุปย่อ'),
          ...lines(doc.summary || '-'),
          ...(content ? [heading('เนื้อหา'), ...lines(content)] : []),
        ],
      },
    ],
  });
  saveBlob(await Packer.toBlob(file), `${doc.type === 'IN' ? 'รับ' : 'ส่ง'}-${doc.regNo}-${doc.year + 543}.docx`);
}
