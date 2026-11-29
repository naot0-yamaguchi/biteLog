# BiteLog (バイトログ)

日常の食事と栄養バランス（カロリー・PFC）を素早く記録・可視化できる PWA（Progressive Web Apps）対応の食事管理 Web アプリケーションです。

スマホの背面カメラによる食品バーコード（JANコード）スキャンや、Open Food Facts API と連携した栄養素の自動取得、カレンダーおよび推移グラフによる達成状況の可視化に対応しています。

---

## 主な機能

* **日別食事記録・タイムライン**
  * 朝食・昼食・夕食・間食ごとにメニューと摂取栄養素（kcal / P / F / C）を記録。
  * 登録済み食事データのタップによる再編集・削除。
  * 目標値に対する達成度プログレスバーおよび PFC 各要素のリアルタイム集計。
* **バーコードスキャン & 栄養素自動取得**
  * ブラウザ標準の `BarcodeDetector` API によるカメラ即時スキャン（JAN / EAN-13 / EAN-8）。
  * Open Food Facts API による商品名・カロリー・栄養素の自動取得と手動調整。
  * カメラ未対応環境や読み取りにくい商品向けの手動 JAN コード照会機能。
* **月次カレンダー表示**
  * 日ごとの総摂取カロリーに応じたステータス色分け（適正 / 注意 / 大幅乖離 / 未記録）。
  * 日付タップによる該当日の食事記録へのクイックジャンプ。
* **摂取カロリー推移グラフ**
  * 日ごとの摂取カロリー推移と目標ラインとの差分視覚化。
* **PWA & 完全クライアント完結**
  * ホーム画面追加によるスタンドアロン起動対応。
  * 端末ローカル（`localStorage`）へのデータ永続化。

---

## 技術スタック

* **フレームワーク**: React 19 + TypeScript + Vite
* **スタイリング**: Tailwind CSS
* **アイコン**: Lucide React
* **PWA**: vite-plugin-pwa
* **外部 API**: Open Food Facts API (v2)
* **ホスティング**: Cloudflare Pages

---

## 開発環境のセットアップ

### 必要条件
* Node.js 18.0.0 以上
* npm または pnpm / yarn

### インストール手順

```bash
# リポジトリのクローン
git clone <リポジトリURL>
cd bitelog

# 依存パッケージのインストール
npm install

# ローカル開発サーバーの起動
npm run dev
```


起動後、ターミナルに表示されるローカル URL（通常は http://localhost:5173）にアクセスします。

※カメラ機能（getUserMedia / BarcodeDetector）の検証は、HTTPS 接続または localhost 環境下で行う必要があります。

## ビルド & デプロイ手順
1. プロダクションビルド

```Bash
npm run build
```
TypeScript の型チェックと Vite による静的ファイルバンドルが実行され、dist ディレクトリに成果物が生成されます。

2. Cloudflare Pages へのデプロイ (Wrangler CLI)

```Bash
# プロジェクト初回作成時（未作成の場合のみ）
npx wrangler pages project create bitelog --production-branch main

# デプロイの実行
npx wrangler pages deploy dist --project-name bitelog
```

Git リポジトリと Cloudflare Pages を直接連携させている場合は、main ブランチへ push することで自動ビルド・デプロイが実行されます。
