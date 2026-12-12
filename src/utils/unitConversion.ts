// دالة لتحويل أي كمية إلى الوحدة الأساسية (أصغر وحدة) للخصم من المخزون
export const convertToBaseUnit = (
  quantity: number, 
  selectedUnit: string, 
  baseUnit: string, 
  conversionFactor: number // مثال: 1 كرتون = 20 علبة
): number => {
  if (selectedUnit === baseUnit) return quantity;
  // إذا اختار المستخدم الوحدة الكبرى (كرتون)، نضرب في معامل التحويل
  return quantity * conversionFactor;
};

// دالة لتنسيق العرض (توزيع الكمية إلى كراتين وعلب)
export const formatStockDistribution = (
  totalBaseQuantity: number, 
  conversionFactor: number, 
  baseUnitName: string = 'علبة', 
  largeUnitName: string = 'كرتون'
): string => {
  if (totalBaseQuantity <= 0) return `0 ${baseUnitName}`;
  
  if (conversionFactor <= 1) {
    return `${totalBaseQuantity} ${baseUnitName}`;
  }
  
  const largeUnits = Math.floor(totalBaseQuantity / conversionFactor);
  const remainingBaseUnits = totalBaseQuantity % conversionFactor;
  
  let result = '';
  if (largeUnits > 0) result += `${largeUnits} ${largeUnitName} `;
  if (remainingBaseUnits > 0) result += `و ${remainingBaseUnits} ${baseUnitName}`;
  
  return result.trim() || `${totalBaseQuantity} ${baseUnitName}`;
};
