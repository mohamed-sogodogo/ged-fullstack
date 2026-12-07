import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SidebarComponent } from './sidebar.component';

describe('SidebarComponent', () => {
  let fixture: ComponentFixture<SidebarComponent>;
  let element: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [SidebarComponent], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    fixture = TestBed.createComponent(SidebarComponent);
    element = fixture.nativeElement;
    fixture.detectChanges();
  });

  function click(selector: string): void {
    element.querySelector<HTMLElement>(selector)!.click();
    fixture.detectChanges();
  }

  it('ouvre le menu mobile puis le ferme après un choix', () => {
    click('.mobile-toggle');
    expect(element.querySelector('.sidebar.mobile-open')).not.toBeNull();

    click('.nav-menu a');
    expect(element.querySelector('.sidebar.mobile-open')).toBeNull();
  });

  it('propose de vrais liens, utilisables au clavier', () => {
    const links = [...element.querySelectorAll('.nav-menu a')].map((a) => a.getAttribute('href'));
    expect(links).toEqual(['/dashboard', '/documents']);
  });

  it('réduit la largeur réservée quand le menu est replié', () => {
    click('.collapse-btn');
    expect(element.classList).toContain('collapsed');
  });
});
