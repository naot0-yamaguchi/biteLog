import { useState, useMemo, useEffect } from 'react';
import {
  Calendar as CalendarIcon,
  BarChart3,
  Plus,
  ChevronLeft,
  ChevronRight,
  X,
  Check,
  Edit2,
  Trash2,
  Utensils,
  Scale,
  Search,
  BookOpen
} from 'lucide-react';
import { PRESET_FOODS, type FoodBaseNutrition } from './presetFoods';

interface FoodItem {
  id: string;
  name: string;
  amountGrams?: number;
  calories: number;
  protein: number;
  fat: number;
  carbs: number;
  barcode?: string;
  basePer100g?: {
    calories: number;
    protein: number;
    fat: number;
    carbs: number;
  };
}

interface MealRecord {
  id: string;
  mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  time: string;
  items: FoodItem[];
}

interface DayData {
  date: string;
  meals: MealRecord[];
}

const TARGET_CALORIES = 2150;
const TARGET_PROTEIN = 140;
const TARGET_FAT = 55;
const TARGET_CARBS = 270;

const STORAGE_KEY = 'bitelog_records_v1';
const USER_DICT_KEY = 'bitelog_user_dictionary_v1';

const getTodayString = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const generateId = (prefix: string) => `${prefix}_${crypto.randomUUID()}`;

export default function App() {
  const [currentDate, setCurrentDate] = useState<string>(getTodayString);
  const [activeTab, setActiveTab] = useState<'daily' | 'calendar' | 'trends'>('daily');

  // 食事記録データ
  const [data, setData] = useState<Record<string, DayData>>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  // ユーザー追加・上書き辞書
  const [userDict, setUserDict] = useState<Record<string, FoodBaseNutrition>>(() => {
    try {
      const saved = localStorage.getItem(USER_DICT_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {
      console.error('Storage save error:', e);
    }
  }, [data]);

  useEffect(() => {
    try {
      localStorage.setItem(USER_DICT_KEY, JSON.stringify(userDict));
    } catch (e) {
      console.error('User dict save error:', e);
    }
  }, [userDict]);

  // モーダル管理
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isDictModalOpen, setIsDictModalOpen] = useState(false);
  const [selectedMealType, setSelectedMealType] = useState<MealRecord['mealType']>('lunch');
  const [searchCodeInput, setSearchCodeInput] = useState('');

  // 辞書編集用の状態
  const [dictEditingKey, setDictEditingKey] = useState<string | null>(null);
  const [dictForm, setDictForm] = useState<{
    key: string;
    name: string;
    defaultGrams: number;
    calories: number;
    protein: number;
    fat: number;
    carbs: number;
  }>({
    key: '',
    name: '',
    defaultGrams: 100,
    calories: 0,
    protein: 0,
    fat: 0,
    carbs: 0
  });

  // 編集モーダル用の状態（記録済みアイテム）
  const [editingItem, setEditingItem] = useState<{
    mealType: MealRecord['mealType'];
    food: FoodItem;
  } | null>(null);

  // 食事入力フォーム状態
  const [formFood, setFormFood] = useState<FoodItem>({
    id: '',
    name: '',
    amountGrams: 100,
    calories: 0,
    protein: 0,
    fat: 0,
    carbs: 0
  });

  const currentDay = useMemo(() => {
    return data[currentDate] || { date: currentDate, meals: [] };
  }, [data, currentDate]);

  const dailyTotals = useMemo(() => {
    let cals = 0, p = 0, f = 0, c = 0;
    currentDay.meals.forEach(meal => {
      meal.items.forEach(item => {
        cals += Number(item.calories) || 0;
        p += Number(item.protein) || 0;
        f += Number(item.fat) || 0;
        c += Number(item.carbs) || 0;
      });
    });
    return { cals, p: Math.round(p), f: Math.round(f), c: Math.round(c) };
  }, [currentDay]);

  // 辞書全体の統合リスト（プリセット＋ユーザー辞書）
  const allDictionaryFoods = useMemo(() => {
    const combined: Record<string, FoodBaseNutrition & { isUserCustom?: boolean }> = {};
    Object.entries(PRESET_FOODS).forEach(([key, val]) => {
      combined[key] = { ...val, isUserCustom: false };
    });
    Object.entries(userDict).forEach(([key, val]) => {
      combined[key] = { ...val, isUserCustom: true };
    });
    return combined;
  }, [userDict]);

  const getDayStatus = (cals: number) => {
    if (cals === 0) return { label: '未記録', dotColor: 'bg-stone-600', textColor: 'text-stone-400' };
    const diff = Math.abs(cals - TARGET_CALORIES);
    if (diff <= TARGET_CALORIES * 0.1) {
      return { label: '適正', dotColor: 'bg-emerald-500', textColor: 'text-emerald-400' };
    } else if (diff <= TARGET_CALORIES * 0.25) {
      return { label: '注意', dotColor: 'bg-amber-400', textColor: 'text-amber-400' };
    }
    return { label: '過剰 / 不足', dotColor: 'bg-orange-500', textColor: 'text-orange-400' };
  };

  // グラム数に応じた自動再計算
  const handleGramsChange = (
    grams: number,
    target: FoodItem,
    setter: (updated: FoodItem) => void
  ) => {
    const validGrams = Math.max(0, grams);
    const base = target.basePer100g || {
      calories: target.amountGrams ? (target.calories / target.amountGrams) * 100 : target.calories,
      protein: target.amountGrams ? (target.protein / target.amountGrams) * 100 : target.protein,
      fat: target.amountGrams ? (target.fat / target.amountGrams) * 100 : target.fat,
      carbs: target.amountGrams ? (target.carbs / target.amountGrams) * 100 : target.carbs
    };

    const ratio = validGrams / 100;
    setter({
      ...target,
      amountGrams: validGrams,
      basePer100g: base,
      calories: Math.round(base.calories * ratio),
      protein: Math.round(base.protein * ratio * 10) / 10,
      fat: Math.round(base.fat * ratio * 10) / 10,
      carbs: Math.round(base.carbs * ratio * 10) / 10
    });
  };

  // 辞書からの即時適用（0ms）
  const applyPresetOrCode = (key: string) => {
    const match = userDict[key] || PRESET_FOODS[key];
    if (match) {
      const g = match.defaultGrams || 100;
      const ratio = g / 100;
      setFormFood({
        id: generateId('f'),
        name: match.name,
        amountGrams: g,
        calories: Math.round(match.calories * ratio),
        protein: Math.round(match.protein * ratio * 10) / 10,
        fat: Math.round(match.fat * ratio * 10) / 10,
        carbs: Math.round(match.carbs * ratio * 10) / 10,
        barcode: key.match(/^\d+$/) ? key : undefined,
        basePer100g: {
          calories: match.calories,
          protein: match.protein,
          fat: match.fat,
          carbs: match.carbs
        }
      });
      setSearchCodeInput('');
      return true;
    }
    return false;
  };

  const handleSearchCode = () => {
    const code = searchCodeInput.trim();
    if (!code) return;

    const found = applyPresetOrCode(code);
    if (!found) {
      setFormFood({
        id: generateId('f'),
        name: '',
        amountGrams: 100,
        calories: 0,
        protein: 0,
        fat: 0,
        carbs: 0,
        barcode: code
      });
    }
    setSearchCodeInput('');
  };

  // 食事追加・保存
  const saveFoodToMeal = (food: FoodItem, targetType: MealRecord['mealType']) => {
    const updatedMeals = [...currentDay.meals];
    const targetMeal = updatedMeals.find(m => m.mealType === targetType);

    const grams = Number(food.amountGrams) || 100;
    const completeFood: FoodItem = {
      ...food,
      id: food.id || generateId('f'),
      amountGrams: grams,
      calories: Number(food.calories) || 0,
      protein: Number(food.protein) || 0,
      fat: Number(food.fat) || 0,
      carbs: Number(food.carbs) || 0
    };

    // JANコードがあればユーザー辞書に100g換算で保存
    if (completeFood.barcode && completeFood.name.trim()) {
      const ratio = grams > 0 ? 100 / grams : 1;
      setUserDict(prev => ({
        ...prev,
        [completeFood.barcode!]: {
          name: completeFood.name,
          defaultGrams: grams,
          calories: Math.round(completeFood.calories * ratio),
          protein: Math.round(completeFood.protein * ratio * 10) / 10,
          fat: Math.round(completeFood.fat * ratio * 10) / 10,
          carbs: Math.round(completeFood.carbs * ratio * 10) / 10
        }
      }));
    }

    if (targetMeal) {
      targetMeal.items.push(completeFood);
    } else {
      updatedMeals.push({
        id: generateId('m'),
        mealType: targetType,
        time: new Date().toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' }),
        items: [completeFood]
      });
    }

    setData(prev => ({
      ...prev,
      [currentDate]: {
        ...currentDay,
        meals: updatedMeals
      }
    }));

    setIsAddModalOpen(false);
  };

  // 食事の更新（記録済み）
  const updateFoodItem = () => {
    if (!editingItem) return;

    const updatedMeals = currentDay.meals.map(meal => {
      if (meal.mealType === editingItem.mealType) {
        return {
          ...meal,
          items: meal.items.map(item => item.id === editingItem.food.id ? {
            ...editingItem.food,
            amountGrams: Number(editingItem.food.amountGrams) || 100,
            calories: Number(editingItem.food.calories) || 0,
            protein: Number(editingItem.food.protein) || 0,
            fat: Number(editingItem.food.fat) || 0,
            carbs: Number(editingItem.food.carbs) || 0
          } : item)
        };
      }
      return meal;
    });

    setData(prev => ({
      ...prev,
      [currentDate]: {
        ...currentDay,
        meals: updatedMeals
      }
    }));

    setEditingItem(null);
  };

  const deleteFoodItem = (mealType: MealRecord['mealType'], foodId: string) => {
    const updatedMeals = currentDay.meals
      .map(meal => {
        if (meal.mealType === mealType) {
          return {
            ...meal,
            items: meal.items.filter(item => item.id !== foodId)
          };
        }
        return meal;
      })
      .filter(meal => meal.items.length > 0);

    setData(prev => ({
      ...prev,
      [currentDate]: {
        ...currentDay,
        meals: updatedMeals
      }
    }));

    setEditingItem(null);
  };

  // 辞書への保存（新規または更新）
  const handleSaveToDictionary = () => {
    if (!dictForm.name.trim()) return;
    const finalKey = dictForm.key.trim() || generateId('custom_food');

    setUserDict(prev => ({
      ...prev,
      [finalKey]: {
        name: dictForm.name.trim(),
        defaultGrams: Number(dictForm.defaultGrams) || 100,
        calories: Number(dictForm.calories) || 0,
        protein: Number(dictForm.protein) || 0,
        fat: Number(dictForm.fat) || 0,
        carbs: Number(dictForm.carbs) || 0
      }
    }));

    setDictEditingKey(null);
    setDictForm({
      key: '',
      name: '',
      defaultGrams: 100,
      calories: 0,
      protein: 0,
      fat: 0,
      carbs: 0
    });
  };

  // 辞書アイテムの削除
  const handleDeleteFromDictionary = (key: string) => {
    setUserDict(prev => {
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
    if (dictEditingKey === key) {
      setDictEditingKey(null);
    }
  };

  const progressPercent = Math.min(100, Math.round((dailyTotals.cals / TARGET_CALORIES) * 100));

  return (
    <div className="max-w-md mx-auto min-h-screen bg-[#141416] text-[#E4E4E7] flex flex-col pb-28 selection:bg-orange-500/30">
      {/* 上部ヘッダー */}
      <header className="sticky top-0 z-30 bg-[#141416]/95 backdrop-blur-md px-5 py-3.5 border-b border-stone-800/60 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-full bg-orange-500/15 text-orange-400 flex items-center justify-center">
            <Utensils className="w-4 h-4" />
          </div>
          <span className="font-semibold text-sm tracking-tight text-stone-100">BiteLog</span>
        </div>

        <div className="flex items-center gap-2">
          <nav className="flex bg-stone-900 rounded-full p-0.5 border border-stone-800">
            {(['daily', 'calendar', 'trends'] as const).map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-3 py-1 text-xs font-medium rounded-full transition-all ${
                  activeTab === tab ? 'bg-stone-800 text-stone-100 shadow-sm' : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                {tab === 'daily' ? '今日' : tab === 'calendar' ? 'カレンダー' : '推移'}
              </button>
            ))}
          </nav>

          {/* 辞書マスタ管理ボタン */}
          <button
            onClick={() => setIsDictModalOpen(true)}
            title="食品辞書を管理"
            className="p-1.5 rounded-full bg-stone-900 border border-stone-800 text-stone-400 hover:text-orange-400 transition-colors"
          >
            <BookOpen className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* メインコンテンツ */}
      <main className="p-4 flex-1 space-y-4">
        {activeTab === 'daily' && (
          <>
            {/* 日付切り替えバー */}
            <div className="flex items-center justify-between px-2 py-1">
              <button
                onClick={() => {
                  const d = new Date(currentDate);
                  d.setDate(d.getDate() - 1);
                  setCurrentDate(d.toISOString().split('T')[0]);
                }}
                className="p-1.5 rounded-full hover:bg-stone-850 text-stone-400 hover:text-stone-200"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <div className="text-center">
                <p className="text-sm font-semibold tracking-tight text-stone-200">
                  {currentDate === getTodayString() ? '今日' : currentDate}
                </p>
                <span className="text-[11px] text-stone-400 font-normal">{currentDate}</span>
              </div>
              <button
                onClick={() => {
                  const d = new Date(currentDate);
                  d.setDate(d.getDate() + 1);
                  setCurrentDate(d.toISOString().split('T')[0]);
                }}
                className="p-1.5 rounded-full hover:bg-stone-850 text-stone-400 hover:text-stone-200"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            {/* カロリーサマリー */}
            <div className="bg-[#1C1C1E] p-5 rounded-2xl border border-stone-800/80 shadow-sm space-y-4">
              <div className="flex justify-between items-baseline">
                <div>
                  <span className="text-3xl font-bold tracking-tight text-stone-100">{dailyTotals.cals}</span>
                  <span className="text-xs text-stone-400 ml-1.5">/ {TARGET_CALORIES} kcal</span>
                </div>
                <div className="flex items-center gap-1.5 text-xs">
                  <span className={`w-2 h-2 rounded-full ${getDayStatus(dailyTotals.cals).dotColor}`} />
                  <span className={getDayStatus(dailyTotals.cals).textColor}>{getDayStatus(dailyTotals.cals).label}</span>
                </div>
              </div>

              {/* プログレスバー */}
              <div className="w-full h-2 bg-stone-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-orange-400 to-amber-300 rounded-full transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>

              {/* PFC バランス */}
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-stone-800/60 text-center">
                <div className="bg-stone-900/40 py-2 rounded-xl">
                  <span className="text-[10px] text-stone-400 block mb-0.5">タンパク質 (P)</span>
                  <span className="text-xs font-semibold text-stone-200">{dailyTotals.p}</span>
                  <span className="text-[10px] text-stone-400 ml-0.5">/ {TARGET_PROTEIN}g</span>
                </div>
                <div className="bg-stone-900/40 py-2 rounded-xl">
                  <span className="text-[10px] text-stone-400 block mb-0.5">脂質 (F)</span>
                  <span className="text-xs font-semibold text-stone-200">{dailyTotals.f}</span>
                  <span className="text-[10px] text-stone-400 ml-0.5">/ {TARGET_FAT}g</span>
                </div>
                <div className="bg-stone-900/40 py-2 rounded-xl">
                  <span className="text-[10px] text-stone-400 block mb-0.5">炭水化物 (C)</span>
                  <span className="text-xs font-semibold text-stone-200">{dailyTotals.c}</span>
                  <span className="text-[10px] text-stone-400 ml-0.5">/ {TARGET_CARBS}g</span>
                </div>
              </div>
            </div>

            {/* 食事区分リスト */}
            <div className="space-y-3">
              {(['breakfast', 'lunch', 'dinner', 'snack'] as const).map(type => {
                const labelMap = { breakfast: '朝食', lunch: '昼食', dinner: '夕食', snack: '間食' };
                const meal = currentDay.meals.find(m => m.mealType === type);

                return (
                  <div key={type} className="bg-[#1C1C1E] rounded-2xl p-4 border border-stone-800/70">
                    <div className="flex justify-between items-center mb-2.5">
                      <span className="text-xs font-semibold text-stone-300">{labelMap[type]}</span>
                      <button
                        onClick={() => {
                          setSelectedMealType(type);
                          setFormFood({
                            id: '',
                            name: '',
                            amountGrams: 100,
                            calories: 0,
                            protein: 0,
                            fat: 0,
                            carbs: 0
                          });
                          setIsAddModalOpen(true);
                        }}
                        className="text-[11px] text-orange-400 hover:text-orange-300 flex items-center gap-1 bg-orange-500/10 hover:bg-orange-500/15 px-2.5 py-1 rounded-full transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" /> 記録する
                      </button>
                    </div>

                    {meal && meal.items.length > 0 ? (
                      <div className="space-y-2">
                        {meal.items.map(item => (
                          <div
                            key={item.id}
                            onClick={() => setEditingItem({ mealType: type, food: { ...item } })}
                            className="flex justify-between items-center text-xs p-2.5 rounded-xl bg-stone-900/80 hover:bg-stone-850 cursor-pointer border border-stone-800/40 transition-colors"
                          >
                            <div className="flex-1 pr-2">
                              <div className="flex items-center gap-1.5">
                                <p className="font-medium text-stone-200">{item.name}</p>
                                {item.amountGrams && (
                                  <span className="text-[10px] text-stone-400 bg-stone-800 px-1.5 py-0.2 rounded">
                                    {item.amountGrams}g
                                  </span>
                                )}
                              </div>
                              <p className="text-[10px] text-stone-400 mt-0.5">
                                P {item.protein}g · F {item.fat}g · C {item.carbs}g
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-stone-300">{item.calories} kcal</span>
                              <Edit2 className="w-3.5 h-3.5 text-stone-400" />
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[11px] text-stone-400 py-1">記録なし</p>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* カレンダー */}
        {activeTab === 'calendar' && (
          <div className="bg-[#1C1C1E] p-5 rounded-2xl border border-stone-800/80">
            <h2 className="text-xs font-semibold text-stone-300 mb-4 flex items-center gap-2">
              <CalendarIcon className="w-4 h-4 text-orange-400" /> 日別ステータス
            </h2>
            <div className="grid grid-cols-7 gap-1.5 text-center text-[10px]">
              {['日', '月', '火', '水', '木', '金', '土'].map((d, i) => (
                <div key={i} className="text-stone-400 font-medium py-1">{d}</div>
              ))}
              {Array.from({ length: 30 }).map((_, i) => {
                const dayNum = i + 1;
                const dStr = `2026-11-${String(dayNum).padStart(2, '0')}`;
                const dayItem = data[dStr];
                const cals = dayItem?.meals.reduce((acc, m) => acc + m.items.reduce((s, it) => s + (Number(it.calories) || 0), 0), 0) || 0;
                const st = getDayStatus(cals);

                return (
                  <button
                    key={dayNum}
                    onClick={() => {
                      setCurrentDate(dStr);
                      setActiveTab('daily');
                    }}
                    className={`h-12 rounded-xl border flex flex-col items-center justify-between p-1.5 transition-all ${
                      currentDate === dStr
                        ? 'border-orange-500 bg-orange-500/10'
                        : 'border-stone-800/60 bg-stone-900/40 hover:bg-stone-850'
                    }`}
                  >
                    <span className="font-medium text-stone-300">{dayNum}</span>
                    <span className="text-[8px] font-mono text-stone-400">{cals > 0 ? `${cals}` : '-'}</span>
                    <span className={`w-1.5 h-1.5 rounded-full ${st.dotColor}`} />
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 推移グラフ */}
        {activeTab === 'trends' && (
          <div className="bg-[#1C1C1E] p-5 rounded-2xl border border-stone-800/80 space-y-4">
            <h2 className="text-xs font-semibold text-stone-300 flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-orange-400" /> 摂取カロリー推移
            </h2>
            {Object.keys(data).length === 0 ? (
              <p className="text-xs text-stone-400 py-8 text-center">記録データがまだありません</p>
            ) : (
              <div className="h-44 flex items-end justify-between gap-2 pt-6 pb-2 border-b border-stone-800">
                {Object.keys(data).sort().map(d => {
                  const dayItem = data[d];
                  const cals = dayItem?.meals.reduce((acc, m) => acc + m.items.reduce((s, it) => s + (Number(it.calories) || 0), 0), 0) || 0;
                  const heightPercent = Math.min(100, Math.round((cals / 3000) * 100));

                  return (
                    <div key={d} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                      <div
                        style={{ height: `${heightPercent}%` }}
                        className={`w-full max-w-[20px] rounded-t-sm transition-all ${
                          Math.abs(cals - TARGET_CALORIES) <= TARGET_CALORIES * 0.1
                            ? 'bg-emerald-500/80'
                            : 'bg-orange-400/80'
                        }`}
                      />
                      <span className="text-[9px] text-stone-400">{d.slice(8)}日</span>
                    </div>
                  );
                })}
              </div>
            )}
            <p className="text-[10px] text-stone-400 text-right">目標: {TARGET_CALORIES} kcal</p>
          </div>
        )}
      </main>

      {/* 食事記録モーダル */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex flex-col justify-end">
          <div className="bg-[#1C1C1E] border-t border-stone-800 rounded-t-3xl p-5 space-y-4 max-w-md mx-auto w-full max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center">
              <h3 className="font-semibold text-sm text-stone-100 flex items-center gap-2">
                <Utensils className="w-4 h-4 text-orange-400" /> 食事の記録
              </h3>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="p-1 text-stone-400 hover:text-stone-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 定番食材クイック選択チップ */}
            <div>
              <div className="flex justify-between items-center mb-1.5">
                <span className="text-[10px] text-stone-400">辞書からクイック入力:</span>
                <button
                  type="button"
                  onClick={() => {
                    setIsAddModalOpen(false);
                    setIsDictModalOpen(true);
                  }}
                  className="text-[10px] text-orange-400 hover:underline"
                >
                  辞書を編集
                </button>
              </div>
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {Object.entries(allDictionaryFoods).map(([key, item]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => applyPresetOrCode(key)}
                    className="text-[11px] bg-stone-900 hover:bg-stone-800 text-stone-300 px-2.5 py-1 rounded-lg border border-stone-800 whitespace-nowrap active:scale-95 transition-all"
                  >
                    {item.name}
                  </button>
                ))}
              </div>
            </div>

            {/* JANコード照会欄 */}
            <div className="flex gap-2">
              <input
                type="text"
                value={searchCodeInput}
                onChange={e => setSearchCodeInput(e.target.value)}
                placeholder="JANコード入力 (例: 4901002139045)"
                className="flex-1 bg-stone-900 border border-stone-800 rounded-xl px-3 py-2 text-xs text-stone-200 placeholder:text-stone-500 focus:outline-none focus:border-stone-600 font-mono"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSearchCode();
                }}
              />
              <button
                type="button"
                onClick={handleSearchCode}
                className="px-3.5 py-2 bg-stone-800 hover:bg-stone-750 text-stone-200 text-xs rounded-xl font-medium flex items-center gap-1 active:scale-95 transition-all"
              >
                <Search className="w-3.5 h-3.5" /> 照会
              </button>
            </div>

            {/* 食事入力フォーム */}
            <div className="space-y-3 pt-1">
              <div className="flex gap-2">
                <div className="flex-1">
                  <label className="text-[11px] text-stone-400 block mb-1">品名</label>
                  <input
                    type="text"
                    value={formFood.name}
                    onChange={e => setFormFood({ ...formFood, name: e.target.value })}
                    placeholder="例: プロテインパウダー"
                    className="w-full bg-stone-900 border border-stone-800 rounded-xl px-3 py-2 text-xs text-stone-200 focus:outline-none focus:border-stone-600"
                  />
                </div>
                <div className="w-24">
                  <label className="text-[11px] text-orange-400 block mb-1 flex items-center gap-1 font-medium">
                    <Scale className="w-3 h-3" /> 分量 (g)
                  </label>
                  <input
                    type="number"
                    value={formFood.amountGrams || ''}
                    placeholder="100"
                    onChange={e => handleGramsChange(Number(e.target.value), formFood, setFormFood)}
                    className="w-full bg-stone-900 border border-orange-500/50 rounded-xl px-3 py-2 text-xs text-orange-200 text-center focus:outline-none focus:border-orange-400"
                  />
                </div>
              </div>

              {/* クイックg選択 */}
              <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                {[15, 20, 30, 50, 100, 150, 200].map(g => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => handleGramsChange(g, formFood, setFormFood)}
                    className={`text-[10px] px-2 py-0.5 rounded-lg border transition-colors ${
                      formFood.amountGrams === g
                        ? 'bg-orange-500/20 text-orange-400 border-orange-500/40 font-semibold'
                        : 'bg-stone-900 text-stone-400 border-stone-800 hover:text-stone-300'
                    }`}
                  >
                    {g}g
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-4 gap-2">
                <div>
                  <label className="text-[10px] text-stone-400 block mb-1">kcal</label>
                  <input
                    type="number"
                    value={formFood.calories || ''}
                    onChange={e => setFormFood({ ...formFood, calories: Number(e.target.value) })}
                    className="w-full bg-stone-900 border border-stone-800 rounded-xl p-2 text-xs text-stone-200 text-center"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-stone-400 block mb-1">P (g)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={formFood.protein || ''}
                    onChange={e => setFormFood({ ...formFood, protein: Number(e.target.value) })}
                    className="w-full bg-stone-900 border border-stone-800 rounded-xl p-2 text-xs text-stone-200 text-center"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-stone-400 block mb-1">F (g)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={formFood.fat || ''}
                    onChange={e => setFormFood({ ...formFood, fat: Number(e.target.value) })}
                    className="w-full bg-stone-900 border border-stone-800 rounded-xl p-2 text-xs text-stone-200 text-center"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-stone-400 block mb-1">C (g)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={formFood.carbs || ''}
                    onChange={e => setFormFood({ ...formFood, carbs: Number(e.target.value) })}
                    className="w-full bg-stone-900 border border-stone-800 rounded-xl p-2 text-xs text-stone-200 text-center"
                  />
                </div>
              </div>

              <button
                type="button"
                disabled={!formFood.name.trim()}
                onClick={() => saveFoodToMeal(formFood, selectedMealType)}
                className="w-full py-3 bg-orange-500 hover:bg-orange-400 disabled:opacity-50 text-stone-950 font-semibold rounded-xl text-xs flex items-center justify-center gap-1.5 transition-colors mt-2"
              >
                <Check className="w-4 h-4" /> 記録に追加
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 食品辞書マスタ管理モーダル */}
      {isDictModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex flex-col justify-end">
          <div className="bg-[#1C1C1E] border-t border-stone-800 rounded-t-3xl p-5 space-y-4 max-w-md mx-auto w-full max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center">
              <h3 className="font-semibold text-sm text-stone-100 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-orange-400" /> 食品辞書の管理
              </h3>
              <button
                onClick={() => {
                  setIsDictModalOpen(false);
                  setDictEditingKey(null);
                }}
                className="p-1 text-stone-400 hover:text-stone-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 辞書追加 / 編集フォーム */}
            <div className="bg-stone-900/90 border border-stone-800 rounded-2xl p-3.5 space-y-3">
              <span className="text-[11px] font-semibold text-stone-300 block">
                {dictEditingKey ? '食品の編集' : '新しい食品を辞書に追加'}
              </span>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-stone-400 block mb-1">品名</label>
                  <input
                    type="text"
                    value={dictForm.name}
                    onChange={e => setDictForm({ ...dictForm, name: e.target.value })}
                    placeholder="例: マイプロテイン"
                    className="w-full bg-[#1C1C1E] border border-stone-800 rounded-xl px-2.5 py-1.5 text-xs text-stone-200"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-stone-400 block mb-1">JANコード / ID (任意)</label>
                  <input
                    type="text"
                    value={dictForm.key}
                    onChange={e => setDictForm({ ...dictForm, key: e.target.value })}
                    placeholder="例: 490100..."
                    disabled={!!dictEditingKey}
                    className="w-full bg-[#1C1C1E] border border-stone-800 rounded-xl px-2.5 py-1.5 text-xs text-stone-200 disabled:opacity-50"
                  />
                </div>
              </div>

              <div className="grid grid-cols-5 gap-1.5 text-center">
                <div>
                  <label className="text-[9px] text-stone-400 block mb-1">基準g</label>
                  <input
                    type="number"
                    value={dictForm.defaultGrams || ''}
                    onChange={e => setDictForm({ ...dictForm, defaultGrams: Number(e.target.value) })}
                    className="w-full bg-[#1C1C1E] border border-stone-800 rounded-lg p-1 text-xs text-stone-200 text-center"
                  />
                </div>
                <div>
                  <label className="text-[9px] text-stone-400 block mb-1">kcal/100g</label>
                  <input
                    type="number"
                    value={dictForm.calories || ''}
                    onChange={e => setDictForm({ ...dictForm, calories: Number(e.target.value) })}
                    className="w-full bg-[#1C1C1E] border border-stone-800 rounded-lg p-1 text-xs text-stone-200 text-center"
                  />
                </div>
                <div>
                  <label className="text-[9px] text-stone-400 block mb-1">P (g)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={dictForm.protein || ''}
                    onChange={e => setDictForm({ ...dictForm, protein: Number(e.target.value) })}
                    className="w-full bg-[#1C1C1E] border border-stone-800 rounded-lg p-1 text-xs text-stone-200 text-center"
                  />
                </div>
                <div>
                  <label className="text-[9px] text-stone-400 block mb-1">F (g)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={dictForm.fat || ''}
                    onChange={e => setDictForm({ ...dictForm, fat: Number(e.target.value) })}
                    className="w-full bg-[#1C1C1E] border border-stone-800 rounded-lg p-1 text-xs text-stone-200 text-center"
                  />
                </div>
                <div>
                  <label className="text-[9px] text-stone-400 block mb-1">C (g)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={dictForm.carbs || ''}
                    onChange={e => setDictForm({ ...dictForm, carbs: Number(e.target.value) })}
                    className="w-full bg-[#1C1C1E] border border-stone-800 rounded-lg p-1 text-xs text-stone-200 text-center"
                  />
                </div>
              </div>

              <div className="flex gap-2 pt-1">
                {dictEditingKey && (
                  <button
                    type="button"
                    onClick={() => {
                      setDictEditingKey(null);
                      setDictForm({ key: '', name: '', defaultGrams: 100, calories: 0, protein: 0, fat: 0, carbs: 0 });
                    }}
                    className="flex-1 py-1.5 bg-stone-800 text-stone-300 rounded-xl text-xs"
                  >
                    キャンセル
                  </button>
                )}
                <button
                  type="button"
                  disabled={!dictForm.name.trim()}
                  onClick={handleSaveToDictionary}
                  className="flex-1 py-1.5 bg-orange-500 hover:bg-orange-400 disabled:opacity-50 text-stone-950 font-semibold rounded-xl text-xs flex items-center justify-center gap-1"
                >
                  <Check className="w-3.5 h-3.5" /> {dictEditingKey ? '辞書を更新' : '辞書に保存'}
                </button>
              </div>
            </div>

            {/* 辞書一覧 */}
            <div className="space-y-2">
              <span className="text-[10px] text-stone-400 block">登録済み食品一覧:</span>
              <div className="space-y-1.5 max-h-60 overflow-y-auto pr-0.5">
                {Object.entries(allDictionaryFoods).map(([key, item]) => (
                  <div
                    key={key}
                    className="flex justify-between items-center p-2 rounded-xl bg-stone-900 border border-stone-800/60 text-xs"
                  >
                    <div className="flex-1 pr-2">
                      <div className="flex items-center gap-1.5">
                        <span className="font-medium text-stone-200">{item.name}</span>
                        {item.isUserCustom && (
                          <span className="text-[9px] bg-orange-500/20 text-orange-400 px-1 py-0.2 rounded">カスタム</span>
                        )}
                      </div>
                      <p className="text-[10px] text-stone-400 mt-0.5">
                        100gあたり: {item.calories} kcal · P {item.protein}g · F {item.fat}g · C {item.carbs}g
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setDictEditingKey(key);
                          setDictForm({
                            key,
                            name: item.name,
                            defaultGrams: item.defaultGrams,
                            calories: item.calories,
                            protein: item.protein,
                            fat: item.fat,
                            carbs: item.carbs
                          });
                        }}
                        className="p-1 text-stone-400 hover:text-stone-200"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      {item.isUserCustom && (
                        <button
                          type="button"
                          onClick={() => handleDeleteFromDictionary(key)}
                          className="p-1 text-stone-400 hover:text-red-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 編集・削除モーダル（記録済み） */}
      {editingItem && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex flex-col justify-end">
          <div className="bg-[#1C1C1E] border-t border-stone-800 rounded-t-3xl p-5 space-y-4 max-w-md mx-auto w-full">
            <div className="flex justify-between items-center">
              <h3 className="font-semibold text-sm text-stone-100 flex items-center gap-2">
                <Edit2 className="w-4 h-4 text-orange-400" /> 食事の編集
              </h3>
              <button onClick={() => setEditingItem(null)} className="p-1 text-stone-400 hover:text-stone-200">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="flex gap-2">
                <div className="flex-1">
                  <label className="text-[11px] text-stone-400 block mb-1">品名</label>
                  <input
                    type="text"
                    value={editingItem.food.name}
                    onChange={e => setEditingItem({
                      ...editingItem,
                      food: { ...editingItem.food, name: e.target.value }
                    })}
                    className="w-full bg-stone-900 border border-stone-800 rounded-xl px-3 py-2 text-xs text-stone-200"
                  />
                </div>
                <div className="w-24">
                  <label className="text-[11px] text-orange-400 block mb-1 flex items-center gap-1 font-medium">
                    <Scale className="w-3 h-3" /> 分量 (g)
                  </label>
                  <input
                    type="number"
                    value={editingItem.food.amountGrams || ''}
                    placeholder="100"
                    onChange={e => handleGramsChange(Number(e.target.value), editingItem.food, (updated) => {
                      setEditingItem({ ...editingItem, food: updated });
                    })}
                    className="w-full bg-stone-900 border border-orange-500/50 rounded-xl px-3 py-2 text-xs text-orange-200 text-center"
                  />
                </div>
              </div>

              {/* クイックg選択 */}
              <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                {[15, 20, 30, 50, 100, 150, 200].map(g => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => handleGramsChange(g, editingItem.food, (updated) => {
                      setEditingItem({ ...editingItem, food: updated });
                    })}
                    className={`text-[10px] px-2 py-0.5 rounded-lg border transition-colors ${
                      editingItem.food.amountGrams === g
                        ? 'bg-orange-500/20 text-orange-400 border-orange-500/40 font-semibold'
                        : 'bg-stone-900 text-stone-400 border-stone-800 hover:text-stone-300'
                    }`}
                  >
                    {g}g
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-4 gap-2">
                <div>
                  <label className="text-[10px] text-stone-400 block mb-1">kcal</label>
                  <input
                    type="number"
                    value={editingItem.food.calories}
                    onChange={e => setEditingItem({
                      ...editingItem,
                      food: { ...editingItem.food, calories: Number(e.target.value) }
                    })}
                    className="w-full bg-stone-900 border border-stone-800 rounded-xl p-2 text-xs text-stone-200 text-center"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-stone-400 block mb-1">P (g)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={editingItem.food.protein}
                    onChange={e => setEditingItem({
                      ...editingItem,
                      food: { ...editingItem.food, protein: Number(e.target.value) }
                    })}
                    className="w-full bg-stone-900 border border-stone-800 rounded-xl p-2 text-xs text-stone-200 text-center"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-stone-400 block mb-1">F (g)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={editingItem.food.fat}
                    onChange={e => setEditingItem({
                      ...editingItem,
                      food: { ...editingItem.food, fat: Number(e.target.value) }
                    })}
                    className="w-full bg-stone-900 border border-stone-800 rounded-xl p-2 text-xs text-stone-200 text-center"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-stone-400 block mb-1">C (g)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={editingItem.food.carbs}
                    onChange={e => setEditingItem({
                      ...editingItem,
                      food: { ...editingItem.food, carbs: Number(e.target.value) }
                    })}
                    className="w-full bg-stone-900 border border-stone-800 rounded-xl p-2 text-xs text-stone-200 text-center"
                  />
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => deleteFoodItem(editingItem.mealType, editingItem.food.id)}
                  className="flex-1 py-2.5 bg-stone-900 hover:bg-stone-850 border border-stone-800 text-stone-400 hover:text-red-400 font-medium rounded-xl text-xs flex items-center justify-center gap-1 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" /> 削除
                </button>
                <button
                  type="button"
                  onClick={updateFoodItem}
                  className="flex-2 py-2.5 bg-orange-500 hover:bg-orange-400 text-stone-950 font-semibold rounded-xl text-xs flex items-center justify-center gap-1 transition-colors"
                >
                  <Check className="w-3.5 h-3.5" /> 更新する
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
