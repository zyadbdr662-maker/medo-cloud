import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppointmentChannel,
  CashflowEntryType,
  CompanionSoundType,
  QatAlarm,
  QatAppointment,
  QatCashflow,
  createCompanionUuid,
  deleteQatAlarm,
  deleteQatAppointment,
  deleteQatCashflow,
  exportCompanionCsvs,
  exportCompanionJson,
  flushCompanionQueue,
  loadCompanionBundle,
  normalizeYemeniPhone,
  saveQatAlarm,
  saveQatAppointment,
  saveQatCashflow,
} from '../../services/qatCompanionService';
import {
  clampAlarmVolume,
  validateQatNumericFields,
} from '../../utils/qatNumericGuard';

export interface QatCompanionViewProps {
  activeSlug: string;
  branchId?: string;
  onBack?: () => void;
}

type CompanionTab = 'clock' | 'calendar' | 'planner';

interface YemeniStar {
  order: number;
  name: string;
  season: 'الشتاء' | 'الربيع' | 'الصيف' | 'الخريف';
  approxRange: string;
  qatSuitable: boolean;
  qatAdvice: string;
  farmAdvice: string;
}

const YEMENI_STARS: YemeniStar[] = [
  { order: 1, name: 'الإكليل', season: 'الخريف', approxRange: '7 ديسمبر – 19 ديسمبر', qatSuitable: false, qatAdvice: 'تجهيز الأرض وتقليم خفيف فقط', farmAdvice: 'بداية البرد؛ قلّل الري مساءً واحمِ الشتلات من الصقيع.' },
  { order: 2, name: 'القلب', season: 'الشتاء', approxRange: '20 ديسمبر – 1 يناير', qatSuitable: false, qatAdvice: 'غير مناسب للشتل الجديد (برد قارس)', farmAdvice: 'ذروة البرودة؛ استخدم التدخين الوقائي والسماد العضوي المتحلل.' },
  { order: 3, name: 'الشولة', season: 'الشتاء', approxRange: '2 يناير – 14 يناير', qatSuitable: false, qatAdvice: 'انتظر اعتدال الطقس قبل الزراعة', farmAdvice: 'متابعة حراسة المزرعة وصيانة شبكات الري والبرك.' },
  { order: 4, name: 'النعائم', season: 'الشتاء', approxRange: '15 يناير – 27 يناير', qatSuitable: false, qatAdvice: 'تهيئة الأحواض للغرس القادم', farmAdvice: 'حرث التربة وتشميسها وإزالة الحشائش الضارة.' },
  { order: 5, name: 'البلدة', season: 'الشتاء', approxRange: '28 يناير – 9 فبراير', qatSuitable: true, qatAdvice: 'بداية مناسبة لغرس الفسائل في المناطق الدافئة', farmAdvice: 'تسميد عضوي متوازن مع رية خفيفة صباحية.' },
  { order: 6, name: 'سعد الذابح', season: 'الشتاء', approxRange: '10 فبراير – 22 فبراير', qatSuitable: true, qatAdvice: 'مناسب للزراعة والتطعيم المبكر', farmAdvice: 'الري المنتظم والوقاية من آفات البراعم المبكرة.' },
  { order: 7, name: 'سعد بلع', season: 'الشتاء', approxRange: '23 فبراير – 7 مارس', qatSuitable: true, qatAdvice: 'جيد لغرس القات وتجديد الخلعة', farmAdvice: 'تنظيف القنوات ومراقبة رطوبة الجذور.' },
  { order: 8, name: 'سعد السعود', season: 'الربيع', approxRange: '8 مارس – 20 مارس', qatSuitable: true, qatAdvice: 'ممتاز لغرس القات ونمو البراعم', farmAdvice: 'تدفّق العصارة؛ وقت مثالي للتسميد الآزوتي المعتدل.' },
  { order: 9, name: 'سعد الأخبية', season: 'الربيع', approxRange: '21 مارس – 2 أبريل', qatSuitable: true, qatAdvice: 'نمو سريع وفرص نجاح عالية للشتلات', farmAdvice: 'مراقبة الحشرات القارضة والرش الوقائي الآمن.' },
  { order: 10, name: 'الفرغ المقدم', season: 'الربيع', approxRange: '3 أبريل – 15 أبريل', qatSuitable: true, qatAdvice: 'أفضل فترات الغرس الربيعي', farmAdvice: 'الاستفادة من أمطار السبق وتنظيم تصريف السيول.' },
  { order: 11, name: 'الفرغ المؤخر', season: 'الربيع', approxRange: '16 أبريل – 28 أبريل', qatSuitable: true, qatAdvice: 'مناسب جداً للزراعة والقطف المتوازن', farmAdvice: 'العناية بالتربة المحيطة بالساق وتخفيف الأعشاب.' },
  { order: 12, name: 'الرشاء', season: 'الربيع', approxRange: '29 أبريل – 11 مايو', qatSuitable: true, qatAdvice: 'جيد لمتابعة الرعاية وتكثيف النمو', farmAdvice: 'انتظام الري وتفقد خراطيم التنقيط.' },
  { order: 13, name: 'الشرطين', season: 'الربيع', approxRange: '12 مايو – 24 مايو', qatSuitable: true, qatAdvice: 'مناسب في المرتفعات المعتدلة', farmAdvice: 'تجهيز المخازن والعمال لمواسم القطف الصيفية.' },
  { order: 14, name: 'البطين', season: 'الصيف', approxRange: '25 مايو – 6 يونيو', qatSuitable: false, qatAdvice: 'تجنب الغرس في المناطق الحارة', farmAdvice: 'زيادة كفاءة الري فجراً وتظليل الشتلات الصغيرة.' },
  { order: 15, name: 'الثريا', season: 'الصيف', approxRange: '7 يونيو – 19 يونيو', qatSuitable: false, qatAdvice: 'موسم إنتاج وعناية لا غرس جديد', farmAdvice: 'تجنب الرش وقت الظهيرة وتأمين مياه الآبار.' },
  { order: 16, name: 'الدبران', season: 'الصيف', approxRange: '20 يونيو – 2 يوليو', qatSuitable: false, qatAdvice: 'شدة الحر — حافظ على الرطوبة فقط', farmAdvice: 'فحص مضخات الديزل والطاقة الشمسية باستمرار.' },
  { order: 17, name: 'الهقعة', season: 'الصيف', approxRange: '3 يوليو – 15 يوليو', qatSuitable: false, qatAdvice: 'تأجيل الغرس حتى أمطار الخريف', farmAdvice: 'مراقبة العناكب والبياض الدقيقي في الحرارة العالية.' },
  { order: 18, name: 'الهنعة', season: 'الصيف', approxRange: '16 يوليو – 28 يوليو', qatSuitable: true, qatAdvice: 'مناسب مع تباشير أمطار الصيف', farmAdvice: 'جني القطفات الجيدة وفرز الدرجات بدقة.' },
  { order: 19, name: 'الذراع', season: 'الصيف', approxRange: '29 يوليو – 10 أغسطس', qatSuitable: true, qatAdvice: 'موسم غيث ممتاز لتنشيط الأشجار', farmAdvice: 'تصريف المياه الزائدة لمنع تعفن الجذور.' },
  { order: 20, name: 'النثرة', season: 'الصيف', approxRange: '11 أغسطس – 23 أغسطس', qatSuitable: true, qatAdvice: 'جيد جداً للزراعة والخلعة', farmAdvice: 'تقوية الحواجز الترابية والاستفادة من السيول.' },
  { order: 21, name: 'الطرف', season: 'الخريف', approxRange: '24 أغسطس – 5 سبتمبر', qatSuitable: true, qatAdvice: 'ممتاز لغرس الشتلات الجديدة', farmAdvice: 'اعتدال الجو يساعد على تجذير الفسائل بسرعة.' },
  { order: 22, name: 'الجبهة', season: 'الخريف', approxRange: '6 سبتمبر – 19 سبتمبر', qatSuitable: true, qatAdvice: 'أفضل نجوم الغرس الخريفي للقات', farmAdvice: 'تسميد متكامل ومكافحة ديدان الأوراق.' },
  { order: 23, name: 'الزبرة', season: 'الخريف', approxRange: '20 سبتمبر – 2 أكتوبر', qatSuitable: true, qatAdvice: 'مناسب جداً للزراعة والتسميد', farmAdvice: 'متابعة التوريد والبيع المحلي والتصدير.' },
  { order: 24, name: 'الصرفة', season: 'الخريف', approxRange: '3 أكتوبر – 15 أكتوبر', qatSuitable: true, qatAdvice: 'مناسب لغرس المناطق الدافئة والمعتدلة', farmAdvice: 'انصراف الحر؛ تنظيم جدول الري الأسبوعي.' },
  { order: 25, name: 'العواء', season: 'الخريف', approxRange: '16 أكتوبر – 28 أكتوبر', qatSuitable: true, qatAdvice: 'فرصة جيدة قبل برودة الشتاء', farmAdvice: 'تجهيز الأغطية الواقية للشتلات الحديثة.' },
  { order: 26, name: 'السماك', season: 'الخريف', approxRange: '29 أكتوبر – 10 نوفمبر', qatSuitable: false, qatAdvice: 'انخفاض الحرارة ليلاً — قلل الغرس', farmAdvice: 'تقليم الفروع اليابسة وتنظيف المزرعة.' },
  { order: 27, name: 'الغفر', season: 'الخريف', approxRange: '11 نوفمبر – 23 نوفمبر', qatSuitable: false, qatAdvice: 'يفضل الاكتفاء بالرعاية وتغطية الجذور', farmAdvice: 'حراثة خفيفة وإضافة السماد البلدي.' },
  { order: 28, name: 'الزبانا', season: 'الخريف', approxRange: '24 نوفمبر – 6 ديسمبر', qatSuitable: false, qatAdvice: 'دخول البرد — تجنب الغرس المكشوف', farmAdvice: 'إغلاق قنوات الرطوبة الزائدة وتقليل الري.' },
];

const WEEK_DAYS = [
  { idx: 6, label: 'السبت' },
  { idx: 0, label: 'الأحد' },
  { idx: 1, label: 'الإثنين' },
  { idx: 2, label: 'الثلاثاء' },
  { idx: 3, label: 'الأربعاء' },
  { idx: 4, label: 'الخميس' },
  { idx: 5, label: 'الجمعة' },
];

const SOUND_LABELS: Record<CompanionSoundType, string> = {
  bell: '🔔 جرس تنبيه',
  chime: '🎵 رنين هادئ',
  adhan: '🕌 نغمة روحانية',
  soft: '🌿 نغمة طبيعية',
};

const todayIso = () => new Date().toISOString().slice(0, 10);

function getApproxCurrentStarIndex(date: Date): number {
  const dayOfYear = Math.floor(
    (date.getTime() - new Date(date.getFullYear(), 0, 0).getTime()) /
      (1000 * 60 * 60 * 24)
  );
  // Rough 13-day star cycle starting near Jan 2 = index 2 (الشولة)
  return ((Math.floor((dayOfYear + 24) / 13) % 28) + 28) % 28;
}

export const QatCompanionView: React.FC<QatCompanionViewProps> = ({
  activeSlug,
  branchId,
  onBack,
}) => {
  const [activeTab, setActiveTab] = useState<CompanionTab>('clock');
  const [now, setNow] = useState<Date>(() => new Date());
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [syncing, setSyncing] = useState<boolean>(false);
  const [pendingQueueCount, setPendingQueueCount] = useState<number>(0);

  const [alarms, setAlarms] = useState<QatAlarm[]>([]);
  const [appointments, setAppointments] = useState<QatAppointment[]>([]);
  const [cashflow, setCashflow] = useState<QatCashflow[]>([]);

  const [toast, setToast] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((type: 'success' | 'error', text: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ type, text });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 4500);
  }, []);

  // Alarm Ringing Modal State
  const [ringingAlarm, setRingingAlarm] = useState<QatAlarm | null>(null);
  const lastTriggeredMinuteRef = useRef<string>('');
  const audioCtxRef = useRef<AudioContext | null>(null);
  const ringIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Alarm Form State
  const [alarmTitle, setAlarmTitle] = useState('');
  const [alarmTime, setAlarmTime] = useState('05:30');
  const [alarmDays, setAlarmDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [alarmSound, setAlarmSound] = useState<CompanionSoundType>('bell');
  const [alarmVolume, setAlarmVolume] = useState<number>(0.8);
  const [alarmNotes, setAlarmNotes] = useState('');

  // Calendar Search State
  const [starSearch, setStarSearch] = useState('');

  // Appointment Form State
  const [apptTitle, setApptTitle] = useState('');
  const [apptDate, setApptDate] = useState(todayIso());
  const [apptTime, setApptTime] = useState('09:00');
  const [apptContactName, setApptContactName] = useState('');
  const [apptContactPhone, setApptContactPhone] = useState('');
  const [apptChannel, setApptChannel] = useState<AppointmentChannel>('whatsapp');
  const [apptReminderMin, setApptReminderMin] = useState('15');
  const [apptNotes, setApptNotes] = useState('');
  const [autoCreateAlarm, setAutoCreateAlarm] = useState(true);

  // Cashflow Form State
  const [cfType, setCfType] = useState<CashflowEntryType>('expense');
  const [cfDate, setCfDate] = useState(todayIso());
  const [cfCategory, setCfCategory] = useState('مصروف يومي');
  const [cfTitle, setCfTitle] = useState('');
  const [cfAmount, setCfAmount] = useState('');
  const [cfCurrency, setCfCurrency] = useState<'YER' | 'SAR' | 'USD'>('YER');
  const [cfNotes, setCfNotes] = useState('');

  const playToneOnce = useCallback(
    (sound: CompanionSoundType, rawVol: number) => {
      try {
        const AudioCtx =
          window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = audioCtxRef.current || new AudioCtx();
        audioCtxRef.current = ctx;
        if (ctx.state === 'suspended') {
          void ctx.resume();
        }
        const vol = clampAlarmVolume(rawVol, 0.8);
        const nowTime = ctx.currentTime;

        const playNote = (freq: number, start: number, dur: number, type: OscillatorType) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = type;
          osc.frequency.setValueAtTime(freq, nowTime + start);
          gain.gain.setValueAtTime(0.001, nowTime + start);
          gain.gain.exponentialRampToValueAtTime(vol * 0.45, nowTime + start + 0.03);
          gain.gain.exponentialRampToValueAtTime(0.001, nowTime + start + dur);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(nowTime + start);
          osc.stop(nowTime + start + dur + 0.02);
        };

        if (sound === 'adhan') {
          playNote(440, 0, 0.35, 'sine');
          playNote(523.25, 0.38, 0.4, 'sine');
          playNote(587.33, 0.82, 0.55, 'sine');
        } else if (sound === 'chime') {
          playNote(659.25, 0, 0.22, 'triangle');
          playNote(880, 0.2, 0.32, 'triangle');
        } else if (sound === 'soft') {
          playNote(392, 0, 0.4, 'sine');
          playNote(493.88, 0.35, 0.45, 'sine');
        } else {
          playNote(880, 0, 0.16, 'square');
          playNote(880, 0.22, 0.16, 'square');
          playNote(1046.5, 0.44, 0.28, 'triangle');
        }
      } catch {
        // Ignore audio autoplay blocks until user interacts
      }
    },
    []
  );

  const stopRinging = useCallback(() => {
    if (ringIntervalRef.current) {
      clearInterval(ringIntervalRef.current);
      ringIntervalRef.current = null;
    }
    setRingingAlarm(null);
  }, []);

  // Ensure body scroll hygiene on unmount & clean audio/timers
  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (ringIntervalRef.current) clearInterval(ringIntervalRef.current);
      if (typeof document !== 'undefined') {
        document.body.style.overflow = '';
        document.body.style.touchAction = '';
      }
    };
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await loadCompanionBundle(activeSlug, branchId);
      setAlarms(res.alarms);
      setAppointments(res.appointments);
      setCashflow(res.cashflow);
      setPendingQueueCount(res.pendingQueueCount);
      if (res.syncError) {
        showToast('error', res.syncError);
      }
    } catch (err: any) {
      showToast('error', err?.message || 'تعذر تحميل بيانات المنبّه والتقويم');
    } finally {
      setLoading(false);
    }
  }, [activeSlug, branchId, showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Clock ticker + active alarm checker
  useEffect(() => {
    const timer = setInterval(() => {
      const current = new Date();
      setNow(current);

      const hh = String(current.getHours()).padStart(2, '0');
      const mm = String(current.getMinutes()).padStart(2, '0');
      const currentHm = `${hh}:${mm}`;
      const dayIdx = current.getDay();
      const minuteKey = `${current.toDateString()}-${currentHm}`;

      if (lastTriggeredMinuteRef.current !== minuteKey) {
        const due = alarms.find(
          (a) =>
            a.is_enabled &&
            a.alarm_time === currentHm &&
            (!a.repeat_days ||
              a.repeat_days.length === 0 ||
              a.repeat_days.includes(dayIdx))
        );
        if (due) {
          lastTriggeredMinuteRef.current = minuteKey;
          setRingingAlarm(due);
          playToneOnce(due.sound_type, due.volume);
          if (ringIntervalRef.current) clearInterval(ringIntervalRef.current);
          ringIntervalRef.current = setInterval(() => {
            playToneOnce(due.sound_type, due.volume);
          }, 2600);
        }
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [alarms, playToneOnce]);

  const handleManualSync = async () => {
    if (syncing) return;
    setSyncing(true);
    try {
      const res = await flushCompanionQueue(activeSlug, branchId);
      setPendingQueueCount(res.remaining);
      if (res.error) {
        showToast('error', `تعذرت المزامنة: ${res.error}`);
      } else {
        await loadData();
        showToast(
          'success',
          res.flushed > 0
            ? `✅ تمت مزامنة ${res.flushed} عملية مع السحابة`
            : '✅ البيانات متزامنة مع السحابة'
        );
      }
    } finally {
      setSyncing(false);
    }
  };

  const handleToggleDay = (dayIdx: number) => {
    setAlarmDays((prev) =>
      prev.includes(dayIdx) ? prev.filter((d) => d !== dayIdx) : [...prev, dayIdx]
    );
  };

  const handleSaveAlarm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!alarmTitle.trim()) {
      showToast('error', 'يرجى إدخال عنوان المنبّه');
      return;
    }
    const safeVol = clampAlarmVolume(alarmVolume, 0.8);
    const guard = validateQatNumericFields([{ label: 'مستوى الصوت', value: safeVol }]);
    if (!guard.ok) {
      showToast('error', guard.error);
      return;
    }

    setSaving(true);
    try {
      const newAlarm: QatAlarm = {
        id: createCompanionUuid(),
        tenant_slug: activeSlug.trim().toLowerCase(),
        branch_id: branchId || null,
        title: alarmTitle.trim(),
        alarm_time: alarmTime || '05:30',
        repeat_days: alarmDays.length > 0 ? alarmDays : [0, 1, 2, 3, 4, 5, 6],
        sound_type: alarmSound,
        volume: safeVol,
        is_enabled: true,
        notes: alarmNotes.trim() || null,
        created_at: new Date().toISOString(),
      };
      const res = await saveQatAlarm(newAlarm, activeSlug, branchId);
      if (!res.ok) {
        if (res.savedLocally && res.data) {
          const savedData = res.data;
          setAlarms((prev) =>
            [...prev, savedData].sort((a, b) =>
              a.alarm_time.localeCompare(b.alarm_time)
            )
          );
          setPendingQueueCount((c) => c + 1);
          setAlarmTitle('');
          setAlarmNotes('');
        }
        showToast('error', res.error);
        return;
      }
      setAlarms((prev) =>
        [...prev, res.data].sort((a, b) => a.alarm_time.localeCompare(b.alarm_time))
      );
      setAlarmTitle('');
      setAlarmNotes('');
      showToast(
        'success',
        res.queuedOffline
          ? '✅ تم حفظ المنبّه محلياً وسيتم رفعه عند توفر الإنترنت'
          : '✅ تم حفظ المنبّه بنجاح'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAlarmEnabled = async (alarm: QatAlarm) => {
    const updated: QatAlarm = {
      ...alarm,
      is_enabled: !alarm.is_enabled,
      volume: clampAlarmVolume(alarm.volume, 0.8),
    };
    const res = await saveQatAlarm(updated, activeSlug, branchId);
    if (!res.ok) {
      showToast('error', res.error);
      return;
    }
    setAlarms((prev) => prev.map((a) => (a.id === alarm.id ? res.data : a)));
  };

  const handleDeleteAlarm = async (id: string) => {
    const res = await deleteQatAlarm(id, activeSlug, branchId);
    if (!res.ok) {
      showToast('error', res.error);
      return;
    }
    setAlarms((prev) => prev.filter((a) => a.id !== id));
    showToast('success', '✅ تم حذف المنبّه');
  };

  const handleSnoozeRinging = async () => {
    if (!ringingAlarm) return;
    const snoozeDate = new Date(Date.now() + 5 * 60 * 1000);
    const nextHm = `${String(snoozeDate.getHours()).padStart(2, '0')}:${String(
      snoozeDate.getMinutes()
    ).padStart(2, '0')}`;
    const updated: QatAlarm = {
      ...ringingAlarm,
      alarm_time: nextHm,
      volume: clampAlarmVolume(ringingAlarm.volume, 0.8),
    };
    stopRinging();
    const res = await saveQatAlarm(updated, activeSlug, branchId);
    if (res.ok) {
      setAlarms((prev) => prev.map((a) => (a.id === updated.id ? res.data : a)));
      showToast('success', `⏰ تم تأجيل المنبّه 5 دقائق إلى ${nextHm}`);
    } else {
      showToast('error', res.error);
    }
  };

  const handleSaveAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!apptTitle.trim()) {
      showToast('error', 'يرجى إدخال عنوان الموعد');
      return;
    }
    const remNum = Number(apptReminderMin) || 15;
    const guard = validateQatNumericFields([
      { label: 'دقائق التذكير', value: remNum },
    ]);
    if (!guard.ok) {
      showToast('error', guard.error);
      return;
    }

    setSaving(true);
    try {
      const newAppt: QatAppointment = {
        id: createCompanionUuid(),
        tenant_slug: activeSlug.trim().toLowerCase(),
        branch_id: branchId || null,
        title: apptTitle.trim(),
        appointment_date: apptDate || todayIso(),
        appointment_time: apptTime || '09:00',
        contact_name: apptContactName.trim() || null,
        contact_phone: apptContactPhone.trim() || null,
        channel: apptChannel,
        reminder_minutes: remNum,
        auto_alarm: Boolean(autoCreateAlarm),
        status: 'pending',
        notes: apptNotes.trim() || null,
        created_at: new Date().toISOString(),
      };
      const res = await saveQatAppointment(newAppt, activeSlug, branchId);
      let persistedAppt: QatAppointment | null = null;
      if (!res.ok) {
        if (res.savedLocally && res.data) {
          persistedAppt = res.data;
          setAppointments((prev) => [...prev, res.data!]);
          setPendingQueueCount((c) => c + 1);
          setApptTitle('');
          setApptContactName('');
          setApptContactPhone('');
          setApptNotes('');
        }
        showToast('error', res.error);
        if (!persistedAppt) return;
      } else {
        persistedAppt = res.data;
        setAppointments((prev) => [...prev, res.data]);
      }

      if (autoCreateAlarm && persistedAppt) {
        const autoAlarm: QatAlarm = {
          id: createCompanionUuid(),
          tenant_slug: activeSlug.trim().toLowerCase(),
          branch_id: branchId || null,
          title: `تذكير موعد: ${persistedAppt.title}`,
          alarm_time: persistedAppt.appointment_time,
          repeat_days: [new Date(`${persistedAppt.appointment_date}T00:00:00`).getDay()],
          sound_type: 'chime',
          volume: clampAlarmVolume(alarmVolume, 0.8),
          is_enabled: true,
          notes: persistedAppt.contact_name || null,
          created_at: new Date().toISOString(),
        };
        const alarmRes = await saveQatAlarm(autoAlarm, activeSlug, branchId);
        if (alarmRes.ok) {
          setAlarms((prev) => [...prev, alarmRes.data]);
        } else {
          if (alarmRes.savedLocally && alarmRes.data) {
            setAlarms((prev) => [...prev, alarmRes.data!]);
            setPendingQueueCount((c) => c + 1);
          }
          showToast('error', `تم حفظ الموعد لكن تعذر مزامنة المنبّه: ${alarmRes.error}`);
        }
      }

      if (res.ok) {
        setApptTitle('');
        setApptContactName('');
        setApptContactPhone('');
        setApptNotes('');
        showToast('success', '✅ تم حفظ الموعد الشخصي');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleToggleApptDone = async (appt: QatAppointment) => {
    const updated: QatAppointment = {
      ...appt,
      status: appt.status === 'done' ? 'pending' : 'done',
    };
    const res = await saveQatAppointment(updated, activeSlug, branchId);
    if (!res.ok) {
      showToast('error', res.error);
      return;
    }
    setAppointments((prev) => prev.map((a) => (a.id === appt.id ? res.data : a)));
  };

  const handleDeleteAppointment = async (id: string) => {
    const res = await deleteQatAppointment(id, activeSlug, branchId);
    if (!res.ok) {
      showToast('error', res.error);
      return;
    }
    setAppointments((prev) => prev.filter((a) => a.id !== id));
    showToast('success', '✅ تم حذف الموعد');
  };

  const handleSaveCashflow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!cfTitle.trim()) {
      showToast('error', 'يرجى إدخال وصف العملية');
      return;
    }
    const rawNum = Number(cfAmount);
    if (!cfAmount.trim() || !Number.isFinite(rawNum) || rawNum <= 0) {
      showToast('error', 'يرجى إدخال مبلغ صحيح أكبر من صفر');
      return;
    }
    const guard = validateQatNumericFields([{ label: 'المبلغ', value: rawNum }]);
    if (!guard.ok) {
      showToast('error', guard.error);
      return;
    }

    setSaving(true);
    try {
      const entry: QatCashflow = {
        id: createCompanionUuid(),
        tenant_slug: activeSlug.trim().toLowerCase(),
        branch_id: branchId || null,
        entry_date: cfDate || todayIso(),
        entry_type: cfType,
        category: cfCategory.trim() || 'عام',
        title: cfTitle.trim(),
        amount: rawNum,
        currency: cfCurrency,
        notes: cfNotes.trim() || null,
        created_at: new Date().toISOString(),
      };
      const res = await saveQatCashflow(entry, activeSlug, branchId);
      if (!res.ok) {
        if (res.savedLocally && res.data) {
          setCashflow((prev) => [res.data!, ...prev]);
          setPendingQueueCount((c) => c + 1);
          setCfTitle('');
          setCfAmount('');
          setCfNotes('');
        }
        showToast('error', res.error);
        return;
      }
      setCashflow((prev) => [res.data, ...prev]);
      setCfTitle('');
      setCfAmount('');
      setCfNotes('');
      showToast('success', '✅ تم تسجيل العملية المالية الشخصية');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCashflow = async (id: string) => {
    const res = await deleteQatCashflow(id, activeSlug, branchId);
    if (!res.ok) {
      showToast('error', res.error);
      return;
    }
    setCashflow((prev) => prev.filter((c) => c.id !== id));
    showToast('success', '✅ تم حذف القيد');
  };

  const currentStarIndex = useMemo(() => getApproxCurrentStarIndex(now), [now]);
  const currentStar = YEMENI_STARS[currentStarIndex];

  const filteredStars = useMemo(() => {
    const q = starSearch.trim().toLowerCase();
    if (!q) return YEMENI_STARS;
    return YEMENI_STARS.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.season.toLowerCase().includes(q) ||
        s.qatAdvice.toLowerCase().includes(q) ||
        s.farmAdvice.toLowerCase().includes(q)
    );
  }, [starSearch]);

  const cashSummary = useMemo(() => {
    const income = cashflow
      .filter((c) => c.entry_type === 'income')
      .reduce((acc, c) => acc + (Number(c.amount) || 0), 0);
    const expense = cashflow
      .filter((c) => c.entry_type === 'expense')
      .reduce((acc, c) => acc + (Number(c.amount) || 0), 0);
    return { income, expense, net: income - expense };
  }, [cashflow]);

  const hijriFormatted = useMemo(() => {
    try {
      return new Intl.DateTimeFormat('ar-YE-u-ca-islamic', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(now);
    } catch {
      return '';
    }
  }, [now]);

  const gregorianFormatted = useMemo(() => {
    try {
      return new Intl.DateTimeFormat('ar-YE', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(now);
    } catch {
      return todayIso();
    }
  }, [now]);

  const timeFormatted = useMemo(() => {
    return now.toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
  }, [now]);

  return (
    <div
      className="p-4 sm:p-6 pb-24 max-w-7xl mx-auto space-y-5 font-['Cairo','Tajawal',sans-serif]"
      dir="rtl"
    >
      {/* Header */}
      <div className="bg-[#112240] border border-[#C9A227]/40 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-black text-[#C9A227]">
            ⏰ المنبّه والتقويم اليمني
          </h2>
          <p className="text-xs text-slate-300 mt-1">
            وحدة مساعدة المزارع الذكية: منبهات صوتية + أنواء الزراعة الـ 28 + المواعيد والمصاريف الشخصية
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={syncing}
            onClick={() => void handleManualSync()}
            className="px-3 py-2 rounded-xl bg-[#0A192F] border border-sky-500/40 text-sky-200 hover:bg-sky-500/15 text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            {syncing
              ? '⏳ جاري المزامنة...'
              : `🔄 مزامنة${pendingQueueCount > 0 ? ` (${pendingQueueCount})` : ''}`}
          </button>
          <button
            type="button"
            onClick={() => {
              exportCompanionJson(activeSlug, alarms, appointments, cashflow);
              showToast('success', '📦 تم تصدير نسخة JSON');
            }}
            className="px-3 py-2 rounded-xl bg-[#0A192F] border border-[#C9A227]/40 text-[#C9A227] hover:bg-[#C9A227]/15 text-xs font-bold cursor-pointer"
          >
            📦 JSON
          </button>
          <button
            type="button"
            onClick={() => {
              exportCompanionCsvs(activeSlug, alarms, appointments, cashflow);
              showToast('success', '📊 تم تصدير 3 ملفات CSV بترميز UTF-8 BOM');
            }}
            className="px-3 py-2 rounded-xl bg-[#0A192F] border border-emerald-500/40 text-emerald-200 hover:bg-emerald-500/15 text-xs font-bold cursor-pointer"
          >
            📊 تصدير 3 CSV
          </button>
          {onBack && (
            <button
              type="button"
              onClick={() => onBack()}
              className="px-3 py-2 rounded-xl bg-[#0A192F] border border-[#1E3A5F] text-slate-200 text-xs font-bold cursor-pointer"
            >
              رجوع
            </button>
          )}
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('clock')}
          className={`px-4 py-3 rounded-xl text-xs sm:text-sm font-black border transition cursor-pointer ${
            activeTab === 'clock'
              ? 'bg-[#C9A227] text-[#0A192F] border-[#C9A227]'
              : 'bg-[#112240] text-slate-200 border-[#1E3A5F] hover:border-[#C9A227]/50'
          }`}
        >
          ⏰ الساعة والمنبّه ({alarms.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('calendar')}
          className={`px-4 py-3 rounded-xl text-xs sm:text-sm font-black border transition cursor-pointer ${
            activeTab === 'calendar'
              ? 'bg-[#C9A227] text-[#0A192F] border-[#C9A227]'
              : 'bg-[#112240] text-slate-200 border-[#1E3A5F] hover:border-[#C9A227]/50'
          }`}
        >
          🌙 التقويم اليمني (28 نوء)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('planner')}
          className={`px-4 py-3 rounded-xl text-xs sm:text-sm font-black border transition cursor-pointer ${
            activeTab === 'planner'
              ? 'bg-[#C9A227] text-[#0A192F] border-[#C9A227]'
              : 'bg-[#112240] text-slate-200 border-[#1E3A5F] hover:border-[#C9A227]/50'
          }`}
        >
          📅 المواعيد والمصاريف الشخصية ({appointments.length + cashflow.length})
        </button>
      </div>

      {loading ? (
        <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-10 text-center text-sm text-[#C9A227] font-bold">
          ⏳ جاري تحميل بيانات المنبّه والتقويم...
        </div>
      ) : null}

      {/* TAB 1: CLOCK & ALARMS */}
      {!loading && activeTab === 'clock' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Live Clock & Current Star Card */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-[#112240] border border-[#C9A227]/40 rounded-2xl p-6 text-center space-y-3">
              <div className="text-xs font-bold text-slate-400">التوقيت الحالي</div>
              <div className="text-4xl sm:text-5xl font-black font-mono tabular-nums text-[#C9A227] tracking-wider">
                {timeFormatted}
              </div>
              {hijriFormatted && (
                <div className="text-sm font-bold text-emerald-300">{hijriFormatted}</div>
              )}
              <div className="text-xs text-slate-300">{gregorianFormatted}</div>

              <div className="mt-4 pt-4 border-t border-[#1E3A5F] text-right space-y-1.5">
                <div className="text-xs text-slate-400">النجم الزراعي الحالي التقريبي:</div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-base font-black text-white">
                    🌟 {currentStar.name} ({currentStar.season})
                  </span>
                  <span
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-black ${
                      currentStar.qatSuitable
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    }`}
                  >
                    {currentStar.qatSuitable ? '🪴 مناسب لزراعة القات' : '❄️ غير مناسب للغرس'}
                  </span>
                </div>
                <p className="text-xs text-slate-300">{currentStar.farmAdvice}</p>
              </div>
            </div>

            {/* Add Alarm Form */}
            <form
              onSubmit={handleSaveAlarm}
              className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-5 space-y-3 text-xs"
            >
              <h3 className="text-sm font-black text-[#C9A227]">➕ إضافة منبّه جديد</h3>
              <div>
                <label className="block font-bold text-slate-300 mb-1">عنوان المنبّه *</label>
                <input
                  type="text"
                  required
                  placeholder="مثال: ري المزرعة الصباحي / موعد القطف"
                  value={alarmTitle}
                  onChange={(e) => setAlarmTitle(e.target.value)}
                  className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-300 mb-1">الوقت</label>
                  <input
                    type="time"
                    value={alarmTime}
                    onChange={(e) => setAlarmTime(e.target.value)}
                    className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-300 mb-1">النغمة</label>
                  <select
                    value={alarmSound}
                    onChange={(e) => setAlarmSound(e.target.value as CompanionSoundType)}
                    className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
                  >
                    {Object.entries(SOUND_LABELS).map(([k, lbl]) => (
                      <option key={k} value={k}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold text-slate-300">
                    مستوى الصوت ({Math.round(clampAlarmVolume(alarmVolume, 0.8) * 100)}%)
                  </label>
                  <button
                    type="button"
                    onClick={() => playToneOnce(alarmSound, alarmVolume)}
                    className="px-2.5 py-1 rounded-lg bg-[#0A192F] border border-[#C9A227]/40 text-[#C9A227] font-bold cursor-pointer"
                  >
                    🔊 تجربة الصوت
                  </button>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={1.0}
                  step={0.05}
                  value={alarmVolume}
                  onChange={(e) =>
                    setAlarmVolume(clampAlarmVolume(parseFloat(e.target.value), 0.8))
                  }
                  className="w-full accent-[#C9A227]"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-300 mb-1">أيام التكرار</label>
                <div className="flex flex-wrap gap-1.5">
                  {WEEK_DAYS.map((d) => {
                    const selected = alarmDays.includes(d.idx);
                    return (
                      <button
                        key={d.idx}
                        type="button"
                        onClick={() => handleToggleDay(d.idx)}
                        className={`px-2.5 py-1 rounded-lg font-bold border cursor-pointer ${
                          selected
                            ? 'bg-[#C9A227] text-[#0A192F] border-[#C9A227]'
                            : 'bg-[#0A192F] text-slate-300 border-[#1E3A5F]'
                        }`}
                      >
                        {d.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-300 mb-1">ملاحظات</label>
                <input
                  type="text"
                  value={alarmNotes}
                  onChange={(e) => setAlarmNotes(e.target.value)}
                  className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 rounded-xl bg-[#C9A227] hover:bg-yellow-500 text-[#0A192F] font-black cursor-pointer disabled:opacity-50"
              >
                {saving ? '⏳ جاري الحفظ...' : '⏰ حفظ المنبّه'}
              </button>
            </form>
          </div>

          {/* Alarms List */}
          <div className="lg:col-span-7 bg-[#112240] border border-[#1E3A5F] rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-black text-[#C9A227]">📋 المنبهات المسجلة</h3>
            {alarms.length === 0 ? (
              <div className="text-center py-10 text-xs text-slate-400">
                لا توجد منبهات حالياً. أضف أول منبّه لمتابعة مواعيد الري والقطف.
              </div>
            ) : (
              <div className="space-y-2.5">
                {alarms.map((a) => (
                  <div
                    key={a.id}
                    className="bg-[#0A192F] border border-[#1E3A5F] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2.5">
                        <span className="text-xl font-black font-mono tabular-nums text-[#C9A227]">
                          {a.alarm_time}
                        </span>
                        <span className="text-sm font-bold text-white">{a.title}</span>
                      </div>
                      <div className="text-[11px] text-slate-400 flex flex-wrap gap-2">
                        <span>{SOUND_LABELS[a.sound_type] || a.sound_type}</span>
                        <span>• صوت: {Math.round(clampAlarmVolume(a.volume, 0.8) * 100)}%</span>
                        {a.notes && <span>• {a.notes}</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleToggleAlarmEnabled(a)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-black border cursor-pointer ${
                          a.is_enabled
                            ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                            : 'bg-slate-800 border-slate-600 text-slate-400'
                        }`}
                      >
                        {a.is_enabled ? 'مفعّل' : 'معطّل'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteAlarm(a.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-950/60 border border-rose-500/40 text-rose-200 text-xs font-bold cursor-pointer"
                      >
                        حذف
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: YEMENI AGRICULTURAL CALENDAR (28 STARS) */}
      {!loading && activeTab === 'calendar' && (
        <div className="space-y-4">
          <div className="bg-[#112240] border border-[#C9A227]/40 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs text-slate-400">🪴 زراعة قات الآن؟ (بحسب النوء الحالي: {currentStar.name})</div>
              <div className="text-base font-black text-white">
                {currentStar.qatSuitable
                  ? `✅ نعم — نوء «${currentStar.name}» مناسب: ${currentStar.qatAdvice}`
                  : `⚠️ يُنصح بالتأجيل — نوء «${currentStar.name}»: ${currentStar.qatAdvice}`}
              </div>
            </div>
            <input
              type="text"
              placeholder="ابحث في الأنواء الـ 28 (مثال: سعد، الثريا، الربيع)..."
              value={starSearch}
              onChange={(e) => setStarSearch(e.target.value)}
              className="w-full sm:w-80 bg-[#0A192F] border border-[#1E3A5F] rounded-xl px-3.5 py-2.5 text-xs text-white"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredStars.map((star) => {
              const isCurrent = star.order === currentStar.order;
              return (
                <div
                  key={star.order}
                  className={`rounded-2xl p-4 border space-y-2 ${
                    isCurrent
                      ? 'bg-[#172A45] border-[#C9A227] shadow-lg'
                      : 'bg-[#112240] border-[#1E3A5F]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-sm font-black text-[#C9A227]">
                      {star.order}. {star.name}
                    </div>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#0A192F] text-slate-300 border border-[#1E3A5F]">
                      {star.season}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 font-mono">
                    {star.approxRange}
                  </div>
                  <div
                    className={`text-xs font-bold ${
                      star.qatSuitable ? 'text-emerald-300' : 'text-amber-300'
                    }`}
                  >
                    {star.qatSuitable ? '🪴 مناسب للقات: ' : '❄️ تنبيه القات: '}
                    {star.qatAdvice}
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{star.farmAdvice}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: PERSONAL APPOINTMENTS & CASHFLOW */}
      {!loading && activeTab === 'planner' && (
        <div className="space-y-5">
          {/* Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-[#112240] border border-emerald-500/30 rounded-xl p-4">
              <div className="text-xs text-slate-400">إجمالي الدخل الشخصي</div>
              <div className="text-xl font-black font-mono tabular-nums text-emerald-300 mt-1">
                {cashSummary.income.toLocaleString()}
              </div>
            </div>
            <div className="bg-[#112240] border border-rose-500/30 rounded-xl p-4">
              <div className="text-xs text-slate-400">إجمالي المصروفات الشخصية</div>
              <div className="text-xl font-black font-mono tabular-nums text-rose-300 mt-1">
                {cashSummary.expense.toLocaleString()}
              </div>
            </div>
            <div className="bg-[#112240] border border-[#C9A227]/40 rounded-xl p-4">
              <div className="text-xs text-slate-400">الصافي</div>
              <div className="text-xl font-black font-mono tabular-nums text-[#C9A227] mt-1">
                {cashSummary.net.toLocaleString()}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Personal Appointments */}
            <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-5 space-y-4">
              <h3 className="text-sm font-black text-[#C9A227]">📅 المواعيد والتذكيرات الشخصية</h3>
              <form onSubmit={handleSaveAppointment} className="space-y-3 text-xs">
                <input
                  type="text"
                  required
                  placeholder="عنوان الموعد (مثال: تسليم قات للتاجر / لقاء المهندس الزراعي)"
                  value={apptTitle}
                  onChange={(e) => setApptTitle(e.target.value)}
                  className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
                />
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <input
                    type="date"
                    value={apptDate}
                    onChange={(e) => setApptDate(e.target.value)}
                    className="bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white font-mono"
                  />
                  <input
                    type="time"
                    value={apptTime}
                    onChange={(e) => setApptTime(e.target.value)}
                    className="bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white font-mono"
                  />
                  <input
                    type="number"
                    min={0}
                    max={1440}
                    value={apptReminderMin}
                    onChange={(e) => setApptReminderMin(e.target.value)}
                    placeholder="التذكير (دقائق)"
                    className="bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white font-mono"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    placeholder="اسم الشخص"
                    value={apptContactName}
                    onChange={(e) => setApptContactName(e.target.value)}
                    className="bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
                  />
                  <input
                    type="tel"
                    placeholder="رقم الهاتف (77xxxxxxx)"
                    value={apptContactPhone}
                    onChange={(e) => setApptContactPhone(e.target.value)}
                    className="bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white font-mono"
                  />
                  <select
                    value={apptChannel}
                    onChange={(e) => setApptChannel(e.target.value as AppointmentChannel)}
                    className="bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
                  >
                    <option value="whatsapp">واتساب</option>
                    <option value="telegram">تيليجرام</option>
                    <option value="sms">رسالة SMS</option>
                    <option value="in_person">لقاء شخصي</option>
                  </select>
                </div>
                <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoCreateAlarm}
                    onChange={(e) => setAutoCreateAlarm(e.target.checked)}
                    className="accent-[#C9A227]"
                  />
                  <span>إنشاء منبّه صوتي تلقائي لهذا الموعد</span>
                </label>
                <button
                  type="submit"
                  disabled={saving}
                  className="w-full py-2.5 rounded-xl bg-[#C9A227] hover:bg-yellow-500 text-[#0A192F] font-black cursor-pointer disabled:opacity-50"
                >
                  {saving ? '⏳ جاري الحفظ...' : '📅 إضافة موعد'}
                </button>
              </form>

              <div className="space-y-2 max-h-96 overflow-y-auto">
                {appointments.length === 0 ? (
                  <div className="text-center py-6 text-xs text-slate-400">
                    لا توجد مواعيد مسجلة
                  </div>
                ) : (
                  appointments.map((p) => {
                    const phoneNorm = normalizeYemeniPhone(p.contact_phone);
                    return (
                      <div
                        key={p.id}
                        className="bg-[#0A192F] border border-[#1E3A5F] rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <div
                            className={`font-bold ${
                              p.status === 'done'
                                ? 'line-through text-slate-400'
                                : 'text-white'
                            }`}
                          >
                            {p.title}
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono">
                            {p.appointment_date} • {p.appointment_time}
                            {p.contact_name ? ` • ${p.contact_name}` : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {phoneNorm && (
                            <a
                              href={`https://wa.me/${phoneNorm}?text=${encodeURIComponent(
                                `تذكير بموعد: ${p.title} (${p.appointment_date} ${p.appointment_time})`
                              )}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2 py-1 rounded bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 font-bold"
                            >
                              واتساب
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleToggleApptDone(p)}
                            className="px-2 py-1 rounded bg-[#112240] border border-[#C9A227]/40 text-[#C9A227] font-bold cursor-pointer"
                          >
                            {p.status === 'done' ? 'إعادة فتح' : 'تم'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteAppointment(p.id)}
                            className="px-2 py-1 rounded bg-rose-950/60 border border-rose-500/40 text-rose-200 font-bold cursor-pointer"
                          >
                            حذف
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Personal Cashflow */}
            <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-5 space-y-4">
              <h3 className="text-sm font-black text-[#C9A227]">💵 المصاريف والدخل الشخصي</h3>
              <form onSubmit={handleSaveCashflow} className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setCfType('expense')}
                    className={`py-2 rounded-lg font-black border cursor-pointer ${
                      cfType === 'expense'
                        ? 'bg-rose-500/20 border-rose-500 text-rose-200'
                        : 'bg-[#0A192F] border-[#1E3A5F] text-slate-300'
                    }`}
                  >
                    مصروف شخصي
                  </button>
                  <button
                    type="button"
                    onClick={() => setCfType('income')}
                    className={`py-2 rounded-lg font-black border cursor-pointer ${
                      cfType === 'income'
                        ? 'bg-emerald-500/20 border-emerald-500 text-emerald-200'
                        : 'bg-[#0A192F] border-[#1E3A5F] text-slate-300'
                    }`}
                  >
                    دخل شخصي
                  </button>
                </div>
                <input
                  type="text"
                  required
                  placeholder="الوصف (مثال: مصروف شخصي / عائد بيع خاص)"
                  value={cfTitle}
                  onChange={(e) => setCfTitle(e.target.value)}
                  className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
                />
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <input
                    type="number"
                    required
                    step="0.01"
                    min="0.01"
                    placeholder="المبلغ"
                    value={cfAmount}
                    onChange={(e) => setCfAmount(e.target.value)}
                    className="bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white font-mono tabular-nums"
                  />
                  <select
                    value={cfCurrency}
                    onChange={(e) => setCfCurrency(e.target.value as 'YER' | 'SAR' | 'USD')}
                    className="bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
                  >
                    <option value="YER">ريال يمني (YER)</option>
                    <option value="SAR">ريال سعودي (SAR)</option>
                    <option value="USD">دولار (USD)</option>
                  </select>
                  <input
                    type="date"
                    value={cfDate}
                    onChange={(e) => setCfDate(e.target.value)}
                    className="bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white font-mono"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="التصنيف"
                    value={cfCategory}
                    onChange={(e) => setCfCategory(e.target.value)}
                    className="bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
                  />
                  <input
                    type="text"
                    placeholder="ملاحظات اختيارية"
                    value={cfNotes}
                    onChange={(e) => setCfNotes(e.target.value)}
                    className="bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="w-full py-2.5 rounded-xl bg-[#C9A227] hover:bg-yellow-500 text-[#0A192F] font-black cursor-pointer disabled:opacity-50"
                >
                  {saving ? '⏳ جاري الحفظ...' : '💵 حفظ القيد المالي'}
                </button>
              </form>

              <div className="space-y-2 max-h-96 overflow-y-auto">
                {cashflow.length === 0 ? (
                  <div className="text-center py-6 text-xs text-slate-400">
                    لا توجد قيود مالية شخصية مسجلة
                  </div>
                ) : (
                  cashflow.map((c) => (
                    <div
                      key={c.id}
                      className="bg-[#0A192F] border border-[#1E3A5F] rounded-xl p-3 flex items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <div className="font-bold text-white">{c.title}</div>
                        <div className="text-[11px] text-slate-400">
                          {c.entry_date} • {c.category}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`font-black font-mono tabular-nums ${
                            c.entry_type === 'income' ? 'text-emerald-300' : 'text-rose-300'
                          }`}
                        >
                          {c.entry_type === 'income' ? '+' : '-'}
                          {Number(c.amount).toLocaleString()} {c.currency}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleDeleteCashflow(c.id)}
                          className="px-2 py-1 rounded bg-rose-950/60 border border-rose-500/40 text-rose-200 font-bold cursor-pointer"
                        >
                          حذف
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Ringing Alarm Modal */}
      {ringingAlarm && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[9998] bg-black/75 flex items-center justify-center p-4 overflow-y-auto overscroll-contain"
          style={{ touchAction: "pan-y", WebkitOverflowScrolling: "touch" }}
        >
          <div className="bg-[#112240] border-2 border-[#C9A227] rounded-2xl p-6 max-w-sm w-full text-center space-y-4 shadow-2xl animate-pulse">
            <div className="text-5xl">⏰</div>
            <h3 className="text-lg font-black text-[#C9A227]">{ringingAlarm.title}</h3>
            <div className="text-2xl font-mono tabular-nums text-white font-black">
              {ringingAlarm.alarm_time}
            </div>
            {ringingAlarm.notes && (
              <p className="text-xs text-slate-300">{ringingAlarm.notes}</p>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void handleSnoozeRinging()}
                className="flex-1 py-2.5 rounded-xl bg-[#0A192F] border border-[#C9A227]/60 text-[#C9A227] font-black text-xs cursor-pointer"
              >
                تأجيل 5 دقائق
              </button>
              <button
                type="button"
                onClick={() => stopRinging()}
                className="flex-1 py-2.5 rounded-xl bg-[#C9A227] text-[#0A192F] font-black text-xs cursor-pointer"
              >
                إيقاف المنبّه
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Toast */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 left-5 z-[9999] max-w-md shadow-2xl px-4 py-3 rounded-xl text-xs font-bold border flex items-center gap-2 ${
            toast.type === 'success'
              ? 'bg-emerald-950/95 border-emerald-500/60 text-emerald-200'
              : 'bg-rose-950/95 border-rose-500/60 text-rose-200'
          }`}
        >
          <span>{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-slate-300 hover:text-white mr-2 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
};

export default QatCompanionView;
