import {
  getPdfPageText,
  recognizePdfPageText,
} from '../../../../modules/native-pdf';
import {
  isPdfTextBroken,
  loadPdfParagraphs,
  pdfTextToParagraphs,
  recognizedLinesToText,
} from '../pdfText';

jest.mock('../../../../modules/native-pdf', () => ({
  getPdfPageText: jest.fn(),
  recognizePdfPageText: jest.fn(),
}));

const drawn = (line: string) => [...line].reverse().join('');

// "السلام عليكم في مدرسة" as letter shapes, with لا as the single shape FEFC
const SHAPES =
  '\uFE8D\uFEDF\uFEB4\uFEFC\uFEE1 \uFECB\uFEE0\uFEF4\uFEDC\uFEE2 \uFED3\uFEF2 \uFEE3\uFEAA\uFEAD\uFEB3\uFE94';
const LETTERS = 'السلام عليكم في مدرسة';

describe('pdfTextToParagraphs', () => {
  it('turns letter shapes into letters', () => {
    expect(pdfTextToParagraphs(SHAPES)).toEqual([LETTERS]);
  });

  it('puts reversed lines back in reading order', () => {
    expect(pdfTextToParagraphs(drawn(SHAPES))).toEqual([LETTERS]);
    expect(
      pdfTextToParagraphs('2024 ةنس يف (Harry Potter) ةياور ىلع لصح'),
    ).toEqual(['حصل على رواية (Harry Potter) في سنة 2024']);
  });

  it('joins the lines of a paragraph and keeps separate ones apart', () => {
    expect(
      pdfTextToParagraphs(
        [
          'الفصل الأول',
          'كان الرجل يمشي في الطريق الطويل المؤدي إلى المدينة',
          'القديمة وهو يفكر في كل ما قالته له أخته قبل السفر.',
          '- إلى أين تذهب في هذا الوقت المتأخر من الليل يا أخي',
          'العزيز؟',
          'لم يجب عن السؤال بل تابع السير نحو الجبل في الظلام',
          '12',
        ].join('\r\n'),
      ),
    ).toEqual([
      'الفصل الأول',
      'كان الرجل يمشي في الطريق الطويل المؤدي إلى المدينة القديمة وهو يفكر في كل ما قالته له أخته قبل السفر.',
      '- إلى أين تذهب في هذا الوقت المتأخر من الليل يا أخي العزيز؟',
      'لم يجب عن السؤال بل تابع السير نحو الجبل في الظلام',
      '12',
    ]);
  });

  it('repairs a swapped lam-alef after the article', () => {
    expect(pdfTextToParagraphs('اإلنسان واألرض في االجتماع اآلن')).toEqual([
      'الإنسان والأرض في الاجتماع الآن',
    ]);
  });

  it('drops stretch lines, direction marks and detached vowel marks', () => {
    expect(
      pdfTextToParagraphs('\u202Bمـــرحـبا\u200F ب\uFE77ك سنة 1445 هـ\u202C'),
    ).toEqual(['مرحبا بَك سنة 1445 هـ']);
  });

  it('leaves sound text as it is', () => {
    const arabic = 'قالت الفتاة: لا أحد يعرف (حتى الآن) إلا أبي، أولاً وأخيرًا.';
    const english = 'He left at 10:30, and nobody (not even she) knew why.';
    expect(pdfTextToParagraphs(arabic)).toEqual([arabic]);
    expect(pdfTextToParagraphs(english)).toEqual([english]);
    expect(pdfTextToParagraphs(' \n\n ')).toEqual([]);
  });
});

// The start of a real page: loose letter shapes with stray Latin letters
const LOOSE_LETTERS = [
  '\uFE9EG',
  '\uFEA7',
  '\uFE83',
  '\u060C\uFEA9',
  '\uFE8E',
  '\uFECC',
  '\u00D6\uFEF7',
  '\uFE8D',
  '\uFED6',
  '\uFEB3',
  '\uFE8E',
  '\uFEE8',
  '\uFE98',
  '\uFEE3',
  '\uFEDE',
  'H\u00EF',
  '\uFEC4',
].join('\n');

const line = (text: string, x: number, y: number) => ({
  text,
  x,
  y,
  width: 0.3,
  height: 0.02,
});

describe('isPdfTextBroken', () => {
  it.each([
    ['loose letters', LOOSE_LETTERS],
    ['loose letters on one line', LOOSE_LETTERS.replace(/\n/g, ' ')],
    ['a scan', ' \n'],
    ['a scan with a page number', '12'],
    ['Latin letters inside Arabic words', 'الرجGل يمشي في الطرHيق الطويل'],
    ['an old Arabic font', 'ÇáÓáÇã Úáíßã æÑÍãÉ Çááå'],
    ['characters without a meaning', '\uE012\uE013\uE044 \uE051\uE012\uE020'],
  ])('finds %s', (_, text) => {
    expect(isPdfTextBroken(text)).toBe(true);
  });

  it.each([
    ['Arabic', 'قال لي: لا بد من أن أعود إلى البيت، فما في يدي من حيلة.'],
    ['letter shapes in words', SHAPES],
    ['reversed letter shapes in words', drawn(SHAPES)],
    ['Arabic with a Latin name', 'قرأت رواية Harry Potter في سنة 2024 مع أخي'],
    ['English', 'He said it is up to me, so I went on to the old house.'],
    ['French', 'Les élèves étaient fatigués après la fête de l’école.'],
  ])('accepts %s', (_, text) => {
    expect(isPdfTextBroken(text)).toBe(false);
  });
});

it('puts the pieces of recognized lines in reading order', () => {
  expect(
    recognizedLinesToText([
      line('السطر الثاني', 0.6, 0.7),
      line('نهاية الأول', 0.1, 0.801),
      line('بداية', 0.6, 0.8),
    ]),
  ).toBe('بداية نهاية الأول\nالسطر الثاني');
  expect(
    recognizedLinesToText([line('end', 0.6, 0.8), line('start', 0.1, 0.799)]),
  ).toBe('start end');
});

it('reads the picture of a page only when its text is broken', async () => {
  jest
    .mocked(recognizePdfPageText)
    .mockResolvedValue([line('كان الرجل يمشي', 0.1, 0.8)]);

  jest.mocked(getPdfPageText).mockResolvedValue(LETTERS);
  await expect(loadPdfParagraphs('a.pdf', 1)).resolves.toEqual([LETTERS]);
  expect(recognizePdfPageText).not.toHaveBeenCalled();

  jest.mocked(getPdfPageText).mockResolvedValue(LOOSE_LETTERS);
  await expect(loadPdfParagraphs('a.pdf', 2)).resolves.toEqual([
    'كان الرجل يمشي',
  ]);
  expect(recognizePdfPageText).toHaveBeenCalledWith('a.pdf', 2);
});
