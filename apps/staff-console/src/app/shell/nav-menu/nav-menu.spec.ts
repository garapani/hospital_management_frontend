import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { NavMenu } from './nav-menu.js';
import { NavSection } from './nav-menu.model.js';

@Component({ template: '' })
class DummyRouteComponent {}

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

describe('NavMenu', () => {
  async function setup() {
    await TestBed.configureTestingModule({
      imports: [NavMenu],
      providers: [
        provideRouter([{ path: '**', component: DummyRouteComponent }]),
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(NavMenu);
    fixture.componentRef.setInput('sections', sections);
    fixture.detectChanges();
    await fixture.whenStable();
    return { fixture, router: TestBed.inject(Router) };
  }

  function navLinks(fixture: ComponentFixture<NavMenu>) {
    return Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('a'),
    );
  }

  it('renders every section and link with a screen search field', async () => {
    const { fixture } = await setup();

    expect(navLinks(fixture).map((link) => link.textContent?.trim())).toEqual([
      'Dashboard',
      'Admissions / ADT',
      'Ward Board',
      'Payroll',
    ]);
    const search = (fixture.nativeElement as HTMLElement).querySelector(
      'input[type="search"]',
    );
    expect(search).toBeTruthy();
  });

  it('filters the nav by keyword and explains the result count', async () => {
    const { fixture } = await setup();
    const component = fixture.componentInstance;

    component.query.set('salary');
    fixture.detectChanges();

    expect(navLinks(fixture).map((link) => link.textContent?.trim())).toEqual([
      'Payroll',
    ]);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      '1 screen found.',
    );
  });

  it('shows a recoverable empty result when no screen matches', async () => {
    const { fixture } = await setup();
    const component = fixture.componentInstance;

    component.query.set('radiology');
    fixture.detectChanges();

    expect(navLinks(fixture)).toHaveLength(0);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'No screens found',
    );
    const clear = (fixture.nativeElement as HTMLElement).querySelector(
      'button.accent-link',
    ) as HTMLButtonElement;
    clear.click();
    fixture.detectChanges();

    expect(navLinks(fixture)).toHaveLength(4);
  });

  it('applies the active state and aria-current to exactly one item', async () => {
    const { fixture, router } = await setup();

    await router.navigateByUrl('/admissions/ward-board');
    fixture.detectChanges();

    let links = navLinks(fixture);
    let wardBoard = links.find((link) =>
      link.textContent?.includes('Ward Board'),
    );
    let admissions = links.find((link) =>
      link.textContent?.includes('Admissions / ADT'),
    );
    expect(wardBoard?.classList.contains('nav-item-active')).toBe(true);
    expect(wardBoard?.getAttribute('aria-current')).toBe('page');
    expect(admissions?.classList.contains('nav-item-active')).toBe(false);

    await router.navigateByUrl('/admissions/adm-1');
    fixture.detectChanges();

    links = navLinks(fixture);
    wardBoard = links.find((link) => link.textContent?.includes('Ward Board'));
    admissions = links.find((link) =>
      link.textContent?.includes('Admissions / ADT'),
    );
    expect(admissions?.classList.contains('nav-item-active')).toBe(true);
    expect(wardBoard?.classList.contains('nav-item-active')).toBe(false);
  });
});
