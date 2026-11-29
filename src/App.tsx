import { useState, useMemo } from 'react';
import {
  Calendar as CalendarIcon,
  BarChart3,
  Flame,
  Plus,
  Camera,
  ChevronLeft,
  ChevronRight,
  X,
  CheckCircle2,
} from 'lucide-react';

interface FoodItem {
  id: string;
  name: string;
  calories: number;
  protein: number;
  fat: number;
  carbs: number;
  barcode?: string;
}

interface MealRecord {
  id: string;
  mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  time: string;
  items: FoodItem[];
}

interface DayData {
  date: string; // YYYY-MM-DD
  meals: MealRecord[];
}

const TARGET_CALORIES = 2150;
const TARGET_PROTEIN = 140;
const TARGET_FAT = 55;
const TARGET_CARBS = 270;

// コンポーネントの外側に配置
const generateId = (prefix: string) => {
  return `${prefix}_${crypto.randomUUID()}`;
};

const INITIAL_DATA: Record<string, DayData> = {
  "2026-11-28": {
    date: "2026-11-28",
    meals: [
      {
        id: "m1",
        mealType: "breakfast",
        time: "08:15",
        items: [
          { id: "f1", name: "ギリシャヨーグルト プレーン", calories: 92, protein: 10, fat: 0, carbs: 4.8, barcode: "4902720138987" },
          { id: "f2", name: "全粒粉パン (1枚) & バナナ", calories: 230, protein: 6.5, fat: 3.2, carbs: 45 }
        ]
      },
      {
        id: "m2",
        mealType: "lunch",
        time: "12:40",
        items: [
          { id: "f3", name: "サラダチキン プレーン (セブン)", calories: 115, protein: 24.1, fat: 1.2, carbs: 0, barcode: "4901002139045" },
          { id: "f4", name: "パックご飯 (200g)", calories: 302, protein: 5.0, fat: 0.8, carbs: 67.2 },
          { id: "f5", name: "具だくさん味噌汁", calories: 65, protein: 4.2, fat: 1.5, carbs: 8.5 }
        ]
      },
      {
        id: "m3",
        mealType: "dinner",
        time: "19:30",
        items: [
          { id: "f6", name: "豚ヒレ肉の生姜焼き & キャベツ", calories: 420, protein: 35.0, fat: 14.5, carbs: 12.0 },
          { id: "f7", name: "玄米ごはん (150g)", calories: 228, protein: 4.2, fat: 1.5, carbs: 49.5 }
        ]
      }
    ]
  },
  "2026-11-27": {
    date: "2026-11-27",
    meals: [
      {
        id: "m4",
        mealType: "lunch",
        time: "13:00",
        items: [{ id: "f8", name: "ツナマヨおにぎり & 唐揚げ", calories: 680, protein: 22, fat: 28, carbs: 75 }]
      },
      {
        id: "m5",
        mealType: "dinner",
        time: "20:00",
        items: [{ id: "f9", name: "日清 完全メシ 欧風カレー", calories: 462, protein: 16.5, fat: 12.3, carbs: 68.2, barcode: "4902105947234" }]
      }
    ]
  },
  "2026-11-26": {
    date: "2026-11-26",
    meals: [
      {
        id: "m6",
        mealType: "dinner",
        time: "21:30",
        items: [{ id: "f10", name: "居酒屋（焼き鳥・ハイボール2杯）", calories: 1450, protein: 65, fat: 58, carbs: 45 }]
      }
    ]
  }
};

const SAMPLE_BARCODES = [
  { barcode: "4901002139045", name: "サラダチキン ハーブ", calories: 112, protein: 23.8, fat: 1.1, carbs: 0.2 },
  { barcode: "4902720138987", name: "ギリシャヨーグルト 脂肪0", calories: 92, protein: 10.0, fat: 0, carbs: 4.8 },
  { barcode: "4902105947234", name: "完全メシ キーマカレー", calories: 455, protein: 20.2, fat: 11.5, carbs: 64.0 },
  { barcode: "4901777018686", name: "プロテインバー チョコ", calories: 185, protein: 15.0, fat: 8.5, carbs: 12.0 }
];

export default function App() {
  const [currentDate, setCurrentDate] = useState("2026-11-28");
  const [activeTab, setActiveTab] = useState<'daily' | 'calendar' | 'trends'>('daily');
  const [data, setData] = useState<Record<string, DayData>>(INITIAL_DATA);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [scannedFood, setScannedFood] = useState<FoodItem | null>(null);
  const [isScanningApi, setIsScanningApi] = useState(false);
  const [selectedMealType, setSelectedMealType] = useState<MealRecord['mealType']>('lunch');

  const currentDay = useMemo(() => {
    return data[currentDate] || { date: currentDate, meals: [] };
  }, [data, currentDate]);

  const dailyTotals = useMemo(() => {
    let cals = 0, p = 0, f = 0, c = 0;
    currentDay.meals.forEach(meal => {
      meal.items.forEach(item => {
        cals += item.calories;
        p += item.protein;
        f += item.fat;
        c += item.carbs;
      });
    });
    return { cals, p: Math.round(p), f: Math.round(f), c: Math.round(c) };
  }, [currentDay]);

  const getDayStatus = (cals: number) => {
    if (cals === 0) return { label: '未記録', color: 'bg-slate-800 text-slate-500 border-slate-700' };
    const diff = Math.abs(cals - TARGET_CALORIES);
    if (diff <= TARGET_CALORIES * 0.1) {
      return { label: '適正', color: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' };
    } else if (diff <= TARGET_CALORIES * 0.25) {
      return { label: '注意', color: 'bg-amber-500/10 text-amber-400 border-amber-500/30' };
    }
    return { label: '大幅超過/不足', color: 'bg-rose-500/10 text-rose-400 border-rose-500/30' };
  };

  const handleScanSimulation = async (sampleItem: typeof SAMPLE_BARCODES[0]) => {
    setIsScanningApi(true);
    try {
      const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${sampleItem.barcode}.json?fields=product_name,nutriments`);
      if (res.ok) {
        const json = await res.json();
        if (json.status === 1 && json.product) {
          const nut = json.product.nutriments || {};
          setScannedFood({
            id: generateId('f'),
            name: json.product.product_name || sampleItem.name,
            calories: Math.round(nut['energy-kcal_100g'] ?? sampleItem.calories),
            protein: Math.round(nut['proteins_100g'] ?? sampleItem.protein),
            fat: Math.round(nut['fat_100g'] ?? sampleItem.fat),
            carbs: Math.round(nut['carbohydrates_100g'] ?? sampleItem.carbs),
            barcode: sampleItem.barcode
          });
          setIsScanningApi(false);
          return;
        }
      }
    } catch {
      // フォールバック
    }

    setTimeout(() => {
      setScannedFood({
        id: generateId('f'),
        name: sampleItem.name,
        calories: sampleItem.calories,
        protein: sampleItem.protein,
        fat: sampleItem.fat,
        carbs: sampleItem.carbs,
        barcode: sampleItem.barcode
      });
      setIsScanningApi(false);
    }, 600);
  };

  const addFoodToMeal = (food: FoodItem) => {
    const updatedMeals = [...currentDay.meals];
    const targetMeal = updatedMeals.find(m => m.mealType === selectedMealType);

    if (targetMeal) {
      targetMeal.items.push(food);
    } else {
      updatedMeals.push({
        id: generateId('m'),
        mealType: selectedMealType,
        time: new Date().toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' }),
        items: [food]
      });
    }

    setData({
      ...data,
      [currentDate]: {
        ...currentDay,
        meals: updatedMeals
      }
    });

    setScannedFood(null);
    setIsScannerOpen(false);
  };

  return (
    <div className="max-w-md mx-auto min-h-screen bg-slate-950 text-slate-100 flex flex-col pb-24 select-none">
      {/* ヘッダー */}
      <header className="sticky top-0 z-30 bg-slate-900/90 backdrop-blur-md px-4 py-3 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">
            <Flame className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-bold text-base tracking-tight leading-none text-white">BiteLog</h1>
            <span className="text-[10px] text-slate-400">PWA 栄養記録</span>
          </div>
        </div>

        <nav className="flex bg-slate-800/80 rounded-lg p-0.5 border border-slate-700/60">
          {(['daily', 'calendar', 'trends'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-all ${
                activeTab === tab ? 'bg-emerald-500 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab === 'daily' ? '日次' : tab === 'calendar' ? '月度' : '推移'}
            </button>
          ))}
        </nav>
      </header>

      {/* メインビュー */}
      <main className="p-4 flex-1">
        {activeTab === 'daily' && (
          <div className="space-y-4">
            {/* 日付バー */}
            <div className="flex items-center justify-between bg-slate-900/60 p-2 rounded-xl border border-slate-800">
              <button
                onClick={() => {
                  const d = new Date(currentDate);
                  d.setDate(d.getDate() - 1);
                  setCurrentDate(d.toISOString().split('T')[0]);
                }}
                className="p-1 text-slate-400 hover:text-white"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <span className="font-semibold text-sm">{currentDate}</span>
              <button
                onClick={() => {
                  const d = new Date(currentDate);
                  d.setDate(d.getDate() + 1);
                  setCurrentDate(d.toISOString().split('T')[0]);
                }}
                className="p-1 text-slate-400 hover:text-white"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            {/* サマリーカード */}
            <div className="bg-slate-900/80 p-4 rounded-2xl border border-slate-800 space-y-3">
              <div className="flex justify-between items-baseline">
                <div>
                  <span className="text-2xl font-black text-white">{dailyTotals.cals}</span>
                  <span className="text-xs text-slate-400 ml-1">/ {TARGET_CALORIES} kcal</span>
                </div>
                <span className={`text-xs px-2 py-0.5 rounded-full border ${getDayStatus(dailyTotals.cals).color}`}>
                  {getDayStatus(dailyTotals.cals).label}
                </span>
              </div>

              {/* PFCバー */}
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800/80 text-center">
                <div>
                  <p className="text-[10px] text-slate-400">タンパク質 (P)</p>
                  <p className="text-xs font-bold text-emerald-400">{dailyTotals.p} / {TARGET_PROTEIN}g</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-400">脂質 (F)</p>
                  <p className="text-xs font-bold text-amber-400">{dailyTotals.f} / {TARGET_FAT}g</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-400">炭水化物 (C)</p>
                  <p className="text-xs font-bold text-sky-400">{dailyTotals.c} / {TARGET_CARBS}g</p>
                </div>
              </div>
            </div>

            {/* 食事リスト */}
            <div className="space-y-3">
              {(['breakfast', 'lunch', 'dinner', 'snack'] as const).map(type => {
                const labelMap = { breakfast: '朝食', lunch: '昼食', dinner: '夕食', snack: '間食' };
                const meal = currentDay.meals.find(m => m.mealType === type);

                return (
                  <div key={type} className="bg-slate-900/50 rounded-xl p-3 border border-slate-800/60">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-xs font-bold text-slate-300">{labelMap[type]}</span>
                      <button
                        onClick={() => {
                          setSelectedMealType(type);
                          setIsScannerOpen(true);
                        }}
                        className="text-[11px] text-emerald-400 hover:text-emerald-300 flex items-center gap-1 bg-emerald-500/10 px-2 py-0.5 rounded-md"
                      >
                        <Plus className="w-3 h-3" /> バーコード追加
                      </button>
                    </div>

                    {meal && meal.items.length > 0 ? (
                      <div className="space-y-1.5">
                        {meal.items.map(item => (
                          <div key={item.id} className="flex justify-between items-center text-xs bg-slate-850 p-2 rounded-lg bg-slate-900">
                            <div>
                              <p className="font-medium text-slate-200">{item.name}</p>
                              <p className="text-[10px] text-slate-500">
                                P:{item.protein}g F:{item.fat}g C:{item.carbs}g
                              </p>
                            </div>
                            <span className="font-bold text-slate-300">{item.calories} kcal</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-600 py-1">記録がありません</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'calendar' && (
          <div className="bg-slate-900/80 p-4 rounded-2xl border border-slate-800">
            <h2 className="text-sm font-bold text-slate-200 mb-3 flex items-center gap-2">
              <CalendarIcon className="w-4 h-4 text-emerald-400" /> 2026年 11月
            </h2>
            <div className="grid grid-cols-7 gap-1.5 text-center text-[10px]">
              {['日', '月', '火', '水', '木', '金', '土'].map((d, i) => (
                <div key={i} className="text-slate-500 font-bold py-1">{d}</div>
              ))}
              {Array.from({ length: 30 }).map((_, i) => {
                const dayNum = i + 1;
                const dStr = `2026-11-${String(dayNum).padStart(2, '0')}`;
                const dayItem = data[dStr];
                const cals = dayItem?.meals.reduce((acc, m) => acc + m.items.reduce((s, it) => s + it.calories, 0), 0) || 0;
                const st = getDayStatus(cals);

                return (
                  <button
                    key={dayNum}
                    onClick={() => {
                      setCurrentDate(dStr);
                      setActiveTab('daily');
                    }}
                    className={`h-12 rounded-lg border flex flex-col items-center justify-between p-1 transition-all ${
                      currentDate === dStr ? 'ring-2 ring-emerald-400' : ''
                    } ${st.color}`}
                  >
                    <span className="font-bold">{dayNum}</span>
                    <span className="text-[8px] leading-tight font-mono">{cals > 0 ? `${cals}` : '-'}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'trends' && (
          <div className="space-y-4">
            <div className="bg-slate-900/80 p-4 rounded-2xl border border-slate-800">
              <h2 className="text-sm font-bold text-slate-200 mb-3 flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-emerald-400" /> 直近のカロリー推移
              </h2>
              <div className="h-40 flex items-end justify-between gap-2 pt-6 pb-2 border-b border-slate-800">
                {Object.keys(data).sort().map(d => {
                  const dayItem = data[d];
                  const cals = dayItem?.meals.reduce((acc, m) => acc + m.items.reduce((s, it) => s + it.calories, 0), 0) || 0;
                  const heightPercent = Math.min(100, Math.round((cals / 3000) * 100));

                  return (
                    <div key={d} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                      <div
                        style={{ height: `${heightPercent}%` }}
                        className={`w-full max-w-[24px] rounded-t-md transition-all ${
                          Math.abs(cals - TARGET_CALORIES) <= TARGET_CALORIES * 0.1
                            ? 'bg-emerald-500'
                            : 'bg-amber-500'
                        }`}
                      />
                      <span className="text-[9px] text-slate-400">{d.slice(8)}日</span>
                    </div>
                  );
                })}
              </div>
              <p className="text-[10px] text-slate-500 mt-2 text-right">目標: {TARGET_CALORIES} kcal</p>
            </div>
          </div>
        )}
      </main>

      {/* スキャンモーダル（API連携・シミュレーション） */}
      {isScannerOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex flex-col justify-end">
          <div className="bg-slate-900 border-t border-slate-800 rounded-t-3xl p-5 space-y-4 max-w-md mx-auto w-full animate-in slide-in-from-bottom duration-200">
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-sm text-white flex items-center gap-2">
                <Camera className="w-4 h-4 text-emerald-400" /> バーコード読み取り
              </h3>
              <button onClick={() => setIsScannerOpen(false)} className="p-1 text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            {isScanningApi ? (
              <div className="py-8 text-center space-y-2">
                <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto" />
                <p className="text-xs text-slate-400">Open Food Facts API 照会中...</p>
              </div>
            ) : scannedFood ? (
              <div className="space-y-3 bg-slate-950 p-4 rounded-xl border border-slate-800">
                <div>
                  <span className="text-[10px] text-emerald-400 font-mono">JAN: {scannedFood.barcode}</span>
                  <h4 className="font-bold text-sm text-white">{scannedFood.name}</h4>
                </div>
                <div className="grid grid-cols-4 gap-1 text-center py-2 bg-slate-900/60 rounded-lg text-[11px]">
                  <div><span className="text-slate-500 block text-[9px]">熱量</span><span className="font-bold">{scannedFood.calories}</span>kcal</div>
                  <div><span className="text-emerald-400 block text-[9px]">P</span><span className="font-bold">{scannedFood.protein}</span>g</div>
                  <div><span className="text-amber-400 block text-[9px]">F</span><span className="font-bold">{scannedFood.fat}</span>g</div>
                  <div><span className="text-sky-400 block text-[9px]">C</span><span className="font-bold">{scannedFood.carbs}</span>g</div>
                </div>
                <button
                  onClick={() => addFoodToMeal(scannedFood)}
                  className="w-full py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl text-xs flex items-center justify-center gap-1 shadow-lg shadow-emerald-500/20"
                >
                  <CheckCircle2 className="w-4 h-4" /> この食事を追加
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-slate-400">
                  サンプル食品をタップすると、JANコードからAPI栄養素を取得します:
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {SAMPLE_BARCODES.map(sb => (
                    <button
                      key={sb.barcode}
                      onClick={() => handleScanSimulation(sb)}
                      className="p-2.5 bg-slate-800/80 hover:bg-slate-800 border border-slate-700/60 rounded-xl text-left transition-all"
                    >
                      <p className="text-xs font-bold text-slate-200 truncate">{sb.name}</p>
                      <p className="text-[10px] text-slate-400 font-mono">{sb.calories} kcal</p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
