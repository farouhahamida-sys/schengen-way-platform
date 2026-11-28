import type { VisaCategory, Language } from './types';

export function categoryLabel(cat: VisaCategory, lang: Language): string {
  return lang === 'ar' ? cat.name_ar : cat.name_fr;
}

export function categoryFullName(
  cat: VisaCategory,
  categories: VisaCategory[],
  lang: Language,
): string {
  if (cat.parent_id) {
    const parent = categories.find((c) => c.id === cat.parent_id);
    if (parent) {
      return `${categoryLabel(parent, lang)} — ${categoryLabel(cat, lang)}`;
    }
  }
  return categoryLabel(cat, lang);
}

export function isLeafCategory(cat: VisaCategory, categories: VisaCategory[]): boolean {
  return !categories.some((c) => c.parent_id === cat.id);
}

export function categoriesForCountry(
  categories: VisaCategory[],
  countryId: string | null,
): VisaCategory[] {
  if (!countryId) return categories;
  return categories.filter((c) => c.country_id === countryId);
}

export function childCategories(
  categories: VisaCategory[],
  parentId: string,
): VisaCategory[] {
  return categories
    .filter((c) => c.parent_id === parentId)
    .sort((a, b) => a.sort_order - b.sort_order);
}

export function parentCategories(categories: VisaCategory[]): VisaCategory[] {
  return categories
    .filter((c) => !c.parent_id)
    .sort((a, b) => a.sort_order - b.sort_order);
}
