import { loadCatalog, searchCatalog } from '../pdfCatalog';

const respondWith = (json: unknown) => {
  globalThis.fetch = jest
    .fn()
    .mockResolvedValue({ ok: true, json: async () => json });
};

it('reads catalog genres of any shape', async () => {
  respondWith([
    { id: 'a', title: 'A', genres: ['رواية', ' رواية', 3, null, 'خيال'] },
    { id: 'b', title: 'B', genres: 'شعر, أدب' },
    { id: 'c', title: 'C', genres: { name: 'x' } },
    { id: 'd', title: 'D' },
  ]);
  expect((await loadCatalog([])).map(book => book.genres)).toEqual([
    ['رواية', 'خيال'],
    ['شعر', 'أدب'],
    undefined,
    undefined,
  ]);
});

it('keeps only real genres of archive.org subjects', async () => {
  const subjects = [
    ['كتاب', 'المعري', 'أبو العلاء المعري', 'اللغة العربية', 'الشعر', 'التراجم'],
    'طبقات، فحول، الشعراء، شعر، أدب، سلام',
    '#أدب #شعر #معلقات #امرؤ_القيس',
    'القرآن الكريم (رواية ورش) النسخة الرقمية',
    'D217.2',
    'نجيب محفوظ',
    undefined,
  ];
  respondWith({
    response: {
      docs: subjects.map((subject, index) => ({
        identifier: `i${index}`,
        subject,
      })),
    },
  });
  expect((await searchCatalog([], 'x')).map(book => book.genres)).toEqual([
    ['شعر', 'سيرة'],
    ['شعر', 'أدب'],
    ['أدب', 'شعر'],
    undefined,
    undefined,
    undefined,
    undefined,
  ]);
});
