export type RealschulBranch = 'I' | 'II' | 'IIIa' | 'IIIb';
export type ReligionChoice = 'K' | 'Ev' | 'Eth';
export type SportChoice = 'Sm' | 'Sw';
export type Branch3bChoice = 'We' | 'EG' | 'Ku' | 'Soz';

export interface DefaultSubjectSpec {
  short_name: string;
  full_name: string;
  is_promotion_subject: number;
}

export function buildBavarianDefaultSubjects(opts: {
  branch?: RealschulBranch;
  branch3b?: Branch3bChoice;
  religion?: ReligionChoice;
  sport?: SportChoice;
}): DefaultSubjectSpec[] {
  const branch = opts.branch || 'I';
  const religion = opts.religion || 'K';
  const sport = opts.sport || 'Sm';
  const branch3b = opts.branch3b || 'We';

  const religionMap: Record<ReligionChoice, DefaultSubjectSpec> = {
    K: { short_name: 'K', full_name: 'Katholische Religionslehre', is_promotion_subject: 1 },
    Ev: { short_name: 'Ev', full_name: 'Evangelische Religionslehre', is_promotion_subject: 1 },
    Eth: { short_name: 'Eth', full_name: 'Ethik', is_promotion_subject: 1 },
  };

  const list: DefaultSubjectSpec[] = [
    religionMap[religion],
    { short_name: 'D', full_name: 'Deutsch', is_promotion_subject: 1 },
    { short_name: 'E', full_name: 'Englisch', is_promotion_subject: 1 },
    { short_name: 'M', full_name: 'Mathematik', is_promotion_subject: 1 },
    { short_name: 'Ph', full_name: 'Physik', is_promotion_subject: 1 },
    { short_name: 'C', full_name: 'Chemie', is_promotion_subject: 1 },
    { short_name: 'B', full_name: 'Biologie', is_promotion_subject: 1 },
    { short_name: 'G', full_name: 'Geschichte', is_promotion_subject: 1 },
    { short_name: 'Ek', full_name: 'Geographie (Erdkunde)', is_promotion_subject: 1 },
    { short_name: 'PuG', full_name: 'Politik und Gesellschaft', is_promotion_subject: 1 },
    { short_name: 'WR', full_name: 'Wirtschaft und Recht', is_promotion_subject: 1 },
    { short_name: 'IT', full_name: 'Informationstechnologie', is_promotion_subject: 1 },
    { short_name: 'Mu', full_name: 'Musik', is_promotion_subject: 1 },
    { short_name: 'Ku', full_name: 'Kunst', is_promotion_subject: 1 },
    {
      short_name: sport,
      full_name: sport === 'Sw' ? 'Sport (weiblich)' : 'Sport (männlich)',
      is_promotion_subject: 0,
    },
  ];

  // Zweig-spezifische Fächer
  if (branch === 'I') {
    list.push({ short_name: 'We', full_name: 'Werken / Technisches Zeichnen', is_promotion_subject: 1 });
  } else if (branch === 'II') {
    list.push({
      short_name: 'BwR',
      full_name: 'Betriebswirtschaftslehre / Rechnungswesen',
      is_promotion_subject: 1,
    });
  } else if (branch === 'IIIa') {
    list.push({ short_name: 'F', full_name: 'Französisch', is_promotion_subject: 1 });
  } else if (branch === 'IIIb') {
    if (branch3b === 'We') {
      list.push({ short_name: 'We', full_name: 'Werken', is_promotion_subject: 1 });
    } else if (branch3b === 'EG') {
      list.push({ short_name: 'EG', full_name: 'Ernährung und Gesundheit', is_promotion_subject: 1 });
    } else if (branch3b === 'Soz') {
      list.push({ short_name: 'Soz', full_name: 'Sozialwesen', is_promotion_subject: 1 });
    }
    // Ku is already in base list
  }

  return list;
}
