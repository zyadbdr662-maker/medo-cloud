import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlarmClock,
  Bell,
  Calendar,
  Copy,
  Download,
  RefreshCw,
  Search,
  Sparkles,
  Sprout,
  Trash2,
  Upload,
  Volume2,
  Wallet,
  WifiOff,
} from 'lucide-react';
import {
  AlarmRepeatMode,
  AlarmTone,
  AppointmentPartyType,
  CashflowCurrency,
  CashflowTxType,
  QatAlarm,
  QatAppointment,
  QatCashflow,
  exportToCSV,
  exportToJSON,
  flushQueue,
  generateCompanionId,
  importFromJSON,
  listLocalCompanionData,
  normalizeYemeniPhone,
  pullEntities,
  pushEntity,
} from '../../services/qatCompanionService';

export interface QatCompanionViewProps {
  activeSlug: string;
  branchId?: string;
  onBack?: () => void;
}

type CompanionTab = 'clock' | 'calendar' | 'personal';
type PersonalSubTab = 'appointments' | 'cashflow';

interface YemeniStar {
  order: number;
  name: string;
  season: 'الشتاء' | 'الربيع' | 'الصيف' | 'الخريف';
  dateRangeAr: string;
  startMonth: number;
  startDay: number;
  endMonth: number;
  endDay: number;
  weather: string;
  agriAdvice: string;
  qatAdvice: string;
  qatStatus: 'مناسب جداً' | 'مناسب مع الحذر' | 'موسم قطف وعناية' | 'حذر من البرد/الصقيع';
}

export const YEMENI_STARS: YemeniStar[] = [
  {
    order: 1,
    name: 'الإكليل',
    season: 'الشتاء',
    dateRangeAr: '7 ديسمبر – 19 ديسمبر',
    startMonth: 12,
    startDay: 7,
    endMonth: 12,
    endDay: 19,
    weather: 'بداية اشتداد البرد وجفاف الرياح الشمالية ليلاً',
    agriAdvice: 'تجهيز التربة وتقليل الري المسائي وحماية الشتلات الحساسة.',
    qatAdvice: 'قلّل الري بعد العصر لتفادي الضريب (الصقيع)، وركّز على التسميد العضوي الدافئ لجذور القات.',
    qatStatus: 'حذر من البرد/الصقيع',
  },
  {
    order: 2,
    name: 'القلب',
    season: 'الشتاء',
    dateRangeAr: '20 ديسمبر – 1 يناير',
    startMonth: 12,
    startDay: 20,
    endMonth: 1,
    endDay: 1,
    weather: 'برد قارس في المرتفعات واحتمال تشكل الصقيع فجراً',
    agriAdvice: 'تغطية المزروعات الحساسة وتجنب غرس الشتلات الجديدة في المناطق الباردة.',
    qatAdvice: 'لا يُنصح بغرس شتلات قات جديدة في المرتفعات الآن؛ احمِ البراعم بالتدخين الزراعي أو الري الخفيف قبل الفجر في الوديان الدافئة فقط.',
    qatStatus: 'حذر من البرد/الصقيع',
  },
  {
    order: 3,
    name: 'الشولة',
    season: 'الشتاء',
    dateRangeAr: '2 يناير – 14 يناير',
    startMonth: 1,
    startDay: 2,
    endMonth: 1,
    endDay: 14,
    weather: 'أشد أيام البرد والجفاف في المرتفعات اليمنية',
    agriAdvice: 'التركيز على التقليم وتنظيف الحقول وحماية خزانات وأنابيب المياه من التجمد.',
    qatAdvice: 'فترة سكون نسبي لنمو القات في المرتفعات؛ نفّذ التقليم النظيف وتجهيز الجور والمهاد العضوي للموسم القادم.',
    qatStatus: 'حذر من البرد/الصقيع',
  },
  {
    order: 4,
    name: 'النعايم',
    season: 'الشتاء',
    dateRangeAr: '15 يناير – 27 يناير',
    startMonth: 1,
    startDay: 15,
    endMonth: 1,
    endDay: 27,
    weather: 'برد شديد صباحاً مع اعتدال تدريجي في ساعات الظهيرة',
    agriAdvice: 'تهوية البيوت المحمية نهاراً واستمرار حماية البراعم ليلاً.',
    qatAdvice: 'الطقس بارد؛ اعتمد الري المتباعد صباحاً فقط ولا تكثر من السماد الآزوتي قبل انكسار موجة البرد.',
    qatStatus: 'حذر من البرد/الصقيع',
  },
  {
    order: 5,
    name: 'البلدة',
    season: 'الشتاء',
    dateRangeAr: '28 يناير – 9 فبراير',
    startMonth: 1,
    startDay: 28,
    endMonth: 2,
    endDay: 9,
    weather: 'أواخر البرد الشديد وظهور بوادر الدفء النهاري',
    agriAdvice: 'تجهيز البذور والمشاتل وتنظيف قنوات السقي والحواجز الترابية.',
    qatAdvice: 'وقت مثالي لتجهيز التربة وخلط السماد البلدي المتحلل تمهيداً لغرس القات مع دخول الربيع.',
    qatStatus: 'مناسب مع الحذر',
  },
  {
    order: 6,
    name: 'سعد الذابح',
    season: 'الشتاء',
    dateRangeAr: '10 فبراير – 22 فبراير',
    startMonth: 2,
    startDay: 10,
    endMonth: 2,
    endDay: 22,
    weather: 'نهاية البرد القارس مع هبات رياح باردة متقطعة',
    agriAdvice: 'البدء بزراعة المحاصيل الربيعية المبكرة في الوديان الدافئة.',
    qatAdvice: 'في المناطق الدافئة يمكن البدء بغرس العقل والشتلات، وفي المرتفعات راقب ليالي البرد الأخيرة.',
    qatStatus: 'مناسب مع الحذر',
  },
  {
    order: 7,
    name: 'سعد بلع',
    season: 'الشتاء',
    dateRangeAr: '23 فبراير – 7 مارس',
    startMonth: 2,
    startDay: 23,
    endMonth: 3,
    endDay: 7,
    weather: 'دفء نهاري ملحوظ مع بقاء البرودة الخفيفة آخر الليل',
    agriAdvice: 'تنشيط الري التدريجي ومكافحة الآفات الساكنة قبل تفتح البراعم.',
    qatAdvice: 'تبدأ براعم القات بالتحرك؛ هذا وقت جيد للرش الوقائي والري المنتظم لتحفيز النموات الجديدة.',
    qatStatus: 'مناسب مع الحذر',
  },
  {
    order: 8,
    name: 'سعد السعود',
    season: 'الربيع',
    dateRangeAr: '8 مارس – 20 مارس',
    startMonth: 3,
    startDay: 8,
    endMonth: 3,
    endDay: 20,
    weather: 'اعتدال الحرارة وجريان العصارة في الأشجار',
    agriAdvice: 'موسم ممتاز لغرس الشتلات والأشجار وإضافة الأسمدة المحفزة للنمو.',
    qatAdvice: 'من أفضل النجوم لغرس شتلات القات الجديدة وتحفيز "القطفة الربيعية" بالري والسماد المتوازن.',
    qatStatus: 'مناسب جداً',
  },
  {
    order: 9,
    name: 'سعد الأخبية',
    season: 'الربيع',
    dateRangeAr: '21 مارس – 2 أبريل',
    startMonth: 3,
    startDay: 21,
    endMonth: 4,
    endDay: 2,
    weather: 'اعتدال ربيعي دافئ وبداية موسم الأمطار الأولى',
    agriAdvice: 'تنظيف المدرجات الزراعية لاستقبال مياه الأمطار وتكثيف الغرس.',
    qatAdvice: 'مناسب جداً لغرس القات وتجديد الأحواض واستقبال أمطار السيف (الربيع) مع صيانة القنوات.',
    qatStatus: 'مناسب جداً',
  },
  {
    order: 10,
    name: 'الفرغ المقدم',
    season: 'الربيع',
    dateRangeAr: '3 أبريل – 15 أبريل',
    startMonth: 4,
    startDay: 3,
    endMonth: 4,
    endDay: 15,
    weather: 'دفء ربيعي وتشكّل السحب الركامية والأمطار الغزيرة أحياناً',
    agriAdvice: 'استغلال أمطار الربيع في الزراعة ومراقبة الفطريات بعد الأمطار.',
    qatAdvice: 'نمو سريع لأوراق القات؛ تجنب الإفراط في المياه إذا هطلت الأمطار وراقب البياض الدقيقي.',
    qatStatus: 'مناسب جداً',
  },
  {
    order: 11,
    name: 'الفرغ المؤخر',
    season: 'الربيع',
    dateRangeAr: '16 أبريل – 28 أبريل',
    startMonth: 4,
    startDay: 16,
    endMonth: 4,
    endDay: 28,
    weather: 'أمطار ربيعية ورطوبة مرتفعة مع اعتدال الحرارة',
    agriAdvice: 'تعشيب الحقول وإزالة الحشائش المنافسة للمزروعات.',
    qatAdvice: 'انشط في التعشيب حول أشجار القات وأضف جرعة تسميد داعمة للاستفادة من رطوبة التربة.',
    qatStatus: 'مناسب جداً',
  },
  {
    order: 12,
    name: 'الرشاء',
    season: 'الربيع',
    dateRangeAr: '29 أبريل – 11 مايو',
    startMonth: 4,
    startDay: 29,
    endMonth: 5,
    endDay: 11,
    weather: 'دفء مستقر مع فرص أمطار محلية متفرقة',
    agriAdvice: 'الانتهاء من غرس الشتلات قبل اشتداد حرارة الصيف.',
    qatAdvice: 'فرصة أخيرة ممتازة لغرس شتلات القات الربيعية قبل حرارة أواخر مايو؛ اهتم بتثبيت التربة.',
    qatStatus: 'مناسب جداً',
  },
  {
    order: 13,
    name: 'الشرطين',
    season: 'الربيع',
    dateRangeAr: '12 مايو – 24 مايو',
    startMonth: 5,
    startDay: 12,
    endMonth: 5,
    endDay: 24,
    weather: 'ارتفاع تدريجي في الحرارة وجفاف نسبي في النهار',
    agriAdvice: 'تنظيم جداول الري الصباحي المبكر وحفظ رطوبة التربة.',
    qatAdvice: 'فترة إنتاج وقطف نشط؛ حافظ على جدول ري منتظم كل عدة أيام دون تعطيش مفاجئ.',
    qatStatus: 'موسم قطف وعناية',
  },
  {
    order: 14,
    name: 'البطين',
    season: 'الربيع',
    dateRangeAr: '25 مايو – 6 يونيو',
    startMonth: 5,
    startDay: 25,
    endMonth: 6,
    endDay: 6,
    weather: 'حرارة مرتفعة نسبياً وجفاف قبل أمطار الصيف',
    agriAdvice: 'التغطية الترابية لجذور الأشجار وتقليل فقدان الرطوبة.',
    qatAdvice: 'احرص على الري في الصباح الباكر أو بعد الغروب وتفقد خطوط السقي والمقطورات.',
    qatStatus: 'موسم قطف وعناية',
  },
  {
    order: 15,
    name: 'الثريا',
    season: 'الصيف',
    dateRangeAr: '7 يونيو – 19 يونيو',
    startMonth: 6,
    startDay: 7,
    endMonth: 6,
    endDay: 19,
    weather: 'بداية اشتداد الحر في السهول والوديان واعتدال الجبال',
    agriAdvice: 'مكافحة الآفات الماصة والعناكب في الأجواء الحارة والجافة.',
    qatAdvice: 'راقب حشرة المن والعنكبوت الأحمر على البراعم الغضة، ونفّذ القطف في ساعات الصباح الباردة.',
    qatStatus: 'موسم قطف وعناية',
  },
  {
    order: 16,
    name: 'الدبران',
    season: 'الصيف',
    dateRangeAr: '20 يونيو – 2 يوليو',
    startMonth: 6,
    startDay: 20,
    endMonth: 7,
    endDay: 2,
    weather: 'حرارة صيفية عالية ورياح مغبرة أحياناً',
    agriAdvice: 'الانتباه لتعطش التربة وتجنب الرش الكيميائي وقت الظهيرة.',
    qatAdvice: 'موسم قطف وحصاد جيد؛ لا ترش المبيدات وقت اشتداد الشمس وتأكد من كفاية الري للقطفات المتتابعة.',
    qatStatus: 'موسم قطف وعناية',
  },
  {
    order: 17,
    name: 'الهقعة',
    season: 'الصيف',
    dateRangeAr: '3 يوليو – 15 يوليو',
    startMonth: 7,
    startDay: 3,
    endMonth: 7,
    endDay: 15,
    weather: 'تزايد الرطوبة الصيفية وبدايات أمطار الخريف (الموسم الماطر)',
    agriAdvice: 'تهيئة السواقي والمصارف لاستقبال السيول الصيفية.',
    qatAdvice: 'مع بدء الأمطار، راقب تصريف المياه في المدرجات حتى لا تتعفن جذور القات.',
    qatStatus: 'مناسب جداً',
  },
  {
    order: 18,
    name: 'الهنعة',
    season: 'الصيف',
    dateRangeAr: '16 يوليو – 28 يوليو',
    startMonth: 7,
    startDay: 16,
    endMonth: 7,
    endDay: 28,
    weather: 'أمطار صيفية رعدية وتلطيف ملحوظ في الأجواء الجبلية',
    agriAdvice: 'استثمار الأمطار في زراعة الذرة والبن والشتلات المعمرة.',
    qatAdvice: 'موسم ممتاز لغرس شتلات القات الصيفية بفضل الأمطار المنتظمة واعتدال الرطوبة.',
    qatStatus: 'مناسب جداً',
  },
  {
    order: 19,
    name: 'الذراع',
    season: 'الصيف',
    dateRangeAr: '29 يوليو – 10 أغسطس',
    startMonth: 7,
    startDay: 29,
    endMonth: 8,
    endDay: 10,
    weather: 'ذروة الأمطار الموسمية وجريان السيول في الأودية',
    agriAdvice: 'حماية التربة من الانجراف ومراقبة الأمراض الفطرية.',
    qatAdvice: 'وفرة المياه تسرّع إنضاج الأغصان؛ رش وقائي خفيف ضد فطريات الأوراق بعد توقف المطر.',
    qatStatus: 'مناسب جداً',
  },
  {
    order: 20,
    name: 'النثرة',
    season: 'الصيف',
    dateRangeAr: '11 أغسطس – 23 أغسطس',
    startMonth: 8,
    startDay: 11,
    endMonth: 8,
    endDay: 23,
    weather: 'استمرار الأمطار الخريفية الدافئة ونمو خضري كثيف',
    agriAdvice: 'إزالة الأعشاب المتسارعة حول الأشجار وتهوية الحقول.',
    qatAdvice: 'نمو ممتاز في أوراق القات وجودة عالية؛ واظب على التعشيب وتنظيم مواعيد القطف.',
    qatStatus: 'مناسب جداً',
  },
  {
    order: 21,
    name: 'الطرف',
    season: 'الخريف',
    dateRangeAr: '24 أغسطس – 5 سبتمبر',
    startMonth: 8,
    startDay: 24,
    endMonth: 9,
    endDay: 5,
    weather: 'نهاية الحر وبداية اعتدال الليالي مع بقاء أمطار متفرقة',
    agriAdvice: 'بداية تجهيز المزارع للحصاد الخريفي وتقليص الرطوبة الزائدة.',
    qatAdvice: 'مناسب جداً للرعاية والتسميد الخريفي المتوازن وتثبيت جودة القطاف.',
    qatStatus: 'موسم قطف وعناية',
  },
  {
    order: 22,
    name: 'الجبهة',
    season: 'الخريف',
    dateRangeAr: '6 سبتمبر – 19 سبتمبر',
    startMonth: 9,
    startDay: 6,
    endMonth: 9,
    endDay: 19,
    weather: 'ليالٍ معتدلة مائلة للبرودة فجراً وأمطار خفيفة',
    agriAdvice: 'موسم خريفي ممتاز لتثبيت الشتلات المستديمة وتنظيف التربة.',
    qatAdvice: 'جودة أوراق القات في ذروتها؛ مناسب للغرس المبكر في المواقع الدافئة وللقطف التجاري.',
    qatStatus: 'مناسب جداً',
  },
  {
    order: 23,
    name: 'الزبرة',
    season: 'الخريف',
    dateRangeAr: '20 سبتمبر – 2 أكتوبر',
    startMonth: 9,
    startDay: 20,
    endMonth: 10,
    endDay: 2,
    weather: 'تراجع الأمطار واعتدال الطقس نهاراً وبرودة لطيفة ليلاً',
    agriAdvice: 'حفظ المياه في البرك والخزانات قبل حلول موسم الجفاف الشتوي.',
    qatAdvice: 'ابدأ بحصاد وتخزين المياه في البرك، واستعد لتنظيم دورات القطف الخريفية قبل برودة أكتوبر.',
    qatStatus: 'موسم قطف وعناية',
  },
  {
    order: 24,
    name: 'الصرفة',
    season: 'الخريف',
    dateRangeAr: '3 أكتوبر – 15 أكتوبر',
    startMonth: 10,
    startDay: 3,
    endMonth: 10,
    endDay: 15,
    weather: 'انصراف الحر وتبدل الرياح نحو الجفاف التدريجي',
    agriAdvice: 'العناية بالتربة وإغلاق الشقوق وتجهيز المزارع للري التكميلي.',
    qatAdvice: 'يُعد القطف الخريفي ممتازاً الآن؛ راقب حاجة المزرعة للمقطورات مع انحسار الأمطار.',
    qatStatus: 'موسم قطف وعناية',
  },
  {
    order: 25,
    name: 'العواء',
    season: 'الخريف',
    dateRangeAr: '16 أكتوبر – 28 أكتوبر',
    startMonth: 10,
    startDay: 16,
    endMonth: 10,
    endDay: 28,
    weather: 'بداية البرودة الليلية في القمم والهضاب الجبلية',
    agriAdvice: 'تنظيم الري الصباحي وتقليل الرطوبة الليلية على الأوراق.',
    qatAdvice: 'اعتدل في الري وتجنب السقي ليلاً في المناطق المرتفعة لتفادي احتراق البراعم.',
    qatStatus: 'مناسب مع الحذر',
  },
  {
    order: 26,
    name: 'السماك',
    season: 'الخريف',
    dateRangeAr: '29 أكتوبر – 10 نوفمبر',
    startMonth: 10,
    startDay: 29,
    endMonth: 11,
    endDay: 10,
    weather: 'جفاف خريفي وبرودة واضحة في ساعات الفجر',
    agriAdvice: 'إضافة الأسمدة العضوية وتقوية الجذور قبل دخول الشتاء.',
    qatAdvice: 'تجنب الغرس الجديد في المناطق الباردة، وركز على تغذية الأشجار القائمة بالسماد البلدي.',
    qatStatus: 'مناسب مع الحذر',
  },
  {
    order: 27,
    name: 'الغفر',
    season: 'الخريف',
    dateRangeAr: '11 نوفمبر – 23 نوفمبر',
    startMonth: 11,
    startDay: 11,
    endMonth: 11,
    endDay: 23,
    weather: 'رياح باردة وجافة صباحاً مع شمس معتدلة نهاراً',
    agriAdvice: 'حماية البراعم الفتية وتجهيز أغطية الصقيع للمرتفعات.',
    qatAdvice: 'مؤشر لاقتراب البرد؛ اسقِ صباحاً فقط وقلّل التدخل الكيميائي المجهد للشجرة.',
    qatStatus: 'حذر من البرد/الصقيع',
  },
  {
    order: 28,
    name: 'الزبانا',
    season: 'الخريف',
    dateRangeAr: '24 نوفمبر – 6 ديسمبر',
    startMonth: 11,
    startDay: 24,
    endMonth: 12,
    endDay: 6,
    weather: 'اشتداد البرودة ليلاً واقتراب مربعانية الشتاء',
    agriAdvice: 'توقف الغرس الحساس والبدء بخطط الوقاية من الصقيع.',
    qatAdvice: 'لا يُنصح بغرس القات حالياً في المرتفعات؛ جهّز وسائل الوقاية من الضريب وتابع تغطية الشتلات الفتية.',
    qatStatus: 'حذر من البرد/الصقيع',
  },
];

function isDateInStarRange(date: Date, star: YemeniStar): boolean {
  const m = date.getMonth() + 1;
  const d = date.getDate();
  const current = m * 100 + d;
  const start = star.startMonth * 100 + star.startDay;
  const end = star.endMonth * 100 + star.endDay;
  if (start <= end) {
    return current >= start && current <= end;
  }
  return current >= start || current <= end;
}

function getCurrentYemeniStar(date: Date): YemeniStar {
  return YEMENI_STARS.find((s) => isDateInStarRange(date, s)) || YEMENI_STARS[0];
}

function formatClockParts(date: Date): { hhmm: string; seconds: string; period: string; hhmm24: string } {
  const h24 = date.getHours();
  const m = date.getMinutes();
  const s = date.getSeconds();
  const period = h24 >= 12 ? 'م' : 'ص';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return {
    hhmm: `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')}`,
    seconds: String(s).padStart(2, '0'),
    period,
    hhmm24: `${String(h24).padStart(2, '0')}:${String(m).padStart(2, '0')}`,
  };
}

function formatGregorianAr(date: Date): string {
  try {
    return new Intl.DateTimeFormat('ar-YE', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(date);
  } catch {
    return date.toLocaleDateString('ar');
  }
}

function formatHijriAr(date: Date): string {
  try {
    return new Intl.DateTimeFormat('ar-SA-u-ca-islamic', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(date);
  } catch {
    return 'التقويم الهجري';
  }
}

function triggerDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const QatCompanionView: React.FC<QatCompanionViewProps> = ({
  activeSlug,
  branchId,
  onBack,
}) => {
  const [activeTab, setActiveTab] = useState<CompanionTab>('clock');
  const [personalTab, setPersonalTab] = useState<PersonalSubTab>('appointments');
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine
  );

  // Clock & Dates
  const [now, setNow] = useState<Date>(() => new Date());

  // Companion Data
  const [alarms, setAlarms] = useState<QatAlarm[]>([]);
  const [appointments, setAppointments] = useState<QatAppointment[]>([]);
  const [cashflow, setCashflow] = useState<QatCashflow[]>([]);
  const [pendingQueueCount, setPendingQueueCount] = useState<number>(0);

  // Status & Errors
  const [loadingData, setLoadingData] = useState<boolean>(true);
  const [syncing, setSyncing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Audio & Ringing
  const [testTone, setTestTone] = useState<AlarmTone>('bell');
  const [testVolume, setTestVolume] = useState<number>(80);
  const [ringingAlarm, setRingingAlarm] = useState<QatAlarm | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const ringIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const triggeredMinuteRef = useRef<Record<string, string>>({});
  const snoozeTargetsRef = useRef<Record<string, { targetMs: number; alarm: QatAlarm }>>({});

  // Alarm Form
  const [alarmTime, setAlarmTime] = useState<string>('06:00');
  const [alarmLabel, setAlarmLabel] = useState<string>('');
  const [alarmTone, setAlarmTone] = useState<AlarmTone>('bell');
  const [alarmVolume, setAlarmVolume] = useState<number>(80);
  const [alarmRepeat, setAlarmRepeat] = useState<AlarmRepeatMode>('daily');
  const [submittingAlarm, setSubmittingAlarm] = useState<boolean>(false);

  // Calendar Search (250ms debounce) & Qat Advisory
  const [starQuery, setStarQuery] = useState<string>('');
  const [debouncedStarQuery, setDebouncedStarQuery] = useState<string>('');
  const [showQatPlantingPanel, setShowQatPlantingPanel] = useState<boolean>(false);

  // Appointment Form
  const [apptParty, setApptParty] = useState<string>('');
  const [apptPartyType, setApptPartyType] = useState<AppointmentPartyType>('تاجر');
  const [apptPhone, setApptPhone] = useState<string>('');
  const [apptDate, setApptDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [apptTime, setApptTime] = useState<string>('09:00');
  const [apptSubject, setApptSubject] = useState<string>('');
  const [submittingAppt, setSubmittingAppt] = useState<boolean>(false);

  // Cashflow Form & Filter
  const [txType, setTxType] = useState<CashflowTxType>('expense');
  const [txCategory, setTxCategory] = useState<string>('شخصي');
  const [txAmount, setTxAmount] = useState<string>('');
  const [txCurrency, setTxCurrency] = useState<CashflowCurrency>('YER');
  const [txDate, setTxDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [txTime, setTxTime] = useState<string>(() => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  });
  const [txDesc, setTxDesc] = useState<string>('');
  const [submittingCash, setSubmittingCash] = useState<boolean>(false);
  const [cashFilter, setCashFilter] = useState<'all' | 'income' | 'expense'>('all');

  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback((msg: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToastMsg(msg);
    toastTimerRef.current = setTimeout(() => {
      setToastMsg(null);
      toastTimerRef.current = null;
    }, 3200);
  }, []);

  const stopAudioLoop = useCallback(() => {
    if (ringIntervalRef.current) {
      clearInterval(ringIntervalRef.current);
      ringIntervalRef.current = null;
    }
  }, []);

  const playToneBurst = useCallback((tone: AlarmTone, volumePct: number) => {
    if (typeof window === 'undefined') return;
    const AudioCtor =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) {
      setErrorMsg('المتصفح لا يدعم Web Audio API لتشغيل صوت المنبّه');
      return;
    }
    try {
      if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
        audioCtxRef.current = new AudioCtor();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      const vol = Math.min(1, Math.max(0.02, (Number(volumePct) || 80) / 100)) * 0.35;
      const nowTime = ctx.currentTime;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      if (tone === 'siren') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(620, nowTime);
        osc.frequency.linearRampToValueAtTime(980, nowTime + 0.35);
        osc.frequency.linearRampToValueAtTime(620, nowTime + 0.7);
        gain.gain.setValueAtTime(vol, nowTime);
        gain.gain.exponentialRampToValueAtTime(0.001, nowTime + 0.75);
        osc.start(nowTime);
        osc.stop(nowTime + 0.76);
      } else if (tone === 'bell') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, nowTime);
        osc.frequency.exponentialRampToValueAtTime(660, nowTime + 0.55);
        gain.gain.setValueAtTime(vol, nowTime);
        gain.gain.exponentialRampToValueAtTime(0.001, nowTime + 0.65);
        osc.start(nowTime);
        osc.stop(nowTime + 0.66);
      } else {
        osc.type = 'square';
        osc.frequency.setValueAtTime(1046, nowTime);
        gain.gain.setValueAtTime(vol * 0.85, nowTime);
        gain.gain.exponentialRampToValueAtTime(0.001, nowTime + 0.25);
        osc.start(nowTime);
        osc.stop(nowTime + 0.26);
      }
    } catch (err: any) {
      setErrorMsg(`تعذر تشغيل الصوت: ${err?.message || 'خطأ صوتي'}`);
    }
  }, []);

  const refreshLocalState = useCallback(async () => {
    const res = await listLocalCompanionData(activeSlug, branchId);
    if (!res.ok) {
      setErrorMsg(res.error || 'تعذر تحميل البيانات المحلية');
      return;
    }
    if (res.data) {
      setAlarms(res.data.alarms);
      setAppointments(res.data.appointments);
      setCashflow(res.data.cashflow);
      setPendingQueueCount(res.data.pendingQueueCount);
    }
  }, [activeSlug, branchId]);

  const syncAll = useCallback(
    async (silentSuccess = false) => {
      if (!activeSlug) return;
      setSyncing(true);
      setErrorMsg(null);
      try {
        if (typeof navigator === 'undefined' || navigator.onLine) {
          const flushRes = await flushQueue(activeSlug);
          if (!flushRes.ok && flushRes.error) {
            setErrorMsg(flushRes.error);
          }
          const pullRes = await pullEntities(activeSlug, branchId);
          if (!pullRes.ok && pullRes.error) {
            setErrorMsg(pullRes.error);
          }
          if (pullRes.data) {
            setAlarms(pullRes.data.alarms);
            setAppointments(pullRes.data.appointments);
            setCashflow(pullRes.data.cashflow);
            setPendingQueueCount(pullRes.data.pendingQueueCount);
          }
          if (flushRes.ok && pullRes.ok && !silentSuccess) {
            showToast('✅ تمت المزامنة مع السحابة بنجاح');
          }
        } else {
          await refreshLocalState();
          if (!silentSuccess) {
            showToast('📡 غير متصل — تم التحديث من التخزين المحلي');
          }
        }
      } finally {
        setSyncing(false);
      }
    },
    [activeSlug, branchId, refreshLocalState, showToast]
  );

  // Initial load + online/offline listeners
  useEffect(() => {
    let mounted = true;
    const init = async () => {
      setLoadingData(true);
      await refreshLocalState();
      if (mounted) {
        setLoadingData(false);
        void syncAll(true);
      }
    };
    void init();

    const handleOnline = () => {
      setIsOnline(true);
      void syncAll(true);
    };
    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      mounted = false;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [refreshLocalState, syncAll]);

  // 1-second clock & alarm trigger loop
  useEffect(() => {
    const timer = setInterval(() => {
      const current = new Date();
      setNow(current);

      const hhmm24 = `${String(current.getHours()).padStart(2, '0')}:${String(
        current.getMinutes()
      ).padStart(2, '0')}`;
      const minuteKey = `${current.toISOString().slice(0, 10)}_${hhmm24}`;
      const dayOfWeek = current.getDay(); // 0=Sun .. 6=Sat

      // Check snooze queue first
      for (const [snoozeId, entry] of Object.entries(snoozeTargetsRef.current)) {
        if (current.getTime() >= entry.targetMs) {
          delete snoozeTargetsRef.current[snoozeId];
          setRingingAlarm(entry.alarm);
          return;
        }
      }

      // Check scheduled alarms
      for (const alarm of alarms) {
        if (!alarm.enabled) continue;
        if (alarm.time_hhmm !== hhmm24) continue;
        if (triggeredMinuteRef.current[alarm.id] === minuteKey) continue;
        if (alarm.repeat_mode === 'weekdays' && dayOfWeek === 5) continue; // Friday off for Yemeni weekdays

        triggeredMinuteRef.current[alarm.id] = minuteKey;
        setRingingAlarm(alarm);

        if (alarm.repeat_mode === 'once') {
          const disabled = { ...alarm, enabled: false };
          void pushEntity('alarms', disabled, activeSlug, branchId, 'upsert').then(() => {
            void refreshLocalState();
          });
        }
        break;
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [alarms, activeSlug, branchId, refreshLocalState]);

  // Ringing modal body lock + audio loop + mandatory cleanup
  useEffect(() => {
    if (!ringingAlarm || typeof document === 'undefined') return;
    document.body.style.overflow = 'hidden';
    playToneBurst(ringingAlarm.tone, ringingAlarm.volume);
    ringIntervalRef.current = setInterval(() => {
      playToneBurst(ringingAlarm.tone, ringingAlarm.volume);
    }, 1300);

    return () => {
      stopAudioLoop();
      document.body.style.overflow = '';
      document.body.style.touchAction = '';
    };
  }, [ringingAlarm, playToneBurst, stopAudioLoop]);

  // Cleanup audio & timers on unmount
  useEffect(() => {
    return () => {
      stopAudioLoop();
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        void audioCtxRef.current.close().catch(() => {});
      }
    };
  }, [stopAudioLoop]);

  // 250ms debounce for star search
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedStarQuery(starQuery.trim().toLowerCase());
    }, 250);
    return () => clearTimeout(t);
  }, [starQuery]);

  const clockParts = useMemo(() => formatClockParts(now), [now]);
  const gregorianStr = useMemo(() => formatGregorianAr(now), [now]);
  const hijriStr = useMemo(() => formatHijriAr(now), [now]);
  const currentStar = useMemo(() => getCurrentYemeniStar(now), [now]);

  const filteredStars = useMemo(() => {
    if (!debouncedStarQuery) return YEMENI_STARS;
    return YEMENI_STARS.filter(
      (s) =>
        s.name.toLowerCase().includes(debouncedStarQuery) ||
        s.season.toLowerCase().includes(debouncedStarQuery) ||
        s.dateRangeAr.toLowerCase().includes(debouncedStarQuery) ||
        s.weather.toLowerCase().includes(debouncedStarQuery) ||
        s.agriAdvice.toLowerCase().includes(debouncedStarQuery)
    );
  }, [debouncedStarQuery]);

  const filteredCashflow = useMemo(() => {
    if (cashFilter === 'all') return cashflow;
    return cashflow.filter((c) => c.tx_type === cashFilter);
  }, [cashflow, cashFilter]);

  const cashTotals = useMemo(() => {
    const income = cashflow
      .filter((c) => c.tx_type === 'income')
      .reduce((sum, c) => sum + (Number(c.amount) || 0), 0);
    const expense = cashflow
      .filter((c) => c.tx_type === 'expense')
      .reduce((sum, c) => sum + (Number(c.amount) || 0), 0);
    return { income, expense, net: income - expense };
  }, [cashflow]);

  const handleAddAlarm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingAlarm) return;
    setSubmittingAlarm(true);
    setErrorMsg(null);
    try {
      const newAlarm: QatAlarm = {
        id: generateCompanionId(),
        tenant_slug: activeSlug,
        branch_id: branchId || null,
        time_hhmm: alarmTime,
        label: alarmLabel.trim() || 'منبّه المزرعة',
        tone: alarmTone,
        volume: alarmVolume,
        repeat_mode: alarmRepeat,
        enabled: true,
        created_at: new Date().toISOString(),
      };
      const res = await pushEntity('alarms', newAlarm, activeSlug, branchId, 'upsert');
      await refreshLocalState();
      setAlarmLabel('');
      if (!res.ok && res.error) {
        setErrorMsg(res.error);
      } else {
        showToast(res.queued ? '⏰ تم حفظ المنبّه محلياً' : '⏰ تم حفظ ومزامنة المنبّه');
      }
    } finally {
      setSubmittingAlarm(false);
    }
  };

  const handleToggleAlarm = async (alarm: QatAlarm) => {
    setErrorMsg(null);
    const updated: QatAlarm = { ...alarm, enabled: !alarm.enabled };
    const res = await pushEntity('alarms', updated, activeSlug, branchId, 'upsert');
    await refreshLocalState();
    if (!res.ok && res.error) setErrorMsg(res.error);
  };

  const handleDeleteAlarm = async (alarm: QatAlarm) => {
    setErrorMsg(null);
    const res = await pushEntity('alarms', alarm, activeSlug, branchId, 'delete');
    await refreshLocalState();
    if (!res.ok && res.error) {
      setErrorMsg(res.error);
    } else {
      showToast('🗑️ تم حذف المنبّه');
    }
  };

  const handleSnoozeRinging = () => {
    if (!ringingAlarm) return;
    const snoozed = ringingAlarm;
    snoozeTargetsRef.current[snoozed.id] = {
      targetMs: Date.now() + 5 * 60 * 1000,
      alarm: snoozed,
    };
    setRingingAlarm(null);
    showToast('😴 تم تأجيل المنبّه 5 دقائق');
  };

  const handleDismissRinging = () => {
    setRingingAlarm(null);
  };

  const handleAddAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingAppt) return;
    if (!apptParty.trim() || !apptSubject.trim()) {
      setErrorMsg('يرجى إدخال اسم الطرف وموضوع الموعد');
      return;
    }
    setSubmittingAppt(true);
    setErrorMsg(null);
    try {
      const normalizedPhone = normalizeYemeniPhone(apptPhone);
      const newAppt: QatAppointment = {
        id: generateCompanionId(),
        tenant_slug: activeSlug,
        branch_id: branchId || null,
        party: apptParty.trim(),
        party_type: apptPartyType,
        phone: normalizedPhone,
        appt_date: apptDate,
        appt_time: apptTime,
        subject: apptSubject.trim(),
        status: 'scheduled',
        created_at: new Date().toISOString(),
      };
      const res = await pushEntity('appointments', newAppt, activeSlug, branchId, 'upsert');
      await refreshLocalState();
      setApptParty('');
      setApptPhone('');
      setApptSubject('');
      if (!res.ok && res.error) {
        setErrorMsg(res.error);
      } else {
        showToast(res.queued ? '📅 تم حفظ الموعد محلياً' : '📅 تم حفظ الموعد ومزامنته');
      }
    } finally {
      setSubmittingAppt(false);
    }
  };

  const handleCreateAlarmFromAppointment = async (appt: QatAppointment) => {
    setErrorMsg(null);
    const created: QatAlarm = {
      id: generateCompanionId(),
      tenant_slug: activeSlug,
      branch_id: branchId || null,
      time_hhmm: appt.appt_time || '09:00',
      label: `موعد: ${appt.party} — ${appt.subject}`.slice(0, 80),
      tone: 'bell',
      volume: 85,
      repeat_mode: 'once',
      enabled: true,
      created_at: new Date().toISOString(),
    };
    const res = await pushEntity('alarms', created, activeSlug, branchId, 'upsert');
    await refreshLocalState();
    if (!res.ok && res.error) {
      setErrorMsg(res.error);
    } else {
      showToast(`⏰ تم ضبط منبّه تلقائي الساعة ${created.time_hhmm}`);
    }
  };

  const handleDeleteAppointment = async (appt: QatAppointment) => {
    setErrorMsg(null);
    const res = await pushEntity('appointments', appt, activeSlug, branchId, 'delete');
    await refreshLocalState();
    if (!res.ok && res.error) setErrorMsg(res.error);
    else showToast('🗑️ تم حذف الموعد');
  };

  const handleCopyAppointment = async (appt: QatAppointment) => {
    const text = `موعد: ${appt.subject}\nالطرف: ${appt.party} (${appt.party_type})\nالتاريخ: ${appt.appt_date} الساعة ${appt.appt_time}\nالهاتف: ${appt.phone || '-'}`;
    try {
      await navigator.clipboard.writeText(text);
      showToast('📋 تم نسخ تفاصيل الموعد');
    } catch {
      setErrorMsg('تعذر النسخ التلقائي إلى الحافظة');
    }
  };

  const handleAddCashflow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingCash) return;
    const numeric = Number(txAmount);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setErrorMsg('يرجى إدخال مبلغ صحيح أكبر من صفر');
      return;
    }
    setSubmittingCash(true);
    setErrorMsg(null);
    try {
      const entry: QatCashflow = {
        id: generateCompanionId(),
        tenant_slug: activeSlug,
        branch_id: branchId || null,
        tx_type: txType,
        category: txCategory.trim() || 'عام',
        amount: numeric,
        currency: txCurrency,
        tx_date: txDate,
        tx_time: txTime,
        description: txDesc.trim() || '-',
        created_at: new Date().toISOString(),
      };
      const res = await pushEntity('cashflow', entry, activeSlug, branchId, 'upsert');
      await refreshLocalState();
      setTxAmount('');
      setTxDesc('');
      if (!res.ok && res.error) {
        setErrorMsg(res.error);
      } else {
        showToast(res.queued ? '💵 تم الحفظ محلياً' : '💵 تم تسجيل الحركة ومزامنتها');
      }
    } finally {
      setSubmittingCash(false);
    }
  };

  const handleDeleteCashflow = async (item: QatCashflow) => {
    setErrorMsg(null);
    const res = await pushEntity('cashflow', item, activeSlug, branchId, 'delete');
    await refreshLocalState();
    if (!res.ok && res.error) setErrorMsg(res.error);
    else showToast('🗑️ تم حذف الحركة');
  };

  const handleExportJSON = async () => {
    setErrorMsg(null);
    const res = await exportToJSON(activeSlug, branchId);
    if (!res.ok || !res.data) {
      setErrorMsg(res.error || 'فشل تصدير JSON');
      return;
    }
    triggerDownload(`qat-companion-${activeSlug}.json`, res.data, 'application/json;charset=utf-8');
    showToast('📦 تم تنزيل ملف JSON');
  };

  const handleExportAllCsv = async () => {
    setErrorMsg(null);
    const res = await exportToCSV(activeSlug, branchId);
    if (!res.ok || !res.data) {
      setErrorMsg(res.error || 'فشل تصدير CSV');
      return;
    }
    triggerDownload(`qat-alarms-${activeSlug}.csv`, res.data.alarms, 'text/csv;charset=utf-8');
    setTimeout(() => {
      triggerDownload(`qat-appointments-${activeSlug}.csv`, res.data!.appointments, 'text/csv;charset=utf-8');
    }, 150);
    setTimeout(() => {
      triggerDownload(`qat-cashflow-${activeSlug}.csv`, res.data!.cashflow, 'text/csv;charset=utf-8');
    }, 300);
    showToast('📊 تم تنزيل 3 ملفات CSV بترميز UTF-8 BOM');
  };

  const handleImportJSON = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    try {
      const text = await file.text();
      const res = await importFromJSON(text, activeSlug, branchId);
      await refreshLocalState();
      if (!res.ok && res.error) {
        setErrorMsg(res.error);
      } else {
        showToast(`✅ تم استيراد ${res.data?.importedCount || 0} سجل بنجاح`);
      }
    } catch (err: any) {
      setErrorMsg(`فشل قراءة الملف: ${err?.message || 'خطأ غير معروف'}`);
    }
  };

  const buildAppointmentShareText = (appt: QatAppointment) =>
    `تذكير موعد (${appt.subject}) مع ${appt.party} بتاريخ ${appt.appt_date} الساعة ${appt.appt_time}`;

  return (
    <div
      className="p-4 sm:p-6 pb-24 max-w-7xl mx-auto space-y-5 font-['Cairo','Tajawal',sans-serif] text-slate-100"
      dir="rtl"
    >
      <style>{`
        @keyframes medoQatAlarmPulse {
          0%, 100% { background-color: rgba(127, 29, 29, 0.88); }
          50% { background-color: rgba(180, 83, 9, 0.92); }
        }
        .medo-alarm-pulse-bg {
          animation: medoQatAlarmPulse 1.1s ease-in-out infinite;
        }
      `}</style>

      {/* Top Header & Export/Sync Controls */}
      <div className="bg-[#112240] border border-[#C9A227]/35 rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            {onBack && (
              <button
                type="button"
                onClick={() => onBack()}
                className="min-h-[40px] px-3 rounded-xl bg-[#0A192F] border border-[#1E3A5F] text-slate-200 hover:border-[#C9A227]/60 text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                ← رجوع للمزرعة
              </button>
            )}
            <h1 className="text-lg sm:text-xl font-black text-[#C9A227] flex items-center gap-2">
              <AlarmClock className="w-5 h-5 shrink-0" />
              <span>المنبّه والتقويم اليمني والمواعيد</span>
            </h1>
            {!isOnline && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-950/80 border border-amber-500/50 text-amber-200 text-xs font-bold">
                <WifiOff className="w-3.5 h-3.5" />
                <span>غير متصل — يُحفظ محلياً</span>
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400">
            منظومة المزارع اليومية • {activeSlug}
            {pendingQueueCount > 0 ? ` • ${pendingQueueCount} عناصر بانتظار المزامنة` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void syncAll(false)}
            disabled={syncing}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#C9A227] text-[#0A192F] hover:bg-amber-400 font-black text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
            <span>{syncing ? 'جاري المزامنة...' : '↻ مزامنة'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleExportJSON()}
            className="min-h-[40px] px-3 py-2 rounded-xl bg-[#0A192F] border border-[#1E3A5F] hover:border-[#C9A227]/60 text-slate-100 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-[#C9A227]" />
            <span>تصدير JSON</span>
          </button>

          <button
            type="button"
            onClick={() => void handleExportAllCsv()}
            className="min-h-[40px] px-3 py-2 rounded-xl bg-[#0A192F] border border-[#1E3A5F] hover:border-[#C9A227]/60 text-slate-100 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            <span>تصدير 3 CSV</span>
          </button>

          <button
            type="button"
            onClick={() => jsonInputRef.current?.click()}
            className="min-h-[40px] px-3 py-2 rounded-xl bg-[#0A192F] border border-[#1E3A5F] hover:border-[#C9A227]/60 text-slate-100 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5 text-sky-400" />
            <span>استيراد JSON</span>
          </button>
          <input
            ref={jsonInputRef}
            type="file"
            accept="application/json,.json"
            onChange={(e) => void handleImportJSON(e)}
            className="hidden"
          />
        </div>
      </div>

      {/* Explicit Error & Toast Banners (No Silent Failure) */}
      {errorMsg && (
        <div
          role="alert"
          className="bg-rose-950/80 border border-rose-500/60 text-rose-200 px-4 py-3 rounded-xl text-xs font-bold flex items-center justify-between gap-3"
        >
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="px-2 py-1 rounded bg-rose-900/60 text-white text-xs cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      )}

      {toastMsg && (
        <div
          role="status"
          className="bg-emerald-950/80 border border-emerald-500/50 text-emerald-200 px-4 py-2.5 rounded-xl text-xs font-bold"
        >
          {toastMsg}
        </div>
      )}

      {/* Main 3 Tabs */}
      <div className="flex overflow-x-auto overscroll-x-contain touch-pan-x gap-2 bg-[#112240] p-1.5 rounded-2xl border border-[#1E3A5F]">
        <button
          type="button"
          onClick={() => setActiveTab('clock')}
          className={`min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-black transition cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-2 ${
            activeTab === 'clock'
              ? 'bg-[#C9A227] text-[#0A192F]'
              : 'text-slate-300 hover:bg-[#172A45]'
          }`}
        >
          <span>⏰</span>
          <span>الساعة والمنبّه</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('calendar')}
          className={`min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-black transition cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-2 ${
            activeTab === 'calendar'
              ? 'bg-[#C9A227] text-[#0A192F]'
              : 'text-slate-300 hover:bg-[#172A45]'
          }`}
        >
          <span>🌾</span>
          <span>التقويم اليمني الزراعي</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('personal')}
          className={`min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-black transition cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-2 ${
            activeTab === 'personal'
              ? 'bg-[#C9A227] text-[#0A192F]'
              : 'text-slate-300 hover:bg-[#172A45]'
          }`}
        >
          <span>📅</span>
          <span>المواعيد والمصاريف الشخصية</span>
        </button>
      </div>

      {/* TAB 1: CLOCK & ALARMS */}
      {activeTab === 'clock' && (
        <div className="space-y-5">
          {/* Live Clock & Dates + Audio Tester */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 bg-[#112240] border border-[#C9A227]/35 rounded-2xl p-6 flex flex-col justify-between space-y-4">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                <span>التوقيت المحلي الحي</span>
                <span className="font-bold text-[#C9A227]">النجم الحالي: {currentStar.name}</span>
              </div>
              <div className="flex items-baseline gap-3 font-mono tabular-nums" dir="ltr">
                <span className="text-4xl sm:text-6xl font-black text-white tracking-tight">
                  {clockParts.hhmm}
                </span>
                <span className="text-2xl sm:text-3xl font-bold text-[#C9A227]">
                  :{clockParts.seconds}
                </span>
                <span className="text-lg sm:text-xl font-black text-emerald-300">
                  {clockParts.period}
                </span>
              </div>
              <div className="border-t border-[#1E3A5F] pt-3 space-y-1 text-xs sm:text-sm">
                <div className="font-bold text-slate-100">{gregorianStr}</div>
                <div className="text-[#C9A227] font-semibold">{hijriStr}</div>
              </div>
            </div>

            <div className="lg:col-span-5 bg-[#112240] border border-[#1E3A5F] rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-black text-white flex items-center gap-2">
                  <Volume2 className="w-4 h-4 text-[#C9A227]" />
                  <span>مشغّل التنبيه الصوتي</span>
                </h2>
                <span className="text-xs font-mono tabular-nums text-slate-400">{testVolume}%</span>
              </div>

              <div className="space-y-2">
                <label className="text-xs text-slate-300 font-bold block">نوع النغمة</label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'bell', label: '🔔 جرس' },
                      { id: 'siren', label: '🚨 صفارة' },
                      { id: 'beep', label: '📟 رنين' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTestTone(item.id)}
                      className={`min-h-[40px] rounded-xl text-xs font-bold border cursor-pointer ${
                        testTone === item.id
                          ? 'bg-[#C9A227] text-[#0A192F] border-[#C9A227]'
                          : 'bg-[#0A192F] text-slate-300 border-[#1E3A5F]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="qat-test-volume" className="text-xs text-slate-300 font-bold block">
                  مستوى الصوت
                </label>
                <input
                  id="qat-test-volume"
                  type="range"
                  min={10}
                  max={100}
                  value={testVolume}
                  onChange={(e) => setTestVolume(Number(e.target.value))}
                  className="w-full accent-[#C9A227]"
                />
              </div>

              <button
                type="button"
                onClick={() => playToneBurst(testTone, testVolume)}
                className="w-full min-h-[42px] rounded-xl bg-[#172A45] hover:bg-[#1E3A5F] border border-[#C9A227]/50 text-[#C9A227] font-black text-xs cursor-pointer flex items-center justify-center gap-2"
              >
                <Bell className="w-4 h-4" />
                <span>تجربة الصوت</span>
              </button>
            </div>
          </div>

          {/* Add Alarm Form */}
          <form
            onSubmit={(e) => void handleAddAlarm(e)}
            className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-5 space-y-4"
          >
            <h2 className="text-sm font-black text-[#C9A227]">إضافة منبّه جديد</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div>
                <label className="text-xs text-slate-300 font-bold block mb-1">الوقت</label>
                <input
                  type="time"
                  value={alarmTime}
                  onChange={(e) => setAlarmTime(e.target.value)}
                  required
                  className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-xl px-3 py-2 text-sm font-mono tabular-nums text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs text-slate-300 font-bold block mb-1">عنوان المنبّه</label>
                <input
                  type="text"
                  value={alarmLabel}
                  onChange={(e) => setAlarmLabel(e.target.value)}
                  placeholder="مثال: تشغيل بئر الري / موعد السوق"
                  className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-xl px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="text-xs text-slate-300 font-bold block mb-1">النغمة</label>
                <select
                  value={alarmTone}
                  onChange={(e) => setAlarmTone(e.target.value as AlarmTone)}
                  className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-xl px-3 py-2 text-sm text-white"
                >
                  <option value="bell">جرس</option>
                  <option value="siren">صفارة</option>
                  <option value="beep">رنين</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-300 font-bold block mb-1">التكرار</label>
                <select
                  value={alarmRepeat}
                  onChange={(e) => setAlarmRepeat(e.target.value as AlarmRepeatMode)}
                  className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-xl px-3 py-2 text-sm text-white"
                >
                  <option value="daily">يومي</option>
                  <option value="once">مرة واحدة</option>
                  <option value="weekdays">أيام العمل</option>
                  <option value="weekly">أسبوعي</option>
                </select>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-3 text-xs text-slate-300">
                <span>مستوى الصوت:</span>
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={alarmVolume}
                  onChange={(e) => setAlarmVolume(Number(e.target.value))}
                  className="accent-[#C9A227]"
                />
                <span className="font-mono tabular-nums">{alarmVolume}%</span>
              </div>
              <button
                type="submit"
                disabled={submittingAlarm}
                className="min-h-[42px] px-6 py-2 rounded-xl bg-[#C9A227] hover:bg-amber-400 text-[#0A192F] font-black text-xs cursor-pointer disabled:opacity-60"
              >
                {submittingAlarm ? 'جاري الحفظ...' : '+ حفظ المنبّه'}
              </button>
            </div>
          </form>

          {/* Alarms List */}
          <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black text-white">قائمة المنبّهات</h2>
              <span className="text-xs font-mono tabular-nums text-slate-400">
                {alarms.length} منبّه
              </span>
            </div>

            {loadingData ? (
              <div className="py-8 text-center text-xs text-slate-400">جاري تحميل المنبّهات...</div>
            ) : alarms.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400 border border-dashed border-[#1E3A5F] rounded-xl">
                لا توجد منبّهات مسجلة بعد — أضف منبّهك الأول أعلاه.
              </div>
            ) : (
              <div className="divide-y divide-[#1E3A5F]">
                {alarms.map((alarm) => (
                  <div
                    key={alarm.id}
                    className="py-3 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-3">
                        <span className="text-xl font-black font-mono tabular-nums text-[#C9A227]" dir="ltr">
                          {alarm.time_hhmm}
                        </span>
                        <span className="text-sm font-bold text-white">{alarm.label}</span>
                      </div>
                      <div className="text-xs text-slate-400 flex items-center gap-2">
                        <span>النغمة: {alarm.tone}</span>
                        <span aria-hidden="true">·</span>
                        <span>التكرار: {alarm.repeat_mode}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">الصوت {alarm.volume}%</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleToggleAlarm(alarm)}
                        className={`min-h-[38px] px-3.5 rounded-xl text-xs font-black cursor-pointer border ${
                          alarm.enabled
                            ? 'bg-emerald-950/70 border-emerald-500/50 text-emerald-300'
                            : 'bg-[#0A192F] border-[#1E3A5F] text-slate-400'
                        }`}
                      >
                        {alarm.enabled ? 'مفعّل' : 'متوقف'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setRingingAlarm(alarm)}
                        className="min-h-[38px] px-3 rounded-xl bg-[#172A45] border border-[#1E3A5F] text-slate-200 hover:border-[#C9A227]/50 text-xs font-bold cursor-pointer"
                      >
                        معاينة الرنين
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteAlarm(alarm)}
                        aria-label="حذف المنبّه"
                        className="min-h-[38px] px-3 rounded-xl bg-rose-950/50 border border-rose-500/40 text-rose-300 hover:bg-rose-900/60 text-xs font-bold cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: YEMENI AGRICULTURAL CALENDAR */}
      {activeTab === 'calendar' && (
        <div className="space-y-5">
          {/* Active Star Hero & Qat Advice Toggle */}
          <div className="bg-[#112240] border border-[#C9A227]/50 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs text-slate-400 font-bold">
                  النجم اليماني الحالي حسب تاريخ اليوم ({gregorianStr})
                </div>
                <h2 className="text-2xl font-black text-[#C9A227] flex items-center gap-2">
                  <Sparkles className="w-5 h-5" />
                  <span>
                    نجم {currentStar.name} — {currentStar.season}
                  </span>
                </h2>
                <div className="text-xs text-slate-300 font-semibold">
                  {currentStar.dateRangeAr} · حالة القات: {currentStar.qatStatus}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowQatPlantingPanel((prev) => !prev)}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#C9A227] hover:bg-amber-400 text-[#0A192F] font-black text-xs sm:text-sm cursor-pointer inline-flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <Sprout className="w-4 h-4" />
                <span>🪴 زراعة قات الآن؟</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[#1E3A5F] text-xs sm:text-sm">
              <div>
                <div className="text-slate-400 font-bold mb-1">حالة الطقس والمناخ</div>
                <p className="text-slate-100 leading-relaxed">{currentStar.weather}</p>
              </div>
              <div>
                <div className="text-slate-400 font-bold mb-1">التوصية الزراعية العامة</div>
                <p className="text-slate-100 leading-relaxed">{currentStar.agriAdvice}</p>
              </div>
            </div>

            {showQatPlantingPanel && (
              <div className="bg-[#0A192F] border border-emerald-500/45 rounded-xl p-4 space-y-1.5">
                <div className="text-xs font-black text-emerald-300">
                  توصية زراعة ورعاية القات في نجم «{currentStar.name}» ({currentStar.qatStatus})
                </div>
                <p className="text-xs sm:text-sm text-slate-100 leading-relaxed">
                  {currentStar.qatAdvice}
                </p>
              </div>
            )}
          </div>

          {/* Search Input (250ms debounce) */}
          <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={starQuery}
                onChange={(e) => setStarQuery(e.target.value)}
                placeholder="ابحث باسم النجم، الفصل، الطقس، أو التوصية الزراعية..."
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-xl pr-10 pl-4 py-2.5 text-sm text-white"
              />
            </div>
            <div className="text-xs font-mono tabular-nums text-slate-400 whitespace-nowrap">
              عرض {filteredStars.length} من {YEMENI_STARS.length} نجماً
            </div>
          </div>

          {/* 28 Yemeni Stars Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredStars.map((star) => {
              const isCurrent = star.order === currentStar.order;
              return (
                <article
                  key={star.order}
                  className={`rounded-2xl p-4 space-y-2.5 border ${
                    isCurrent
                      ? 'bg-[#172A45] border-[#C9A227]'
                      : 'bg-[#112240] border-[#1E3A5F]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-black text-white">
                        {star.order}. {star.name}
                      </h3>
                      <div className="text-xs text-[#C9A227] font-semibold">
                        {star.season} · {star.dateRangeAr}
                      </div>
                    </div>
                    {isCurrent && (
                      <span className="text-xs font-black text-emerald-300 whitespace-nowrap">
                        النجم الحالي
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-300 leading-relaxed">
                    <span className="text-slate-400 font-bold">الطقس: </span>
                    {star.weather}
                  </div>
                  <div className="text-xs text-slate-200 leading-relaxed pt-1 border-t border-[#1E3A5F]/70">
                    <span className="text-[#C9A227] font-bold">التوصية: </span>
                    {star.agriAdvice}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: PERSONAL APPOINTMENTS & CASHFLOW */}
      {activeTab === 'personal' && (
        <div className="space-y-5">
          {/* Sub-tabs */}
          <div className="flex items-center gap-2 bg-[#112240] p-1.5 rounded-xl border border-[#1E3A5F] w-fit">
            <button
              type="button"
              onClick={() => setPersonalTab('appointments')}
              className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-black cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                personalTab === 'appointments'
                  ? 'bg-[#C9A227] text-[#0A192F]'
                  : 'text-slate-300 hover:bg-[#172A45]'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>المواعيد ({appointments.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setPersonalTab('cashflow')}
              className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-black cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                personalTab === 'cashflow'
                  ? 'bg-[#C9A227] text-[#0A192F]'
                  : 'text-slate-300 hover:bg-[#172A45]'
              }`}
            >
              <Wallet className="w-3.5 h-3.5" />
              <span>المصاريف الشخصية ({cashflow.length})</span>
            </button>
          </div>

          {personalTab === 'appointments' && (
            <div className="space-y-5">
              <form
                onSubmit={(e) => void handleAddAppointment(e)}
                className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-5 space-y-4"
              >
                <h2 className="text-sm font-black text-[#C9A227]">إضافة موعد جديد</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs text-slate-300 font-bold block mb-1">الطرف *</label>
                    <input
                      type="text"
                      value={apptParty}
                      onChange={(e) => setApptParty(e.target.value)}
                      required
                      placeholder="اسم التاجر / العامل / الجهة"
                      className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-xl px-3 py-2 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-300 font-bold block mb-1">الصفة</label>
                    <select
                      value={apptPartyType}
                      onChange={(e) => setApptPartyType(e.target.value as AppointmentPartyType)}
                      className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-xl px-3 py-2 text-sm text-white"
                    >
                      <option value="تاجر">تاجر</option>
                      <option value="عامل">عامل</option>
                      <option value="مورد">مورد</option>
                      <option value="شخصي">شخصي</option>
                      <option value="أخرى">أخرى</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-slate-300 font-bold block mb-1">رقم الهاتف (اليمن)</label>
                    <input
                      type="tel"
                      value={apptPhone}
                      onChange={(e) => setApptPhone(e.target.value)}
                      placeholder="77XXXXXXX"
                      dir="ltr"
                      className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-xl px-3 py-2 text-sm font-mono text-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-300 font-bold block mb-1">التاريخ</label>
                    <input
                      type="date"
                      value={apptDate}
                      onChange={(e) => setApptDate(e.target.value)}
                      required
                      className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-xl px-3 py-2 text-sm font-mono tabular-nums text-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-300 font-bold block mb-1">الوقت</label>
                    <input
                      type="time"
                      value={apptTime}
                      onChange={(e) => setApptTime(e.target.value)}
                      required
                      className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-xl px-3 py-2 text-sm font-mono tabular-nums text-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-300 font-bold block mb-1">الموضوع *</label>
                    <input
                      type="text"
                      value={apptSubject}
                      onChange={(e) => setApptSubject(e.target.value)}
                      required
                      placeholder="تسليم قطفة / توريد ماء / تسوية"
                      className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-xl px-3 py-2 text-sm text-white"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={submittingAppt}
                    className="min-h-[42px] px-6 py-2 rounded-xl bg-[#C9A227] hover:bg-amber-400 text-[#0A192F] font-black text-xs cursor-pointer disabled:opacity-60"
                  >
                    {submittingAppt ? 'جاري الحفظ...' : '+ حفظ الموعد'}
                  </button>
                </div>
              </form>

              <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-5 space-y-3">
                <h2 className="text-sm font-black text-white">المواعيد المسجلة</h2>
                {appointments.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400 border border-dashed border-[#1E3A5F] rounded-xl">
                    لا توجد مواعيد مسجلة بعد.
                  </div>
                ) : (
                  <div className="divide-y divide-[#1E3A5F]">
                    {appointments.map((appt) => {
                      const shareText = encodeURIComponent(buildAppointmentShareText(appt));
                      const phoneClean = normalizeYemeniPhone(appt.phone);
                      return (
                        <div
                          key={appt.id}
                          className="py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                        >
                          <div className="space-y-1">
                            <div className="text-sm font-black text-white">
                              {appt.subject} — <span className="text-[#C9A227]">{appt.party}</span>
                            </div>
                            <div className="text-xs text-slate-400 flex flex-wrap items-center gap-2 tabular-nums">
                              <span>{appt.party_type}</span>
                              <span aria-hidden="true">·</span>
                              <span dir="ltr">{appt.appt_date} {appt.appt_time}</span>
                              {phoneClean && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span dir="ltr" className="font-mono">{phoneClean}</span>
                                </>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void handleCreateAlarmFromAppointment(appt)}
                              className="min-h-[36px] px-3 rounded-lg bg-[#C9A227] text-[#0A192F] font-black text-xs cursor-pointer whitespace-nowrap"
                            >
                              ⏰ ضبط منبّه
                            </button>

                            <a
                              href={
                                phoneClean
                                  ? `https://wa.me/${phoneClean}?text=${shareText}`
                                  : `https://wa.me/?text=${shareText}`
                              }
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[36px] px-3 rounded-lg bg-emerald-950/70 border border-emerald-500/40 text-emerald-300 text-xs font-bold inline-flex items-center whitespace-nowrap"
                            >
                              واتساب
                            </a>

                            <a
                              href={`https://t.me/share/url?url=${encodeURIComponent('https://medo-erp-cloud.vercel.app')}&text=${shareText}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[36px] px-3 rounded-lg bg-sky-950/70 border border-sky-500/40 text-sky-300 text-xs font-bold inline-flex items-center whitespace-nowrap"
                            >
                              تيليجرام
                            </a>

                            <a
                              href={`sms:${phoneClean || ''}?body=${shareText}`}
                              className="min-h-[36px] px-3 rounded-lg bg-[#0A192F] border border-[#1E3A5F] text-slate-200 text-xs font-bold inline-flex items-center whitespace-nowrap"
                            >
                              SMS
                            </a>

                            <button
                              type="button"
                              onClick={() => void handleCopyAppointment(appt)}
                              className="min-h-[36px] px-3 rounded-lg bg-[#0A192F] border border-[#1E3A5F] text-slate-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                            >
                              <Copy className="w-3.5 h-3.5" />
                              <span>نسخ</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => void handleDeleteAppointment(appt)}
                              aria-label="حذف الموعد"
                              className="min-h-[36px] px-2.5 rounded-lg bg-rose-950/50 border border-rose-500/40 text-rose-300 text-xs cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {personalTab === 'cashflow' && (
            <div className="space-y-5">
              {/* Summary KPIs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-[#112240] border border-emerald-500/40 rounded-2xl p-4">
                  <div className="text-xs text-slate-400 mb-1">إجمالي الدخل</div>
                  <div className="text-2xl font-black font-mono tabular-nums text-emerald-300">
                    {cashTotals.income.toLocaleString()}
                  </div>
                </div>
                <div className="bg-[#112240] border border-rose-500/40 rounded-2xl p-4">
                  <div className="text-xs text-slate-400 mb-1">إجمالي المصروف</div>
                  <div className="text-2xl font-black font-mono tabular-nums text-rose-300">
                    {cashTotals.expense.toLocaleString()}
                  </div>
                </div>
                <div className="bg-[#112240] border border-[#C9A227]/50 rounded-2xl p-4">
                  <div className="text-xs text-slate-400 mb-1">الصافي</div>
                  <div className="text-2xl font-black font-mono tabular-nums text-[#C9A227]">
                    {cashTotals.net.toLocaleString()}
                  </div>
                </div>
              </div>

              {/* Add Cashflow Form */}
              <form
                onSubmit={(e) => void handleAddCashflow(e)}
                className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-5 space-y-4"
              >
                <h2 className="text-sm font-black text-[#C9A227]">تسجيل دخل أو مصروف شخصي</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="text-xs text-slate-300 font-bold block mb-1">النوع</label>
                    <select
                      value={txType}
                      onChange={(e) => setTxType(e.target.value as CashflowTxType)}
                      className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-xl px-3 py-2 text-sm text-white"
                    >
                      <option value="expense">مصروف</option>
                      <option value="income">دخل</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-slate-300 font-bold block mb-1">التصنيف</label>
                    <input
                      type="text"
                      value={txCategory}
                      onChange={(e) => setTxCategory(e.target.value)}
                      placeholder="شخصي / وقود / مصروف بيت"
                      className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-xl px-3 py-2 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-300 font-bold block mb-1">المبلغ *</label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      required
                      value={txAmount}
                      onChange={(e) => setTxAmount(e.target.value)}
                      className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-xl px-3 py-2 text-sm font-mono tabular-nums text-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-300 font-bold block mb-1">العملة</label>
                    <select
                      value={txCurrency}
                      onChange={(e) => setTxCurrency(e.target.value as CashflowCurrency)}
                      className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-xl px-3 py-2 text-sm text-white"
                    >
                      <option value="YER">YER (ر.ي)</option>
                      <option value="SAR">SAR (ر.س)</option>
                      <option value="USD">USD ($)</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-slate-300 font-bold block mb-1">التاريخ</label>
                    <input
                      type="date"
                      value={txDate}
                      onChange={(e) => setTxDate(e.target.value)}
                      required
                      className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-xl px-3 py-2 text-sm font-mono tabular-nums text-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-300 font-bold block mb-1">الوقت</label>
                    <input
                      type="time"
                      value={txTime}
                      onChange={(e) => setTxTime(e.target.value)}
                      required
                      className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-xl px-3 py-2 text-sm font-mono tabular-nums text-white"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-xs text-slate-300 font-bold block mb-1">الوصف</label>
                    <input
                      type="text"
                      value={txDesc}
                      onChange={(e) => setTxDesc(e.target.value)}
                      placeholder="تفاصيل مختصرة للحركة"
                      className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-xl px-3 py-2 text-sm text-white"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={submittingCash}
                    className="min-h-[42px] px-6 py-2 rounded-xl bg-[#C9A227] hover:bg-amber-400 text-[#0A192F] font-black text-xs cursor-pointer disabled:opacity-60"
                  >
                    {submittingCash ? 'جاري الحفظ...' : '+ حفظ الحركة'}
                  </button>
                </div>
              </form>

              {/* Cashflow List + Filter */}
              <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-sm font-black text-white">سجل المصاريف والدخل</h2>
                  <div className="flex items-center gap-1.5">
                    {(
                      [
                        { id: 'all', label: 'الكل' },
                        { id: 'income', label: 'دخل' },
                        { id: 'expense', label: 'مصروف' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setCashFilter(f.id)}
                        className={`min-h-[34px] px-3 rounded-lg text-xs font-bold cursor-pointer ${
                          cashFilter === f.id
                            ? 'bg-[#C9A227] text-[#0A192F]'
                            : 'bg-[#0A192F] text-slate-300 border border-[#1E3A5F]'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredCashflow.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400 border border-dashed border-[#1E3A5F] rounded-xl">
                    لا توجد حركات مطابقة للفلتر.
                  </div>
                ) : (
                  <div className="divide-y divide-[#1E3A5F]">
                    {filteredCashflow.map((item) => (
                      <div
                        key={item.id}
                        className="py-3 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="space-y-0.5">
                          <div className="text-sm font-bold text-white">
                            {item.category} — {item.description}
                          </div>
                          <div className="text-xs text-slate-400 tabular-nums" dir="ltr">
                            {item.tx_date} {item.tx_time}
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span
                            className={`text-sm font-black font-mono tabular-nums ${
                              item.tx_type === 'income' ? 'text-emerald-300' : 'text-rose-300'
                            }`}
                          >
                            {item.tx_type === 'income' ? '+' : '-'}
                            {Number(item.amount).toLocaleString()} {item.currency}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleDeleteCashflow(item)}
                            aria-label="حذف الحركة"
                            className="min-h-[34px] px-2.5 rounded-lg bg-rose-950/50 border border-rose-500/40 text-rose-300 text-xs cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Ringing Alarm Modal (strict conditional + aria-modal + body overflow/touchAction cleanup) */}
      {ringingAlarm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="qat-alarm-ring-title"
          className="fixed inset-0 z-[120] medo-alarm-pulse-bg flex items-center justify-center p-4 overflow-y-auto overscroll-contain"
        >
          <div className="bg-[#0A192F] border-2 border-[#C9A227] rounded-3xl w-full max-w-md p-6 text-center space-y-5 shadow-2xl">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-[#C9A227]/20 border border-[#C9A227] flex items-center justify-center text-[#C9A227]">
              <AlarmClock className="w-9 h-9" />
            </div>
            <div className="space-y-1">
              <div className="text-4xl font-black font-mono tabular-nums text-white" dir="ltr">
                {ringingAlarm.time_hhmm}
              </div>
              <h2 id="qat-alarm-ring-title" className="text-xl font-black text-[#C9A227]">
                {ringingAlarm.label}
              </h2>
              <p className="text-xs text-slate-300">تنبيه مجدول — نظام مزارع القات</p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => handleSnoozeRinging()}
                className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#112240] border border-[#C9A227]/60 text-[#C9A227] font-black text-sm cursor-pointer"
              >
                غفوة 5 دقائق
              </button>
              <button
                type="button"
                onClick={() => handleDismissRinging()}
                className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#C9A227] text-[#0A192F] font-black text-sm cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default QatCompanionView;
