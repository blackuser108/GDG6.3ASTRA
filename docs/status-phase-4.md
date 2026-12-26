# Trạng thái Phase 4: thử trong phòng

Cập nhật 26/12/2026. Trạng thái: code xong, chờ QA và chờ nhóm đo thật. Tài liệu này không có số đo thật.

## Đã làm

- Chọn người đặt chuông (phải có hồ sơ đã đo) và 1 đến 3 bạn. Bạn cùng phòng chưa cần đo.
- Bắt buộc ghi khoảng cách từng người, thiết bị, âm lượng máy và xác nhận mọi người đồng ý. Khác lúc đo hồ sơ thì cảnh báo.
- Phát 10 lượt, mỗi lượt 5 giây: 5 lượt mức đã lưu, 5 lượt chuông thường, thứ tự ngẫu nhiên. Màn hình chỉ hiện số lượt.
- Từng người nhập riêng, nộp rồi thì không sửa được. Đủ người mới hiện kết quả.
- Bảng trước và sau ghi số lượt trên mẫu số, kèm thứ tự phát để chép vào phiếu đo.
- Ba điều kiện hiện riêng từng dòng Đạt hoặc Không đạt. Hồ sơ chỉ đổi khi người dùng tự bấm tăng một mức.
- Người đặt chuông đạt nhưng các bạn không nghe ít hơn: không khuyên tăng mức, vì tăng mức không giúp gì. Khuyên dùng chuông thường hoặc đặt máy gần hơn.
- Có báo thức trong 10 phút tới thì không cho bắt đầu.

## Chuông thường

Cùng âm 1200 Hz, luôn phát ở mức trần 0,15, giữ nguyên trong mọi lần đo. Khác T-003 (sóng vuông 0,25), vì mức đó to hơn hẳn và làm phép so nghiêng về phía Sona.

## Dữ liệu

`roomTrials[]`: `trials`, `responses`, `counts`, `checks`, `passed`, `participants`, `setterId`, `distancesCm`, `device`, `systemVolume`, `level`, `savedGain`, `normalGain`, `startedAt`, `completedAt`. Lưu cả lần không đạt. Lần bị dừng hoặc bị bỏ thì không lưu.

## Giới hạn

- Tải lại trang khi chưa đủ người nhập thì mất lần thử đó.
- 5 lượt mỗi loại đủ để demo, chưa đủ để kết luận chắc chắn. Kết quả chỉ đúng cho lúc đang thức.

## Các file chính

`src/logic/room-trial.js`, `src/ui/RoomTrial.jsx`, `tests/thu-phong/`. Không thêm thư viện. Công cụ AI: như `docs/status-phase-1.md`.
