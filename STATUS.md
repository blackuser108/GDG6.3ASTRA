# STATUS

Cập nhật: 26/12/2026. Phần của Sơn trong Phase 1B (khung V3), chưa qua QA.

## Đã làm
- Phiếu đo V3, 7 trang A4: 4 tờ tự nghe 20 lượt (P1 đến P4), điều kiện đo trong phòng, trang phiếu 10 lượt cắt làm 4, tờ tổng hợp cho 2 đến 4 người.
- 25 ca kiểm tra, toàn bộ là dữ liệu giả lập: 10 ca gợi ý theo phòng, 4 ca xử lý hòa, 6 ca so với chuông thường, 5 ca đếm. Kiểu dữ liệu và tên hàm theo T-003 bản `3.0-profile` (nhánh `feat/t-003-data-schema`, chưa merge).
- Bốn ca chọn âm của V1 (ca 1 đến 4) được thay bằng ca gợi ý và ca xử lý hòa.
- Ghi chú cách nối và các điểm còn hở trong T-003.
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
- Chưa nối với sản phẩm: `computeUserCounts`, `selectBestSound`, `computeRoomRecommendation`, `verifyAgainstNormal`, `computeCounts` đang là `null`. Chưa có kết luận nào về code sản phẩm.
- `computeCounts` (đếm khi thử trong phòng) lấy từ T-003 bản đầu, bản mới chưa có hàm tương đương.
- `tests/chon-am/ham-mau.mjs` chỉ dùng để kiểm tra bộ ca, không phải code sản phẩm.
- Chưa có số đo thật.

## Đã chốt
- Thành viên thiếu hồ sơ: vẫn gợi ý theo những người còn lại, ghi rõ chưa tính ai (ca G8).
- Âm đang lưu mà chính chủ nghe dưới 4/5: cảnh báo, không tự đổi. Làm ở Phase 2, chưa có ca kiểm tra.
- Thử trong phòng thua chuông thường: chỉ khuyên, người dùng tự bấm đổi.

## Dũng cần xử lý trong T-003
- `roomTrials` chưa chứa được 5 lượt âm đã lưu xen 5 lượt chuông thường.
- Khóa `sona.profiles.v3` trùng với demo nhưng khác cấu trúc.
- Chưa ghi luật chỉ gợi ý khi thấp hơn âm đang lưu (ca G10).
- Kết quả gợi ý chưa có tổng của âm đang lưu để hiện "5 thay vì 6".

## AI Usage
| Công cụ | Dùng cho |
|---|---|
| Claude Code (Claude Opus 5.6) | Soạn phiếu đo, viết bộ ca kiểm tra, hàm mẫu, lệnh chạy, ghi chú và file này; đối chiếu T-003 với V3; thử phá từng luật để kiểm tra bộ ca |
