# STATUS

Cập nhật: 26/12/2026. Mới có phần của Sơn trong Phase 1, chưa qua QA.

## Đã làm
- Phiếu đo 5 tờ A4: điều kiện đo, ba tờ riêng cho P1, P2, P3 (15 lượt và 10 lượt kiểm tra lại), tờ tổng hợp.
- 7 ca kiểm tra luật chọn âm và 3 ca kiểm tra phần đếm. Toàn bộ là dữ liệu giả lập.
- Lệnh chạy tất cả các ca và ghi chú cách nối cho Dũng.

## Lệnh chạy
- `node tests/chon-am/run.mjs` (đã thử với Node 24.20.0, không cần cài gói nào)
- Mã thoát: 0 là sản phẩm đạt hết, 1 là có ca không đạt, 2 là chưa nối đủ.

## File chính
- `docs/phieu-do.pdf`: bản để in. `docs/phieu-do.html`: bản để sửa.
- `tests/chon-am/cases.mjs`: dữ liệu các ca.
- `tests/chon-am/ket-noi.mjs`: chỗ nối hàm của sản phẩm.
- `tests/chon-am/README.md`: đầu vào và kết quả trả về của từng hàm.

## Chưa nối, chưa làm
- Chưa nối với sản phẩm: `countHeard`, `selectTone`, `verifyTone` đang là `null`. Chưa có kết luận nào về code sản phẩm.
- `tests/chon-am/ham-mau.mjs` chỉ dùng để kiểm tra bộ ca, không phải code sản phẩm.
- Chưa có ca cho hai mức xử lý hòa cuối: độ lớn, thứ tự trong danh sách.
- Chưa có số đo thật.
- Repo chưa có `package.json`. Khi có, có thể thêm script `"test:cases": "node tests/chon-am/run.mjs"`.

## AI Usage
| Công cụ | Dùng cho |
|---|---|
| Claude Code (Claude Opus 5.6) | Soạn phiếu đo, viết bộ ca kiểm tra, hàm mẫu, lệnh chạy, ghi chú và file này; thử phá từng luật để kiểm tra bộ ca |
