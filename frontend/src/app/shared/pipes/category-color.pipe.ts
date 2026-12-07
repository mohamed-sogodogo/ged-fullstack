import { Pipe, PipeTransform } from '@angular/core';
import { getCategoryColor } from '../utils/category-color.util';

@Pipe({ name: 'categoryColor', standalone: true })
export class CategoryColorPipe implements PipeTransform {
  transform(category: string): string {
    return getCategoryColor(category);
  }
}
