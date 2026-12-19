# 立法院預算案看板

給一般民眾的立法院預算科普網站：預算案進度看板、8個委員會與113位委員、圖表、政黨脈絡、科普教室、民眾參與管道、關注訂閱。

## 架構
- Cloudflare Pages：`public/` 靜態站 + `functions/api/` Pages Functions
- Cloudflare KV（binding `SUBS`）：關注訂閱、官方狀態快取
- Cron Worker（`worker/cron.js`）：每日 05:48（台北）抓立法院開放資料 dataset 20 更新官方狀態、dataset 46＋42 更新委員會排審（dataset 46 無委員會/日期欄位，排審日期取自 dataset 42 會議資訊）；失敗保留舊資料並記錄 attemptedAt
- CI/CD：push `main` 觸發 GitHub Actions（`.github/workflows/deploy.yml`）以 wrangler 部署 Pages 與 cron worker
  - 需要在 repo Settings → Secrets 設定 `CLOUDFLARE_API_TOKEN`（Pages/Workers/KV 編輯權限）與 `CLOUDFLARE_ACCOUNT_ID`
  - 或改用 Cloudflare Pages Git 整合（dashboard 連結 repo 後自動部署）

## 資料與口徑
- 內容查證基準日 2026-12-19；來源：立法院開放資料、議事系統委員名單、主計總處、中央社等公開報導
- 公督盟評鑑為民間評鑑層，與官方事實分開標示
- 查不到的欄位標「待查」

## 本機預覽
`npx wrangler pages dev public`
