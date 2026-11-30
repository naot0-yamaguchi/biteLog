// src/presetFoods.ts

export interface FoodBaseNutrition {
  name: string;
  defaultGrams: number;
  calories: number; // 100g換算
  protein: number; // 100g換算
  fat: number; // 100g換算
  carbs: number; // 100g換算
}

export const PRESET_FOODS: Record<string, FoodBaseNutrition> = {
  // 定番食材・自炊
  "chicken-breast": {
    name: "鶏むね肉 (皮なし生)",
    defaultGrams: 100,
    calories: 108,
    protein: 23.3,
    fat: 1.5,
    carbs: 0.0,
  },
  "white-rice": {
    name: "白米ごはん (パックご飯)",
    defaultGrams: 200,
    calories: 156,
    protein: 2.5,
    fat: 0.3,
    carbs: 35.6,
  },
  egg: {
    name: "鶏卵 (全卵1個 約50g)",
    defaultGrams: 50,
    calories: 142,
    protein: 12.5,
    fat: 10.3,
    carbs: 0.3,
  },
  "whey-protein": {
    name: "ホエイプロテイン (粉末)",
    defaultGrams: 30,
    calories: 395,
    protein: 75.0,
    fat: 5.5,
    carbs: 11.5,
  },
  "tofu-momen": {
    name: "木綿豆腐",
    defaultGrams: 150,
    calories: 73,
    protein: 7.0,
    fat: 4.9,
    carbs: 1.5,
  },
  broccoli: {
    name: "ブロッコリー (茹で)",
    defaultGrams: 100,
    calories: 30,
    protein: 3.9,
    fat: 0.5,
    carbs: 4.3,
  },
  banana: {
    name: "バナナ (1本 可食部約90g)",
    defaultGrams: 90,
    calories: 93,
    protein: 1.1,
    fat: 0.2,
    carbs: 22.5,
  },

  // 主要コンビニ・加工品（JANコード）
  "4901002139045": {
    name: "サラダチキン プレーン",
    defaultGrams: 110,
    calories: 114,
    protein: 24.1,
    fat: 1.2,
    carbs: 0.0,
  },
  "4902720138987": {
    name: "パルテノ ギリシャヨーグルト",
    defaultGrams: 100,
    calories: 99,
    protein: 10.2,
    fat: 4.8,
    carbs: 3.8,
  },
  "4902105947234": {
    name: "完全メシ 欧風カレー",
    defaultGrams: 119,
    calories: 388,
    protein: 13.9,
    fat: 10.3,
    carbs: 57.3,
  },
  "4902888723544": {
    name: "inバープロテイン チョコ",
    defaultGrams: 44,
    calories: 475,
    protein: 36.4,
    fat: 23.6,
    carbs: 29.5,
  },
  "4901777018686": {
    name: "極小粒納豆 (1パック)",
    defaultGrams: 45,
    calories: 190,
    protein: 16.5,
    fat: 10.0,
    carbs: 12.0,
  },
};
