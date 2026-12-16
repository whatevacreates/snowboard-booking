/*
  The words that appear along the scroll, after the first screen.
  Each title line and each text line is one entry: the line breaks are part
  of the design (see sketch-wojtek_2.psd), so edit them here.
  On a phone the text lines reflow on their own.
*/
export type Beat = {
  /** where it shows: on the face of the W, in the whiteout, or in the valley */
  where: 'w' | 'mist' | 'valley';
  title: string[];
  /** the W fills the screen behind this block: the title gets a glow of snow and stays above the clouds */
  onRock?: boolean;
  /** set the title parts side by side on one line (wide screens) */
  oneLine?: boolean;
  /** Wojtek slides along the first line of this title (App.tsx, TAP_*) */
  tap?: boolean;
  /** paragraphs, each a list of lines */
  text: string[][];
  cta?: string;
};

export const BEATS: Beat[] = [
  {
    where: 'w',
    title: ['Profesjonalny', 'progres'],
    oneLine: true,
    text: [[
      'Skoki, boxy, rury, spiny – od pierwszego ollie',
      'aż po łączenie tricków w całość',
      'Uczę tego samego, czego sam się uczyłem',
    ]],
  },
  {
    where: 'w',
    onRock: true,
    title: ['25 lat doświadczenia', 'Do Twojej dyspozycji'],
    text: [[
      '15 lat w Burton, 11 lat w Red Bull, cała kariera na snowparkach',
      'Strach przed skokiem to normalna część progresu, nie powód do wstydu',
      'Pomogę Ci przez to przejść – sam przechodziłem przez to setki razy',
    ]],
  },
  {
    where: 'valley',
    title: ['Dla kogo?'],
    text: [
      [
        'Dla tych, którzy pierwszy raz stają na desce,',
        'dla tych, którzy utknęli na jednym poziomie,',
        'i dla tych, którzy chcą skakać w snowparku',
      ],
      [
        'Postawa, krawędzie, czytanie terenu –',
        'fundament, na którym stoi wszystko inne',
      ],
    ],
  },
  {
    where: 'valley',
    tap: true,
    title: ['Każdy stok może być', 'Twoim snowparkiem'],
    text: [[
      'Każdy jeździ inaczej i inaczej się boi',
      'Zajęcia dopasowuję do tego, gdzie akurat jesteś,',
      'nie do sztywnego programu',
    ]],
  },
];

// where the booking calendar lives for now (the original booking page, published next to the hero)
export const BOOKING_URL = './rezerwacja/';
