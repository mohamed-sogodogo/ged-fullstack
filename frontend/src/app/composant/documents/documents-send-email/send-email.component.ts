import { ChangeDetectionStrategy, Component, EventEmitter, Input, OnChanges, OnInit, Output, SimpleChanges } from '@angular/core';
import {
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzDividerModule } from 'ng-zorro-antd/divider';
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzListModule } from 'ng-zorro-antd/list';
import { NzModalModule } from 'ng-zorro-antd/modal';
import { Document } from '../../../models/document.model';

@Component({
  selector: 'app-send-email',
  standalone: true,
  imports: [
    FormsModule,
    ReactiveFormsModule,
    NzModalModule,
    NzFormModule,
    NzInputModule,
    NzButtonModule,
    NzAlertModule,
    NzListModule,
    NzDividerModule,
    NzIconModule,
  ],
  templateUrl: './send-email.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './send-email.component.css',
})
export class SendEmailComponent implements OnInit, OnChanges {
  @Input() isVisible = false;
  @Input() sending = false;
  @Input() selectedDocuments: Document[] = [];

  @Output() closeModal = new EventEmitter<void>();
  @Output() sendEmail = new EventEmitter<{
    recipient: string;
    subject: string;
    message: string;
    documentIds: string[];
  }>();

  emailForm!: FormGroup;

  constructor(private fb: FormBuilder) {}

  ngOnInit(): void {
    this.initializeForm();
  }

  /** Repart d'un formulaire vide à chaque ouverture. */
  ngOnChanges(changes: SimpleChanges): void {
    if (changes['isVisible']?.currentValue && this.emailForm) {
      this.initializeForm();
    }
  }

  initializeForm(): void {
    this.emailForm = this.fb.group({
      recipient: ['', [Validators.required, Validators.email]],
      subject: ['Envoi de document(s)', Validators.required],
      message: ['', Validators.required],
    });
  }

  get documentIds(): string[] {
    return this.selectedDocuments.map((doc) => String(doc.id));
  }

  getTotalSize(): number {
    return this.selectedDocuments.reduce(
      (sum, doc) => sum + (doc.size || 0),
      0,
    );
  }

  formatFileSize(bytes: number): string {
    if (!bytes) return '0 B';

    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));

    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
  }

  onSubmit(): void {
    if (!this.emailForm) {
      return;
    }

    if (this.emailForm.invalid) {
      this.showErrors();
      return;
    }

    const formValue = this.emailForm.value;

    this.sendEmail.emit({
      recipient: formValue.recipient,
      subject: formValue.subject,
      message: formValue.message,
      documentIds: this.documentIds,
    });
  }

  /** ng-zorro n'affiche une erreur qu'après un changement d'état du champ. */
  private showErrors(): void {
    Object.values(this.emailForm.controls).forEach((control) => {
      control.markAsDirty();
      control.updateValueAndValidity({ onlySelf: true });
    });
  }

  closeEmailModal(): void {
    this.closeModal.emit();
  }
}
