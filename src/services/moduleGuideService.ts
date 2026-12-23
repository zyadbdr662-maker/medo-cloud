import { ModuleApp } from '../config/moduleAppsRegistry';

export interface ModuleGuide {
  moduleId: string;
  steps: string[];
  shortcuts: string[];
  constraints: string[];
  troubleshooting: string[];
}

export const getModuleGuide = (module: ModuleApp): ModuleGuide => {
  return {
    moduleId: module.id,
    steps: [
      `افتح الوحدة "${module.nameAr}" من القائمة الجانبية`,
      'تأكد من اختيار الفرع النشط الصحيح',
      'جميع البيانات معزولة تلقائياً حسب tenant_slug',
      'استخدم أزرار الإضافة/التعديل/الحذف',
      'احفظ البيانات — تُرحّل القيود تلقائياً (إن انطبقت)',
    ],
    shortcuts: ['Ctrl+S لحفظ', 'Esc للإغلاق', 'Ctrl+F للبحث'],
    constraints: [
      `الوحدة تتطلب صلاحية: ${module.requiredRole.join(', ')}`,
      'البيانات معزولة بحسب tenant_slug',
      'لا يمكن الوصول لبيانات منشأة أخرى',
    ],
    troubleshooting: [
      'إذا لم تظهر البيانات — تحقق من الفرع النشط',
      'إذا فشل الحفظ — تحقق من الأعمدة الإلزامية',
      'إذا ظهر خطأ RLS — أبلغ المدير العام',
    ],
  };
};
