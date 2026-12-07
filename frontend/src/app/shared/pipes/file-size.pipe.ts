import { Pipe, PipeTransform } from '@angular/core';
import { formatFileSize } from '../utils/file-size.util';

@Pipe({ name: 'fileSize', standalone: true })
export class FileSizePipe implements PipeTransform {
  transform(bytes: number): string {
    return formatFileSize(bytes);
  }
}
