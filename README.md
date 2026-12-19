# Apartment Rental Analytics trên Streamlit

Dashboard BI phân tích tin cho thuê căn hộ tại Hoa Kỳ (tháng 9–12/2019), bản giao diện thiết kế lại. Sáu trang: Tổng quan, Thị trường & vị trí, Tiện nghi & thú cưng, Phân tích thống kê, Học máy, Khám phá dữ liệu.

Ứng dụng viết bằng React + TypeScript + ECharts (thư mục `web/`). Để chạy trên Streamlit, bản build được gộp thành một file `dashboard.html` (gồm cả dữ liệu), và `app.py` chỉ hiển thị file đó.

## Deploy lên Streamlit Community Cloud

1. Vào https://share.streamlit.io và đăng nhập bằng GitHub.
2. Chọn **Create app** → **Deploy a public app from GitHub**.
3. Repository: repo này, Branch: `main`, Main file path: `app.py`. Bấm **Deploy**.

## Chạy thử local

```powershell
python -m pip install -r requirements.txt
streamlit run app.py
```

## Build lại `dashboard.html` sau khi sửa giao diện

```powershell
cd web
npm ci
npx vite build --base=./
cd ..
python scripts/build_streamlit.py web/dist dashboard.html
```

Có thể chạy riêng bản web bằng `cd web; npm ci; npm run dev` (http://127.0.0.1:5173).
