import {
  NavSection,
  filterNavSections,
  isNavItemActive,
  normalizeNavPath,
} from './nav-menu.model.js';

const sections: NavSection[] = [
  {
    label: 'Overview',
    items: [
      {
        label: 'Dashboard',
        icon: 'pi-home',
        route: '/dashboard',
        exact: true,
      },
    ],
  },
  {
    label: 'Clinical',
    items: [
      {
        label: 'Patients (PMI)',
        icon: 'pi-user',
        route: '/clinical/patients',
        keywords: ['demographics', 'registration'],
      },
      {
        label: 'Lab / LIS',
        icon: 'pi-microscope',
        route: '/clinical/lab',
        keywords: ['laboratory', 'tests'],
      },
    ],
  },
  {
    label: 'Operations',
    items: [
      {
        label: 'Admissions / ADT',
        icon: 'pi-bed',
        route: '/admissions',
        excludePaths: ['/admissions/ward-board'],
      },
      {
        label: 'Ward Board',
        icon: 'pi-th-large',
        route: '/admissions/ward-board',
        exact: true,
      },
    ],
  },
  {
    label: 'HR & Payroll',
    items: [
      {
        label: 'Payroll',
        icon: 'pi-wallet',
        route: '/payroll',
        keywords: ['salary', 'payslips'],
      },
    ],
  },
];

describe('normalizeNavPath', () => {
  it('removes query strings, fragments and trailing slashes', () => {
    expect(normalizeNavPath('/clinical/patients/?q=Meera#top')).toBe(
      '/clinical/patients',
    );
    expect(normalizeNavPath('/')).toBe('/');
    expect(normalizeNavPath('dashboard')).toBe('/dashboard');
  });
});

describe('isNavItemActive', () => {
  const admissions = sections[2].items[0];
  const wardBoard = sections[2].items[1];
  const dashboard = sections[0].items[0];

  it('matches exact routes only when exact is set', () => {
    expect(isNavItemActive('/dashboard', dashboard)).toBe(true);
    expect(isNavItemActive('/dashboard/extra', dashboard)).toBe(false);
  });

  it('keeps a parent item active on its detail routes', () => {
    expect(isNavItemActive('/admissions/adm-1', admissions)).toBe(true);
    expect(isNavItemActive('/admissions?ward=icu', admissions)).toBe(true);
  });

  it('does not highlight Admissions while Ward Board is the current screen', () => {
    expect(isNavItemActive('/admissions/ward-board', admissions)).toBe(false);
    expect(isNavItemActive('/admissions/ward-board', wardBoard)).toBe(true);
  });

  it('does not match an unrelated route that merely shares a prefix', () => {
    expect(isNavItemActive('/payroll-reports', sections[3].items[0])).toBe(
      false,
    );
  });
});

describe('filterNavSections', () => {
  it('returns every section and item for a blank query', () => {
    const result = filterNavSections(sections, '  ');

    expect(result.sections).toBe(sections);
    expect(result.matchCount).toBe(6);
  });

  it('matches item labels, routes and keywords case-insensitively', () => {
    const byLabel = filterNavSections(sections, 'patients');
    expect(byLabel.matchCount).toBe(1);
    expect(byLabel.sections[0].items[0].label).toBe('Patients (PMI)');

    const byKeyword = filterNavSections(sections, 'SALARY');
    expect(byKeyword.matchCount).toBe(1);
    expect(byKeyword.sections[0].items[0].label).toBe('Payroll');
  });

  it('keeps every item in a section when the section label matches', () => {
    const result = filterNavSections(sections, 'clinical');

    expect(result.matchCount).toBe(2);
    expect(result.sections).toHaveLength(1);
    expect(result.sections[0].label).toBe('Clinical');
  });

  it('reports no matches without returning empty sections', () => {
    const result = filterNavSections(sections, 'radiology');

    expect(result.matchCount).toBe(0);
    expect(result.sections).toEqual([]);
  });
});
