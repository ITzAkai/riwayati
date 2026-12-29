import {
  getPdfPageText,
  recognizePdfPageText,
  type RecognizedLine,
} from '../../../modules/native-pdf';

/** Letter shapes (initial, medial, ligature...) that PDF fonts store in place of letters. */
const ARABIC_SHAPES = /[\uFB50-\uFDFF\uFE70-\uFEFC]/g;
const ARABIC_MARKS = /[\u064B-\u065F\u0670]/;
/** Direction marks, soft hyphens and control characters, which only disturb a voice. */
const INVISIBLE =
  // oxlint-disable-next-line no-control-regex
  /[\u0000-\u0008\u000E-\u001F\u00AD\u200B\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;
/** Latin words and numbers, which run left to right inside an Arabic line. */
const LEFT_TO_RIGHT =
  /[A-Za-z](?:[A-Za-z0-9 .,:'-]*[A-Za-z0-9])?|[0-9\u0660-\u0669\u06F0-\u06F9](?:[0-9\u0660-\u0669\u06F0-\u06F9.,:/]*[0-9\u0660-\u0669\u06F0-\u06F9])?/g;
const BRACKETS = '()[]{}«»<>';

const SENTENCE_END = /[.!?؟…:؛][»"”')\]]*$/;
/** A dialogue dash, a bullet, or a line that is only a page number. */
const STARTS_PARAGRAPH = /^(?:[-–—•*]|[\d\u0660-\u0669\u06F0-\u06F9]+$)/;

const reverse = (text: string) => [...text].reverse().join('');

const shapesToLetters = (text: string) =>
  text.replace(ARABIC_SHAPES, shape => {
    const letters = shape.normalize('NFKC');
    // A vowel mark's shape decomposes to the mark on a space or a stretch line.
    return ARABIC_MARKS.test(letters)
      ? letters.replace(/[ \u0640]/g, '')
      : letters;
  });

/**
 * Whether the letters are stored as drawn, from left to right. No Arabic word
 * starts with ة or ى and many end with one, so reversed text shows the opposite.
 */
const isReversed = (text: string) => {
  const words =
    shapesToLetters(text)
      .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
      .match(/[\u0621-\u064A]{2,}/g) ?? [];
  const starting = words.filter(word => /^[ةى]/.test(word)).length;
  const ending = words.filter(word => /[ةى]$/.test(word)).length;
  return starting > ending;
};

const toReadingOrder = (line: string) =>
  reverse(line)
    .replace(LEFT_TO_RIGHT, reverse)
    .replace(/[()[\]{}«»<>]/g, bracket => {
      // The neighbour in the pair: even indexes open, odd ones close.
      return BRACKETS[BRACKETS.indexOf(bracket) ^ 1];
    });

/**
 * Turns the raw text of a PDF page into paragraphs to show and to speak. A PDF
 * stores drawn lines and not text, so Arabic can come as letter shapes, back to
 * front, and cut at the end of every line.
 *
 * ponytail: the order is judged for the page as a whole, and a swapped لا is
 * only repaired after ال, where no real word matches; telling السالم from
 * السلام needs a dictionary.
 */
export const pdfTextToParagraphs = (raw: string): string[] => {
  const visible = raw.replace(INVISIBLE, '');
  const reversed = isReversed(visible);
  const lines = visible.split(/\r\n|[\r\n\u2028\u2029]/).map(line =>
    // Reversed first: one لا shape is two letters once it is taken apart.
    shapesToLetters(reversed ? toReadingOrder(line) : line)
      .replace(/([\u0621-\u064A])\u0640+(?=[\u0621-\u064A])/g, '$1')
      .replace(/(^|[^\u0621-\u065F])([وفبك]{0,2})ا([اأإآ])ل/g, '$1$2ال$3')
      .replace(/\s+/g, ' ')
      .trim(),
  );

  const fullWidth = Math.max(...lines.map(line => line.length));
  const paragraphs: string[] = [];
  let previous = '';
  for (const line of lines) {
    const continues =
      previous.length >= fullWidth * 0.6 &&
      !SENTENCE_END.test(previous) &&
      !STARTS_PARAGRAPH.test(line);
    if (line && continues) {
      paragraphs[paragraphs.length - 1] += ` ${line}`;
    } else if (line) {
      paragraphs.push(line);
    }
    previous = line;
  }
  return paragraphs;
};

const ARABIC_LETTER = /[\u0620-\u064A\u066E-\u06D3]/;
const MIXED_SCRIPTS =
  /[\u0620-\u064A\u066E-\u06D3][A-Za-z\u00C0-\u024F]|[A-Za-z\u00C0-\u024F][\u0620-\u064A\u066E-\u06D3]/;
/** Characters without a meaning, and the accented letters that old Arabic fonts turn into. */
const JUNK = /[\uFFFD\uE000-\uF8FF\u00C0-\u00FF]/g;

/**
 * Whether a page's own text is missing or useless: no text at all (a scan),
 * loose letters instead of words, or letters replaced by those of another
 * script. A few characters are most likely the page number on a scan.
 */
export const isPdfTextBroken = (raw: string): boolean => {
  const words = shapesToLetters(raw.replace(INVISIBLE, ''))
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .split(/\s+/)
    .map(word => word.replace(/[^\p{L}\p{N}\uFFFD\uE000-\uF8FF]/gu, ''))
    .filter(word => word.length > 0);
  const share = (test: (word: string) => boolean) =>
    words.filter(test).length / words.length;
  const letters = words.join('');

  return (
    letters.length < 5 ||
    share(word => word.length === 1) > 0.4 ||
    share(word => MIXED_SCRIPTS.test(word)) > 0.1 ||
    (letters.match(JUNK)?.length ?? 0) / letters.length > 0.3
  );
};

/**
 * Puts recognized lines in reading order. One printed line can come in several
 * pieces, which an Arabic page reads from the right.
 *
 * ponytail: takes the page as one column; columns need their gaps found first.
 */
export const recognizedLinesToText = (lines: RecognizedLine[]): string => {
  const isArabic =
    lines.filter(({ text }) => ARABIC_LETTER.test(text)).length * 2 >=
    lines.length;
  const middle = ({ y, height }: RecognizedLine) => y + height / 2;
  const rows: RecognizedLine[][] = [];
  for (const line of [...lines].sort((a, b) => middle(b) - middle(a))) {
    const row = rows.at(-1);
    if (row && middle(row[0]) - middle(line) < row[0].height / 2) {
      row.push(line);
    } else {
      rows.push([line]);
    }
  }
  return rows
    .map(row =>
      row
        .sort((a, b) => (isArabic ? b.x - a.x : a.x - b.x))
        .map(({ text }) => text)
        .join(' '),
    )
    .join('\n');
};

/** The paragraphs of a page, read from its picture when its own text is broken. */
export const loadPdfParagraphs = async (
  uri: string,
  page: number,
): Promise<string[]> => {
  const text = await getPdfPageText(uri, page);
  return pdfTextToParagraphs(
    isPdfTextBroken(text)
      ? recognizedLinesToText(await recognizePdfPageText(uri, page))
      : text,
  );
};
