import Tesseract from 'tesseract.js';
import * as pdfjsLib from 'pdfjs-dist/build/pdf';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.entry';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

export async function parseFile(file, type) {
  try {
    let text = '';

    if (type === 'pdf') {
      text = await extractTextFromPDF(file);
    } else if (['jpg', 'jpeg', 'png'].includes(type)) {
      text = await extractTextFromImage(file);
    } else {
      text = await file.text();
    }

    return normalizeTextToSubjects(text, type);
  } catch (error) {
    console.error('File parsing failed:', error);
    return { subjects: [] };
  }
}

async function extractTextFromImage(file) {
  const image = URL.createObjectURL(file);
  const { data: { text } } = await Tesseract.recognize(image, 'eng');
  return text;
}

async function extractTextFromPDF(file) {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;

  let fullText = '';
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const strings = content.items.map(item => item.str);
    fullText += strings.join(' ') + '\n';
  }
  return fullText;
}

function normalizeTextToSubjects(text, type) {
  // Attempt JSON parse first
  try {
    const parsed = JSON.parse(text);
    if (Array.isArray(parsed.subjects)) return parsed;
    if (Array.isArray(parsed)) return { subjects: parsed };
  } catch {
    // Fallback to manual parsing
  }

  const rows = text
    .split('\n')
    .filter(line => line.trim().length > 0)
    .map(line => line.split(','));

  const subjects = rows.map(([code, name, faculty, subjectType]) => ({
    code: code?.trim() || '',
    name: name?.trim() || '',
    faculty: faculty ? faculty.split(';').map(f => f.trim()) : [],
    type: subjectType?.trim() || 'Theory',
  }));

  return { subjects };
}
