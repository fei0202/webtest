# FRC Team 10390 GOOGIRL 官方網站

台灣全女生 FRC 機器人團隊 **GOOGIRL（#10390）** 的中英雙語網站，包含團隊介紹、最新消息、獎項、聯絡表單與管理後台。

*Bilingual (Chinese/English) website and admin panel for FRC Team 10390 GOOGIRL, an all-female robotics team from Taiwan.*

![網站操作示範：瀏覽各區塊、開啟獎項列表、切換英文](docs/demo.gif)

## 功能

- 中文／英文切換、響應式版面
- 團隊、機器人、獎項、贊助商與最新消息頁面
- 聯絡表單（含欄位驗證與送出頻率限制）
- 管理後台 `/admin`：查看聯絡訊息、管理新聞與媒體、上傳圖片和影片

> 機器人、團隊成員與獎項目前只有 API，後台管理介面尚未完成；首頁的獎項內容為靜態資料。

## 技術

| 部分 | 使用技術 |
| --- | --- |
| 前端 | React 19、TypeScript、Vite、Tailwind CSS、TanStack Query |
| 後端 | Node.js、Express 4、Zod、Multer |
| 資料庫 | PostgreSQL（[Neon](https://neon.tech)）、Drizzle ORM |

## 快速開始

需要 Node.js 20.19 以上（建議 22），以及一個 Neon PostgreSQL 資料庫。

```bash
npm install
cp .env.example .env   # 接著編輯 .env，填入自己的設定
npm run db:push        # 在資料庫建立資料表
npm run dev            # http://localhost:8000
```

沒有設定資料庫也能瀏覽網站，但新聞、聯絡表單等資料 API 會回傳 503。

### 環境變數

| 變數 | 必要 | 說明 |
| --- | --- | --- |
| `DATABASE_URL` | 是 | Neon PostgreSQL 連線字串 |
| `ADMIN_PASSWORD` | 是 | 後台密碼，至少 12 個字元；沒有預設值，未設定時無法登入 |
| `SESSION_SECRET` | 建議 | 簽署登入憑證的隨機字串；未設定時，每次重啟都需要重新登入 |
| `PORT` | 否 | 伺服器連接埠，預設 `8000` |
| `TRUST_PROXY` | 否 | 部署在一層反向代理後方時設為 `1`，頻率限制才能辨識訪客 IP |

## 指令

| 指令 | 用途 |
| --- | --- |
| `npm run dev` | 啟動開發伺服器 |
| `npm run build` | 建置前後端到 `dist/` |
| `npm start` | 執行建置後的正式版本 |
| `npm run check` | TypeScript 型別檢查 |
| `npm test` | 執行登入驗證測試 |
| `npm run db:push` | 將資料表結構同步到資料庫 |

## 專案結構

```text
client/      React 前端
server/      Express API、登入驗證與檔案上傳
shared/      前後端共用的資料表與驗證規則
uploads/     使用者上傳的檔案（不納入版控）
```

`new-app/`、`functions/`、`dataconnect/` 與 `src/dataconnect-generated/` 是 Firebase 範本，網站本身沒有使用。

## 部署

網站需要能持續執行 Node.js 的主機，純靜態託管無法提供 API。

```bash
docker build -t frc-10390 .
docker run -p 3000:3000 --env-file .env -v frc-uploads:/app/uploads frc-10390
```

不使用 Docker 時，執行 `npm ci && npm run build && npm start`。上傳的檔案存在 `uploads/`，請掛載持久化儲存空間，並以 HTTPS 提供服務。

## 安全須知

- 不要提交 `.env`、資料庫備份或 `uploads/` 的內容，這些都已列入 `.gitignore`。
- 密鑰若曾經進入 Git，請立即更換；只刪除檔案並不會清除歷史紀錄。
- 聯絡訊息含有訪客個資，只有登入後台才能讀取。
