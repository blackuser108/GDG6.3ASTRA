# STATUS

Cập nhật: 26/12/2026. Phần của Sơn trong Phase 1B (khung V3), chưa qua QA.

## Đã làm
- Phiếu đo V3, 7 trang A4: 4 tờ tự nghe 20 lượt (P1 đến P4), điều kiện đo trong phòng, trang phiếu 10 lượt cắt làm 4, tờ tổng hợp cho 2 đến 4 người.
- 25 ca kiểm tra, toàn bộ là dữ liệu giả lập: 10 ca gợi ý theo phòng, 4 ca xử lý hòa, 6 ca so với chuông thường, 5 ca đếm.
- Bốn ca chọn âm của V1 (ca 1 đến 4) được thay bằng ca gợi ý và ca xử lý hòa.
- Ghi chú cách nối và các chỗ T-003 cần đổi cho V3.
- Đã merge `main` (a145494), không sửa file nào của `main`.

## Lệnh chạy
- `node tests/chon-am/run.mjs` (đã thử với Node 24.20.0, không cần cài gói nào)
- Mã thoát: 0 là sản phẩm đạt hết, 1 là có ca không đạt, 2 là chưa nối đủ.

## File chính
- `docs/phieu-do.pdf`: bản để in. `docs/phieu-do.html`: bản để sửa.
- `tests/chon-am/cases.mjs`: dữ liệu các ca.
- `tests/chon-am/ket-noi.mjs`: chỗ nối hàm của sản phẩm.
- `tests/chon-am/README.md`: đầu vào, kết quả trả về, ghi chú về T-003.

## Chưa nối, chưa làm
- Chưa nối với sản phẩm: `computeCounts`, `selectBestSound`, `verifyAgainstNormal`, `suggestForRoom` đang là `null`. Chưa có kết luận nào về code sản phẩm.
- `suggestForRoom` là tên đề xuất, Dũng chưa xác nhận.
- `tests/chon-am/ham-mau.mjs` chỉ dùng để kiểm tra bộ ca, không phải code sản phẩm.
- Chưa có số đo thật.

## Cần nhóm chốt
- Có thành viên thiếu hồ sơ: chỉ báo thiếu, hay vẫn gợi ý theo những người còn lại?
- Âm đang lưu mà chính người đó nghe dưới 4/5: có cảnh báo không? Luật hiện tại không gợi ý đổi nếu các bạn cùng phòng nghe âm đó ít.
- Thử trong phòng mà âm đã lưu thua chuông thường: chỉ khuyên, hay đổi báo thức sang chuông thường?

## AI Usage
| Công cụ | Dùng cho |
|---|---|
| Claude Code (Claude Opus 5.6) | Soạn phiếu đo, viết bộ ca kiểm tra, hàm mẫu, lệnh chạy, ghi chú và file này; đối chiếu T-003 với V3; thử phá từng luật để kiểm tra bộ ca |
