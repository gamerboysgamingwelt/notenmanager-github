export type RealschulBranch = 'I' | 'II' | 'IIIa' | 'IIIb';
export type ReligionChoice = 'K' | 'Ev' | 'Eth';
export type SportChoice = 'Sm' | 'Sw';
export type Branch3bChoice = 'We' | 'EG' | 'Ku' | 'Soz';

export interface DefaultSubjectSpec {
  short_name: string;
  full_name: string;
  is_promotion_subject: number;
  weighting_mode?: '2:1' | '1:1';
}

export function buildBavarianDefaultSubjects(opts: {
  school_type?: string;
  branch?: string;
  branch3b?: Branch3bChoice;
  religion?: ReligionChoice;
  sport?: SportChoice;
}): DefaultSubjectSpec[] {
  const schoolType = opts.school_type || 'realschule';
  const branch = opts.branch || 'I';
  const religion = opts.religion || 'K';
  const sport = opts.sport || 'Sm';
  const branch3b = opts.branch3b || 'We';

  const religionMap: Record<ReligionChoice, DefaultSubjectSpec> = {
    K: { short_name: 'K', full_name: 'Katholische Religionslehre', is_promotion_subject: 1, weighting_mode: '1:1' },
    Ev: { short_name: 'Ev', full_name: 'Evangelische Religionslehre', is_promotion_subject: 1, weighting_mode: '1:1' },
    Eth: { short_name: 'Eth', full_name: 'Ethik', is_promotion_subject: 1, weighting_mode: '1:1' },
  };

  if (schoolType === 'grundschule') {
    return [
      { short_name: 'D', full_name: 'Deutsch', is_promotion_subject: 1, weighting_mode: '2:1' },
      { short_name: 'M', full_name: 'Mathematik', is_promotion_subject: 1, weighting_mode: '2:1' },
      { short_name: 'HSU', full_name: 'Heimat- und Sachunterricht', is_promotion_subject: 1, weighting_mode: '2:1' },
      religionMap[religion],
      { short_name: 'Ku', full_name: 'Kunst', is_promotion_subject: 0, weighting_mode: '1:1' },
      { short_name: 'Mu', full_name: 'Musik', is_promotion_subject: 0, weighting_mode: '1:1' },
      { short_name: 'WG', full_name: 'Werken und Gestalten', is_promotion_subject: 0, weighting_mode: '1:1' },
      { short_name: 'Sp', full_name: 'Sport', is_promotion_subject: 0, weighting_mode: '1:1' },
    ];
  }

  if (schoolType === 'mittelschule') {
    return [
      religionMap[religion],
      { short_name: 'D', full_name: 'Deutsch', is_promotion_subject: 1, weighting_mode: '2:1' },
      { short_name: 'M', full_name: 'Mathematik', is_promotion_subject: 1, weighting_mode: '2:1' },
      { short_name: 'E', full_name: 'Englisch', is_promotion_subject: 1, weighting_mode: '2:1' },
      { short_name: 'NT', full_name: 'Natur und Technik', is_promotion_subject: 1, weighting_mode: '1:1' },
      { short_name: 'GPG', full_name: 'Geschichte / Politik / Geographie', is_promotion_subject: 1, weighting_mode: '1:1' },
      { short_name: 'WiB', full_name: 'Wirtschaft und Beruf', is_promotion_subject: 1, weighting_mode: '1:1' },
      { short_name: 'Inf', full_name: 'Informatik', is_promotion_subject: 1, weighting_mode: '1:1' },
      { short_name: sport, full_name: 'Sport', is_promotion_subject: 0, weighting_mode: '1:1' },
    ];
  }

  if (schoolType === 'fos_bos') {
    const base: DefaultSubjectSpec[] = [
      { short_name: 'D', full_name: 'Deutsch', is_promotion_subject: 1, weighting_mode: '2:1' },
      { short_name: 'E', full_name: 'Englisch', is_promotion_subject: 1, weighting_mode: '2:1' },
      { short_name: 'M', full_name: 'Mathematik', is_promotion_subject: 1, weighting_mode: '2:1' },
      { short_name: 'G', full_name: 'Geschichte', is_promotion_subject: 1, weighting_mode: '1:1' },
      { short_name: 'PuG', full_name: 'Politik und Gesellschaft', is_promotion_subject: 1, weighting_mode: '1:1' },
      religionMap[religion],
    ];
    if (branch.includes('Wirtschaft')) {
      base.push(
        { short_name: 'BWR', full_name: 'Betriebswirtschaftslehre mit Rechnungswesen', is_promotion_subject: 1, weighting_mode: '2:1' },
        { short_name: 'VWL', full_name: 'Volkswirtschaftslehre', is_promotion_subject: 1, weighting_mode: '1:1' },
        { short_name: 'Recht', full_name: 'Rechtslehre', is_promotion_subject: 1, weighting_mode: '1:1' }
      );
    } else if (branch.includes('Sozial')) {
      base.push(
        { short_name: 'Päd', full_name: 'Pädagogik / Psychologie', is_promotion_subject: 1, weighting_mode: '2:1' },
        { short_name: 'Soz', full_name: 'Soziologie', is_promotion_subject: 1, weighting_mode: '1:1' },
        { short_name: 'B', full_name: 'Biologie', is_promotion_subject: 1, weighting_mode: '1:1' }
      );
    } else {
      base.push(
        { short_name: 'Ph', full_name: 'Physik', is_promotion_subject: 1, weighting_mode: '2:1' },
        { short_name: 'Tech', full_name: 'Technologie', is_promotion_subject: 1, weighting_mode: '1:1' },
        { short_name: 'C', full_name: 'Chemie', is_promotion_subject: 1, weighting_mode: '1:1' }
      );
    }
    return base;
  }

  if (schoolType === 'berufsschule') {
    return [
      { short_name: 'LF1', full_name: 'Lernfeld 1', is_promotion_subject: 1, weighting_mode: '2:1' },
      { short_name: 'LF2', full_name: 'Lernfeld 2', is_promotion_subject: 1, weighting_mode: '2:1' },
      { short_name: 'LF3', full_name: 'Lernfeld 3', is_promotion_subject: 1, weighting_mode: '2:1' },
      { short_name: 'LF4', full_name: 'Lernfeld 4', is_promotion_subject: 1, weighting_mode: '2:1' },
      { short_name: 'D', full_name: 'Deutsch', is_promotion_subject: 1, weighting_mode: '1:1' },
      { short_name: 'PuG', full_name: 'Politik und Gesellschaft', is_promotion_subject: 1, weighting_mode: '1:1' },
      { short_name: 'E', full_name: 'Englisch', is_promotion_subject: 1, weighting_mode: '1:1' },
      religionMap[religion],
    ];
  }

  if (schoolType === 'gymnasium_mittel' || schoolType === 'gymnasium_ober') {
    return [
      religionMap[religion],
      { short_name: 'D', full_name: 'Deutsch', is_promotion_subject: 1, weighting_mode: '2:1' },
      { short_name: 'E', full_name: 'Englisch', is_promotion_subject: 1, weighting_mode: '2:1' },
      { short_name: 'M', full_name: 'Mathematik', is_promotion_subject: 1, weighting_mode: '2:1' },
      { short_name: 'L/F', full_name: '2. Fremdsprache (Latein / Französisch)', is_promotion_subject: 1, weighting_mode: '2:1' },
      { short_name: 'Ph', full_name: 'Physik', is_promotion_subject: 1, weighting_mode: '2:1' },
      { short_name: 'C', full_name: 'Chemie', is_promotion_subject: 1, weighting_mode: '1:1' },
      { short_name: 'B', full_name: 'Biologie', is_promotion_subject: 1, weighting_mode: '1:1' },
      { short_name: 'G', full_name: 'Geschichte', is_promotion_subject: 1, weighting_mode: '1:1' },
      { short_name: 'Geo', full_name: 'Geographie', is_promotion_subject: 1, weighting_mode: '1:1' },
      { short_name: 'PuG', full_name: 'Politik und Gesellschaft', is_promotion_subject: 1, weighting_mode: '1:1' },
      { short_name: 'WR', full_name: 'Wirtschaft und Recht', is_promotion_subject: 1, weighting_mode: '1:1' },
      { short_name: 'Inf', full_name: 'Informatik', is_promotion_subject: 1, weighting_mode: '1:1' },
      { short_name: 'Ku', full_name: 'Kunst', is_promotion_subject: 1, weighting_mode: '1:1' },
      { short_name: 'Mu', full_name: 'Musik', is_promotion_subject: 1, weighting_mode: '1:1' },
      { short_name: sport, full_name: 'Sport', is_promotion_subject: 0, weighting_mode: '1:1' },
    ];
  }

  // Default: Bayerische Realschule (offizielle RSO Wahlpflichtfächergruppen I, II, IIIa, IIIb)
  const isZweig1 = branch === 'I' || branch.startsWith('Zweig I ');
  const isZweig2 = branch === 'II' || branch.startsWith('Zweig II');
  const isZweig3a = branch === 'IIIa' || branch.startsWith('Zweig IIIa');
  const isZweig3b = branch === 'IIIb' || branch.startsWith('Zweig IIIb');

  const list: DefaultSubjectSpec[] = [
    religionMap[religion],
    { short_name: 'D', full_name: 'Deutsch', is_promotion_subject: 1, weighting_mode: '2:1' },
    { short_name: 'E', full_name: 'Englisch', is_promotion_subject: 1, weighting_mode: '2:1' },
    { short_name: 'M', full_name: 'Mathematik', is_promotion_subject: 1, weighting_mode: '2:1' },
    { short_name: 'Ph', full_name: 'Physik', is_promotion_subject: 1, weighting_mode: isZweig1 ? '2:1' : '1:1' },
    { short_name: 'C', full_name: 'Chemie', is_promotion_subject: 1, weighting_mode: '1:1' },
    { short_name: 'B', full_name: 'Biologie', is_promotion_subject: 1, weighting_mode: '1:1' },
    { short_name: 'G', full_name: 'Geschichte', is_promotion_subject: 1, weighting_mode: '1:1' },
    { short_name: 'Ek', full_name: 'Geographie (Erdkunde)', is_promotion_subject: 1, weighting_mode: '1:1' },
    { short_name: 'PuG', full_name: 'Politik und Gesellschaft', is_promotion_subject: 1, weighting_mode: '1:1' },
    { short_name: 'WR', full_name: 'Wirtschaft und Recht', is_promotion_subject: 1, weighting_mode: '1:1' },
    { short_name: 'IT', full_name: 'Informationstechnologie', is_promotion_subject: 1, weighting_mode: '1:1' },
    { short_name: 'Mu', full_name: 'Musik', is_promotion_subject: 1, weighting_mode: '1:1' },
    { short_name: 'Ku', full_name: 'Kunst', is_promotion_subject: 1, weighting_mode: isZweig3b && branch3b === 'Ku' ? '2:1' : '1:1' },
    {
      short_name: sport,
      full_name: sport === 'Sw' ? 'Sport (weiblich)' : 'Sport (männlich)',
      is_promotion_subject: 0,
      weighting_mode: '1:1',
    },
  ];

  // Zweig I hat Ph (2:1) + verstärkt M/C/IT (kein Werken!)
  if (isZweig2) {
    list.push({
      short_name: 'BwR',
      full_name: 'Betriebswirtschaftslehre / Rechnungswesen',
      is_promotion_subject: 1,
      weighting_mode: '2:1',
    });
  } else if (isZweig3a) {
    list.push(
      { short_name: 'F', full_name: 'Französisch', is_promotion_subject: 1, weighting_mode: '2:1' },
      { short_name: 'BwR', full_name: 'Betriebswirtschaftslehre / Rechnungswesen', is_promotion_subject: 1, weighting_mode: '1:1' }
    );
  } else if (isZweig3b) {
    if (branch3b === 'We') {
      list.push({ short_name: 'We', full_name: 'Werken', is_promotion_subject: 1, weighting_mode: '2:1' });
    } else if (branch3b === 'EG') {
      list.push({ short_name: 'EG', full_name: 'Ernährung und Gesundheit', is_promotion_subject: 1, weighting_mode: '2:1' });
    } else if (branch3b === 'Soz') {
      list.push({ short_name: 'Soz', full_name: 'Sozialwesen', is_promotion_subject: 1, weighting_mode: '2:1' });
    }
  }

  return list;
}
