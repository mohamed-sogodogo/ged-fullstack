import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SendEmailComponent } from './send-email.component';

describe('SendEmailComponent', () => {
  let fixture: ComponentFixture<SendEmailComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [SendEmailComponent] });
    fixture = TestBed.createComponent(SendEmailComponent);
    fixture.componentRef.setInput('isVisible', true);
    fixture.detectChanges();
  });

  function submit(): void {
    document.querySelector<HTMLElement>('.ant-modal-footer .ant-btn-primary')!.click();
    fixture.detectChanges();
  }

  function errors(): string[] {
    return [...document.querySelectorAll('.ant-modal .ant-form-item-explain-error')].map((error) =>
      error.textContent!.trim()
    );
  }

  it('signale chaque champ obligatoire laissé vide', () => {
    const sent = spyOn(fixture.componentInstance.sendEmail, 'emit');
    fixture.componentInstance.emailForm.patchValue({ subject: '' });

    submit();

    expect(errors()).toEqual([
      'Veuillez entrer une adresse email valide',
      'Veuillez entrer un objet',
      'Veuillez entrer un message',
    ]);
    expect(sent).not.toHaveBeenCalled();
  });

  it('envoie sans erreur quand le formulaire est complet', () => {
    const sent = spyOn(fixture.componentInstance.sendEmail, 'emit');
    fixture.componentInstance.emailForm.patchValue({ recipient: 'a@example.test', message: 'Bonjour' });

    submit();

    expect(errors()).toEqual([]);
    expect(sent).toHaveBeenCalledOnceWith({
      recipient: 'a@example.test',
      subject: 'Envoi de document(s)',
      message: 'Bonjour',
      documentIds: [],
    });
  });
});
