import { useState, useMemo, useEffect, useRef } from "react";
import {
  Calendar as CalendarIcon,
  BarChart3,
  Plus,
  Camera,
  ChevronLeft,
  ChevronRight,
  X,
  Check,
  Edit2,
  Trash2,
  Utensils,
  ScanLine,
} from "lucide-react";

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
  mealType: "breakfast" | "lunch" | "dinner" | "snack";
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

const STORAGE_KEY = "bitelog_records_v1";

const getTodayString = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const generateId = (prefix: string) => `${prefix}_${crypto.randomUUID()}`;

// BarcodeDetector の型定義 (未対応ブラウザ・TypeScript用)
interface DetectedBarcode {
  rawValue: string;
}

interface BarcodeDetectorInstance {
  detect: (source: ImageBitmapSource) => Promise<DetectedBarcode[]>;
}

declare global {
  interface Window {
    BarcodeDetector?: new (options?: {
      formats: string[];
    }) => BarcodeDetectorInstance;
  }
}

export default function App() {
  const [currentDate, setCurrentDate] = useState<string>(getTodayString);
  const [activeTab, setActiveTab] = useState<"daily" | "calendar" | "trends">(
    "daily",
  );

  const [data, setData] = useState<Record<string, DayData>>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {
      console.error("Storage save error:", e);
    }
  }, [data]);

  // モーダル・カメラ管理
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isScanningApi, setIsScanningApi] = useState(false);
  const [selectedMealType, setSelectedMealType] =
    useState<MealRecord["mealType"]>("lunch");

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  // 編集モーダル用の状態
  const [editingItem, setEditingItem] = useState<{
    mealType: MealRecord["mealType"];
    food: FoodItem;
  } | null>(null);

  // 入力フォーム状態
  const [formFood, setFormFood] = useState<FoodItem>({
    id: "",
    name: "",
    calories: 0,
    protein: 0,
    fat: 0,
    carbs: 0,
  });

  const currentDay = useMemo(() => {
    return data[currentDate] || { date: currentDate, meals: [] };
  }, [data, currentDate]);

  const dailyTotals = useMemo(() => {
    let cals = 0,
      p = 0,
      f = 0,
      c = 0;
    currentDay.meals.forEach((meal) => {
      meal.items.forEach((item) => {
        cals += Number(item.calories) || 0;
        p += Number(item.protein) || 0;
        f += Number(item.fat) || 0;
        c += Number(item.carbs) || 0;
      });
    });
    return { cals, p: Math.round(p), f: Math.round(f), c: Math.round(c) };
  }, [currentDay]);

  const getDayStatus = (cals: number) => {
    if (cals === 0)
      return {
        label: "未記録",
        dotColor: "bg-stone-600",
        textColor: "text-stone-400",
      };
    const diff = Math.abs(cals - TARGET_CALORIES);
    if (diff <= TARGET_CALORIES * 0.1) {
      return {
        label: "適正",
        dotColor: "bg-emerald-500",
        textColor: "text-emerald-400",
      };
    } else if (diff <= TARGET_CALORIES * 0.25) {
      return {
        label: "注意",
        dotColor: "bg-amber-400",
        textColor: "text-amber-400",
      };
    }
    return {
      label: "過剰 / 不足",
      dotColor: "bg-orange-500",
      textColor: "text-orange-400",
    };
  };

  // カメラ停止処理
  const cleanupCameraTracks = () => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  const stopCamera = () => {
    cleanupCameraTracks();
    setIsCameraActive(false);
  };

  // カメラ起動 & スキャンループ
  const startCamera = async () => {
    setCameraError(null);
    setIsCameraActive(true);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();

        // BarcodeDetectorのサポート確認
        if (window.BarcodeDetector) {
          const BarcodeDetectorClass = window.BarcodeDetector;
          const barcodeDetector = new BarcodeDetectorClass({
            formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128"],
          });

          const detectLoop = async () => {
            if (!videoRef.current || !isCameraActive) return;

            try {
              if (
                videoRef.current.readyState ===
                videoRef.current.HAVE_ENOUGH_DATA
              ) {
                const barcodes = await barcodeDetector.detect(videoRef.current);
                if (barcodes.length > 0) {
                  const detectedCode = barcodes[0].rawValue;
                  stopCamera();
                  handleBarcodeSearch(detectedCode);
                  return;
                }
              }
            } catch (err) {
              console.error("Scan error:", err);
            }

            animationFrameRef.current = requestAnimationFrame(detectLoop);
          };

          animationFrameRef.current = requestAnimationFrame(detectLoop);
        } else {
          setCameraError(
            "このブラウザは標準バーコード検出に対応していません。下の入力欄からJANコードを入力してください。",
          );
        }
      }
    } catch (err: unknown) {
      console.error("Camera open error:", err);
      setCameraError(
        "カメラの起動に失敗しました。カメラの利用権限を許可してください。",
      );
      setIsCameraActive(false);
    }
  };

  // モーダルを閉じたときのクリーンアップ
  useEffect(() => {
    return () => {
      cleanupCameraTracks();
    };
  }, [isScannerOpen]);

  // 食事追加・保存
  const saveFoodToMeal = (
    food: FoodItem,
    targetType: MealRecord["mealType"],
  ) => {
    const updatedMeals = [...currentDay.meals];
    const targetMeal = updatedMeals.find((m) => m.mealType === targetType);

    const completeFood: FoodItem = {
      ...food,
      id: food.id || generateId("f"),
      calories: Number(food.calories) || 0,
      protein: Number(food.protein) || 0,
      fat: Number(food.fat) || 0,
      carbs: Number(food.carbs) || 0,
    };

    if (targetMeal) {
      targetMeal.items.push(completeFood);
    } else {
      updatedMeals.push({
        id: generateId("m"),
        mealType: targetType,
        time: new Date().toLocaleTimeString("ja-JP", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        items: [completeFood],
      });
    }

    setData((prev) => ({
      ...prev,
      [currentDate]: {
        ...currentDay,
        meals: updatedMeals,
      },
    }));

    stopCamera();
    setIsScannerOpen(false);
  };

  // 食事の更新（編集保存）
  const updateFoodItem = () => {
    if (!editingItem) return;

    const updatedMeals = currentDay.meals.map((meal) => {
      if (meal.mealType === editingItem.mealType) {
        return {
          ...meal,
          items: meal.items.map((item) =>
            item.id === editingItem.food.id
              ? {
                  ...editingItem.food,
                  calories: Number(editingItem.food.calories) || 0,
                  protein: Number(editingItem.food.protein) || 0,
                  fat: Number(editingItem.food.fat) || 0,
                  carbs: Number(editingItem.food.carbs) || 0,
                }
              : item,
          ),
        };
      }
      return meal;
    });

    setData((prev) => ({
      ...prev,
      [currentDate]: {
        ...currentDay,
        meals: updatedMeals,
      },
    }));

    setEditingItem(null);
  };

  // 食事の削除
  const deleteFoodItem = (mealType: MealRecord["mealType"], foodId: string) => {
    const updatedMeals = currentDay.meals
      .map((meal) => {
        if (meal.mealType === mealType) {
          return {
            ...meal,
            items: meal.items.filter((item) => item.id !== foodId),
          };
        }
        return meal;
      })
      .filter((meal) => meal.items.length > 0);

    setData((prev) => ({
      ...prev,
      [currentDate]: {
        ...currentDay,
        meals: updatedMeals,
      },
    }));

    setEditingItem(null);
  };

  // バーコード取得処理（Open Food Facts API）
  const handleBarcodeSearch = async (barcode: string) => {
    if (!barcode.trim()) return;
    setIsScanningApi(true);
    try {
      const res = await fetch(
        `https://world.openfoodfacts.org/api/v2/product/${barcode}.json?fields=product_name,nutriments`,
      );
      if (res.ok) {
        const json = await res.json();
        if (json.status === 1 && json.product) {
          const nut = json.product.nutriments || {};
          setFormFood({
            id: generateId("f"),
            name: json.product.product_name || "名称不明の食品",
            calories: Math.round(
              nut["energy-kcal_100g"] ?? nut["energy-kcal"] ?? 0,
            ),
            protein: Math.round(nut["proteins_100g"] ?? nut["proteins"] ?? 0),
            fat: Math.round(nut["fat_100g"] ?? nut["fat"] ?? 0),
            carbs: Math.round(
              nut["carbohydrates_100g"] ?? nut["carbohydrates"] ?? 0,
            ),
            barcode,
          });
          setIsScanningApi(false);
          return;
        }
      }
    } catch (e) {
      console.error(e);
    }

    setFormFood({
      id: generateId("f"),
      name: "",
      calories: 0,
      protein: 0,
      fat: 0,
      carbs: 0,
      barcode,
    });
    setIsScanningApi(false);
  };

  const progressPercent = Math.min(
    100,
    Math.round((dailyTotals.cals / TARGET_CALORIES) * 100),
  );

  return (
    <div className="max-w-md mx-auto min-h-screen bg-[#141416] text-[#E4E4E7] flex flex-col pb-28 selection:bg-orange-500/30">
      {/* 上部ヘッダー */}
      <header className="sticky top-0 z-30 bg-[#141416]/95 backdrop-blur-md px-5 py-3.5 border-b border-stone-800/60 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-full bg-orange-500/15 text-orange-400 flex items-center justify-center">
            <Utensils className="w-4 h-4" />
          </div>
          <span className="font-semibold text-sm tracking-tight text-stone-100">
            BiteLog
          </span>
        </div>

        <nav className="flex bg-stone-900 rounded-full p-0.5 border border-stone-800">
          {(["daily", "calendar", "trends"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-3 py-1 text-xs font-medium rounded-full transition-all ${
                activeTab === tab
                  ? "bg-stone-750 text-stone-100 bg-stone-800 shadow-sm"
                  : "text-stone-400 hover:text-stone-200"
              }`}
            >
              {tab === "daily"
                ? "今日"
                : tab === "calendar"
                  ? "カレンダー"
                  : "推移"}
            </button>
          ))}
        </nav>
      </header>

      {/* メインコンテンツ */}
      <main className="p-4 flex-1 space-y-4">
        {activeTab === "daily" && (
          <>
            {/* 日付切り替えバー */}
            <div className="flex items-center justify-between px-2 py-1">
              <button
                onClick={() => {
                  const d = new Date(currentDate);
                  d.setDate(d.getDate() - 1);
                  setCurrentDate(d.toISOString().split("T")[0]);
                }}
                className="p-1.5 rounded-full hover:bg-stone-850 text-stone-400 hover:text-stone-200"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <div className="text-center">
                <p className="text-sm font-semibold tracking-tight text-stone-200">
                  {currentDate === getTodayString() ? "今日" : currentDate}
                </p>
                <span className="text-[11px] text-stone-400 font-normal">
                  {currentDate}
                </span>
              </div>
              <button
                onClick={() => {
                  const d = new Date(currentDate);
                  d.setDate(d.getDate() + 1);
                  setCurrentDate(d.toISOString().split("T")[0]);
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
                  <span className="text-3xl font-bold tracking-tight text-stone-100">
                    {dailyTotals.cals}
                  </span>
                  <span className="text-xs text-stone-400 ml-1.5">
                    / {TARGET_CALORIES} kcal
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-xs">
                  <span
                    className={`w-2 h-2 rounded-full ${getDayStatus(dailyTotals.cals).dotColor}`}
                  />
                  <span className={getDayStatus(dailyTotals.cals).textColor}>
                    {getDayStatus(dailyTotals.cals).label}
                  </span>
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
                  <span className="text-[10px] text-stone-400 block mb-0.5">
                    タンパク質 (P)
                  </span>
                  <span className="text-xs font-semibold text-stone-200">
                    {dailyTotals.p}
                  </span>
                  <span className="text-[10px] text-stone-400 ml-0.5">
                    / {TARGET_PROTEIN}g
                  </span>
                </div>
                <div className="bg-stone-900/40 py-2 rounded-xl">
                  <span className="text-[10px] text-stone-400 block mb-0.5">
                    脂質 (F)
                  </span>
                  <span className="text-xs font-semibold text-stone-200">
                    {dailyTotals.f}
                  </span>
                  <span className="text-[10px] text-stone-400 ml-0.5">
                    / {TARGET_FAT}g
                  </span>
                </div>
                <div className="bg-stone-900/40 py-2 rounded-xl">
                  <span className="text-[10px] text-stone-400 block mb-0.5">
                    炭水化物 (C)
                  </span>
                  <span className="text-xs font-semibold text-stone-200">
                    {dailyTotals.c}
                  </span>
                  <span className="text-[10px] text-stone-400 ml-0.5">
                    / {TARGET_CARBS}g
                  </span>
                </div>
              </div>
            </div>

            {/* 食事区分リスト */}
            <div className="space-y-3">
              {(["breakfast", "lunch", "dinner", "snack"] as const).map(
                (type) => {
                  const labelMap = {
                    breakfast: "朝食",
                    lunch: "昼食",
                    dinner: "夕食",
                    snack: "間食",
                  };
                  const meal = currentDay.meals.find(
                    (m) => m.mealType === type,
                  );

                  return (
                    <div
                      key={type}
                      className="bg-[#1C1C1E] rounded-2xl p-4 border border-stone-800/70"
                    >
                      <div className="flex justify-between items-center mb-2.5">
                        <span className="text-xs font-semibold text-stone-300">
                          {labelMap[type]}
                        </span>
                        <button
                          onClick={() => {
                            setSelectedMealType(type);
                            setFormFood({
                              id: "",
                              name: "",
                              calories: 0,
                              protein: 0,
                              fat: 0,
                              carbs: 0,
                            });
                            setIsScannerOpen(true);
                          }}
                          className="text-[11px] text-orange-400 hover:text-orange-300 flex items-center gap-1 bg-orange-500/10 hover:bg-orange-500/15 px-2.5 py-1 rounded-full transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" /> 記録する
                        </button>
                      </div>

                      {meal && meal.items.length > 0 ? (
                        <div className="space-y-2">
                          {meal.items.map((item) => (
                            <div
                              key={item.id}
                              onClick={() =>
                                setEditingItem({
                                  mealType: type,
                                  food: { ...item },
                                })
                              }
                              className="flex justify-between items-center text-xs p-2.5 rounded-xl bg-stone-900/80 hover:bg-stone-850 cursor-pointer border border-stone-800/40 transition-colors"
                            >
                              <div className="flex-1 pr-2">
                                <p className="font-medium text-stone-200">
                                  {item.name}
                                </p>
                                <p className="text-[10px] text-stone-400 mt-0.5">
                                  P {item.protein}g · F {item.fat}g · C{" "}
                                  {item.carbs}g
                                </p>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-stone-300">
                                  {item.calories} kcal
                                </span>
                                <Edit2 className="w-3.5 h-3.5 text-stone-400" />
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-[11px] text-stone-400 py-1">
                          記録なし
                        </p>
                      )}
                    </div>
                  );
                },
              )}
            </div>
          </>
        )}

        {/* カレンダー */}
        {activeTab === "calendar" && (
          <div className="bg-[#1C1C1E] p-5 rounded-2xl border border-stone-800/80">
            <h2 className="text-xs font-semibold text-stone-300 mb-4 flex items-center gap-2">
              <CalendarIcon className="w-4 h-4 text-orange-400" />{" "}
              日別ステータス
            </h2>
            <div className="grid grid-cols-7 gap-1.5 text-center text-[10px]">
              {["日", "月", "火", "水", "木", "金", "土"].map((d, i) => (
                <div key={i} className="text-stone-400 font-medium py-1">
                  {d}
                </div>
              ))}
              {Array.from({ length: 30 }).map((_, i) => {
                const dayNum = i + 1;
                const dStr = `2026-11-${String(dayNum).padStart(2, "0")}`;
                const dayItem = data[dStr];
                const cals =
                  dayItem?.meals.reduce(
                    (acc, m) =>
                      acc +
                      m.items.reduce(
                        (s, it) => s + (Number(it.calories) || 0),
                        0,
                      ),
                    0,
                  ) || 0;
                const st = getDayStatus(cals);

                return (
                  <button
                    key={dayNum}
                    onClick={() => {
                      setCurrentDate(dStr);
                      setActiveTab("daily");
                    }}
                    className={`h-12 rounded-xl border flex flex-col items-center justify-between p-1.5 transition-all ${
                      currentDate === dStr
                        ? "border-orange-500 bg-orange-500/10"
                        : "border-stone-800/60 bg-stone-900/40 hover:bg-stone-850"
                    }`}
                  >
                    <span className="font-medium text-stone-300">{dayNum}</span>
                    <span className="text-[8px] font-mono text-stone-400">
                      {cals > 0 ? `${cals}` : "-"}
                    </span>
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${st.dotColor}`}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 推移グラフ */}
        {activeTab === "trends" && (
          <div className="bg-[#1C1C1E] p-5 rounded-2xl border border-stone-800/80 space-y-4">
            <h2 className="text-xs font-semibold text-stone-300 flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-orange-400" /> 摂取カロリー推移
            </h2>
            {Object.keys(data).length === 0 ? (
              <p className="text-xs text-stone-400 py-8 text-center">
                記録データがまだありません
              </p>
            ) : (
              <div className="h-44 flex items-end justify-between gap-2 pt-6 pb-2 border-b border-stone-800">
                {Object.keys(data)
                  .sort()
                  .map((d) => {
                    const dayItem = data[d];
                    const cals =
                      dayItem?.meals.reduce(
                        (acc, m) =>
                          acc +
                          m.items.reduce(
                            (s, it) => s + (Number(it.calories) || 0),
                            0,
                          ),
                        0,
                      ) || 0;
                    const heightPercent = Math.min(
                      100,
                      Math.round((cals / 3000) * 100),
                    );

                    return (
                      <div
                        key={d}
                        className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end"
                      >
                        <div
                          style={{ height: `${heightPercent}%` }}
                          className={`w-full max-w-[20px] rounded-t-sm transition-all ${
                            Math.abs(cals - TARGET_CALORIES) <=
                            TARGET_CALORIES * 0.1
                              ? "bg-emerald-500/80"
                              : "bg-orange-400/80"
                          }`}
                        />
                        <span className="text-[9px] text-stone-400">
                          {d.slice(8)}日
                        </span>
                      </div>
                    );
                  })}
              </div>
            )}
            <p className="text-[10px] text-stone-400 text-right">
              目標: {TARGET_CALORIES} kcal
            </p>
          </div>
        )}
      </main>

      {/* 登録モーダル（カメラ読み取り / 手動） */}
      {isScannerOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex flex-col justify-end">
          <div className="bg-[#1C1C1E] border-t border-stone-800 rounded-t-3xl p-5 space-y-4 max-w-md mx-auto w-full max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center">
              <h3 className="font-semibold text-sm text-stone-100 flex items-center gap-2">
                <Camera className="w-4 h-4 text-orange-400" /> 食事の記録
              </h3>
              <button
                onClick={() => {
                  stopCamera();
                  setIsScannerOpen(false);
                }}
                className="p-1 text-stone-400 hover:text-stone-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* カメラビュー領域 */}
            <div className="relative rounded-2xl overflow-hidden bg-stone-900 border border-stone-800 aspect-video flex items-center justify-center">
              <video
                ref={videoRef}
                playsInline
                muted
                className={`w-full h-full object-cover ${!isCameraActive ? "hidden" : ""}`}
              />

              {!isCameraActive ? (
                <button
                  type="button"
                  onClick={startCamera}
                  className="flex flex-col items-center gap-2 text-stone-400 hover:text-stone-200"
                >
                  <div className="w-12 h-12 rounded-full bg-stone-800 flex items-center justify-center text-orange-400">
                    <ScanLine className="w-6 h-6" />
                  </div>
                  <span className="text-xs font-medium">
                    カメラを起動してスキャン
                  </span>
                </button>
              ) : (
                <>
                  {/* スキャン枠ガイド */}
                  <div className="absolute inset-x-8 inset-y-6 border-2 border-dashed border-orange-400/80 rounded-xl pointer-events-none flex items-center justify-center">
                    <span className="text-[10px] bg-black/60 px-2 py-0.5 rounded text-stone-300">
                      バーコードを枠に合わせてください
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="absolute top-2 right-2 bg-stone-900/80 text-stone-300 text-[10px] px-2 py-1 rounded-md"
                  >
                    停止
                  </button>
                </>
              )}
            </div>

            {cameraError && (
              <p className="text-[11px] text-amber-400/90 leading-relaxed bg-amber-500/10 p-2.5 rounded-xl border border-amber-500/20">
                {cameraError}
              </p>
            )}

            {/* バーコード手動検索（フォールバック） */}
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="JANコード手動入力 (例: 4902720138987)"
                className="flex-1 bg-stone-900 border border-stone-800 rounded-xl px-3 py-2 text-xs text-stone-200 placeholder:text-stone-500 focus:outline-none focus:border-stone-600"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    handleBarcodeSearch((e.target as HTMLInputElement).value);
                  }
                }}
              />
              <button
                type="button"
                onClick={(e) => {
                  const input = (
                    e.currentTarget.previousSibling as HTMLInputElement
                  ).value;
                  handleBarcodeSearch(input);
                }}
                className="px-3 py-2 bg-stone-800 hover:bg-stone-750 text-stone-200 text-xs rounded-xl font-medium"
              >
                照会
              </button>
            </div>

            {isScanningApi && (
              <p className="text-xs text-stone-400 text-center py-1">
                Open Food Facts を検索中...
              </p>
            )}

            {/* 食事入力フォーム */}
            <div className="space-y-3 pt-1">
              <div>
                <label className="text-[11px] text-stone-400 block mb-1">
                  品名
                </label>
                <input
                  type="text"
                  value={formFood.name}
                  onChange={(e) =>
                    setFormFood({ ...formFood, name: e.target.value })
                  }
                  placeholder="例: サラダチキン"
                  className="w-full bg-stone-900 border border-stone-800 rounded-xl px-3 py-2 text-xs text-stone-200 focus:outline-none focus:border-stone-600"
                />
              </div>

              <div className="grid grid-cols-4 gap-2">
                <div>
                  <label className="text-[10px] text-stone-400 block mb-1">
                    kcal
                  </label>
                  <input
                    type="number"
                    value={formFood.calories || ""}
                    onChange={(e) =>
                      setFormFood({
                        ...formFood,
                        calories: Number(e.target.value),
                      })
                    }
                    className="w-full bg-stone-900 border border-stone-800 rounded-xl p-2 text-xs text-stone-200 text-center"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-stone-400 block mb-1">
                    P (g)
                  </label>
                  <input
                    type="number"
                    value={formFood.protein || ""}
                    onChange={(e) =>
                      setFormFood({
                        ...formFood,
                        protein: Number(e.target.value),
                      })
                    }
                    className="w-full bg-stone-900 border border-stone-800 rounded-xl p-2 text-xs text-stone-200 text-center"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-stone-400 block mb-1">
                    F (g)
                  </label>
                  <input
                    type="number"
                    value={formFood.fat || ""}
                    onChange={(e) =>
                      setFormFood({ ...formFood, fat: Number(e.target.value) })
                    }
                    className="w-full bg-stone-900 border border-stone-800 rounded-xl p-2 text-xs text-stone-200 text-center"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-stone-400 block mb-1">
                    C (g)
                  </label>
                  <input
                    type="number"
                    value={formFood.carbs || ""}
                    onChange={(e) =>
                      setFormFood({
                        ...formFood,
                        carbs: Number(e.target.value),
                      })
                    }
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

      {/* 編集・削除モーダル */}
      {editingItem && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex flex-col justify-end">
          <div className="bg-[#1C1C1E] border-t border-stone-800 rounded-t-3xl p-5 space-y-4 max-w-md mx-auto w-full">
            <div className="flex justify-between items-center">
              <h3 className="font-semibold text-sm text-stone-100 flex items-center gap-2">
                <Edit2 className="w-4 h-4 text-orange-400" /> 食事の編集
              </h3>
              <button
                onClick={() => setEditingItem(null)}
                className="p-1 text-stone-400 hover:text-stone-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-[11px] text-stone-400 block mb-1">
                  品名
                </label>
                <input
                  type="text"
                  value={editingItem.food.name}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      food: { ...editingItem.food, name: e.target.value },
                    })
                  }
                  className="w-full bg-stone-900 border border-stone-800 rounded-xl px-3 py-2 text-xs text-stone-200"
                />
              </div>

              <div className="grid grid-cols-4 gap-2">
                <div>
                  <label className="text-[10px] text-stone-400 block mb-1">
                    kcal
                  </label>
                  <input
                    type="number"
                    value={editingItem.food.calories}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        food: {
                          ...editingItem.food,
                          calories: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full bg-stone-900 border border-stone-800 rounded-xl p-2 text-xs text-stone-200 text-center"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-stone-400 block mb-1">
                    P (g)
                  </label>
                  <input
                    type="number"
                    value={editingItem.food.protein}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        food: {
                          ...editingItem.food,
                          protein: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full bg-stone-900 border border-stone-800 rounded-xl p-2 text-xs text-stone-200 text-center"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-stone-400 block mb-1">
                    F (g)
                  </label>
                  <input
                    type="number"
                    value={editingItem.food.fat}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        food: {
                          ...editingItem.food,
                          fat: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full bg-stone-900 border border-stone-800 rounded-xl p-2 text-xs text-stone-200 text-center"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-stone-400 block mb-1">
                    C (g)
                  </label>
                  <input
                    type="number"
                    value={editingItem.food.carbs}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        food: {
                          ...editingItem.food,
                          carbs: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full bg-stone-900 border border-stone-800 rounded-xl p-2 text-xs text-stone-200 text-center"
                  />
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() =>
                    deleteFoodItem(editingItem.mealType, editingItem.food.id)
                  }
                  className="flex-1 py-2.5 bg-stone-900 hover:bg-stone-800 border border-stone-800 text-stone-400 hover:text-red-400 font-medium rounded-xl text-xs flex items-center justify-center gap-1 transition-colors"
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
