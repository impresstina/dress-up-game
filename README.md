# 換裝小遊戲

可部署到 GitHub Pages 的靜態換裝小遊戲。你只需要提供圖片，網站會顯示部件，支援自由拖曳、縮放、色調調整，並可下載穿搭好的 PNG。

## 你只要做的事：提供圖片

- **素體**：放到 `assets/base/`（放 1 張即可）
- **部件**：放到 `assets/parts/<分類>/`，例如：
  - `assets/parts/前髮/`
  - `assets/parts/後髮/`
  - `assets/parts/洋裝/`
  - `assets/parts/上衣/`
  - `assets/parts/下裝/`
  - `assets/parts/襪子/`
  - `assets/parts/鞋子/`
  - `assets/parts/飾品/`

> 部件的**檔名**會自動成為顯示名稱，例如 `紅色帽子.png` 會顯示為「紅色帽子」。

## 網站功能

- **分類部件**：依資料夾分類顯示。
- **自由拖曳**：部件可自由放置，不限固定位置。
- **縮放**：選取部件後拖曳右下角圓點。
- **刪除**：選取後按右上角 `×`、按 `Delete/Backspace`，或雙擊部件。
- **色調調整**：選取部件後可調整色相、飽和度、亮度、對比。
- **下載 PNG**：按「下載 PNG」可匯出目前舞台畫面。

## 自動更新

已包含 GitHub Action：上傳/修改 `assets/` 圖片後，會自動重新產生 `data/parts.json`。

## 本機預覽（可選）

```bash
python scripts/build_manifest.py
python -m http.server 8000
```

打開 `http://localhost:8000`。
