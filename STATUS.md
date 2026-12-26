# STATUS

Cập nhật: 26/12/2026. Phần của Sơn: phiếu đo và bộ ca kiểm tra theo mức phát (Phase 1D). Chờ QA. Trạng thái từng phần của ứng dụng: `docs/status-phase-1.md` đến `docs/status-phase-4.md` trên `main`.

## Đã làm
- Phiếu đo theo mức phát, 8 trang A4: thử nhanh khoảng cách, 4 tờ tự nghe 22 lượt (P1 đến P4), điều kiện đo trong phòng, trang phiếu 10 lượt cắt làm 4, tờ tổng hợp.
- 31 ca kiểm tra, toàn bộ là dữ liệu giả lập: 8 ca mức bắt đầu, 12 ca phòng, 6 ca so với chuông thường, 5 ca đếm.
- Các ca chọn tần số, gợi ý âm và xử lý hòa của bản trước đã được thay.
- Đã nối với ứng dụng trên `main`.

## Kết quả
- Trên `main` (afeaceb): sản phẩm đạt 31/31 ca, mã thoát 0. Chạy ngày 26/12/2026.
- Kết quả này chỉ nói về phần tính toán, trên số giả lập. Chưa kiểm tra phát âm, giao diện, lưu dữ liệu hay hẹn giờ.
- Nhánh `son/ca-kiem-tra` không có code ứng dụng, nên chạy ở đây vẫn báo "chưa nối với sản phẩm", mã thoát 2.

## Lệnh chạy
- `node tests/chon-am/run.mjs` (đã thử với Node 24.20.0, không cần cài gói nào)
- Mã thoát: 0 là sản phẩm đạt hết, 1 là có ca không đạt, 2 là chưa nối đủ.

## File chính
- `docs/phieu-do.pdf`: bản để in. `docs/phieu-do.html`: bản để sửa.
- `tests/chon-am/cases.mjs`: dữ liệu các ca.
- `tests/chon-am/ket-noi.mjs`: chỗ nối hàm của sản phẩm.
- `tests/chon-am/README.md`: đầu vào, kết quả trả về, danh sách ca.

## Chưa làm
- Chưa có ca trong bộ này cho việc giữ hồ sơ cũ, chuông to dần, câu báo lý do và trường hợp bỏ trống âm lượng máy.
- Chưa có số đo thật.
- `tests/chon-am/ham-mau.mjs` chỉ dùng để kiểm tra bộ ca, không phải code sản phẩm.

## Đã chốt
- Hồ sơ lưu mức phát thật, và so các bạn trong phòng bằng mức phát thật, không bằng tên M1 đến M4 (ca R11).

## Giới hạn
- Phòng có đúng 3 bạn: con số 0 hoặc 3 vẫn cho biết mức của từng người cao hay thấp hơn mình. Chưa đổi luật.
- `docs/T-003-data-schema.md` và `sona/domain.mjs` trên `main` vẫn theo bản tần số, khác với ứng dụng đang dùng.

## AI Usage
| Công cụ | Dùng cho |
|---|---|
| Claude Code (Claude Opus 5.6) | Soạn phiếu đo, viết bộ ca kiểm tra, hàm mẫu, lệnh chạy, ghi chú và file này; thử phá từng luật để kiểm tra bộ ca |
