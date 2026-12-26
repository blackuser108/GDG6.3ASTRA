# Trạng thái Phase 2: phòng và so mức nghe

Cập nhật 26/12/2026. Trạng thái: code xong, chờ QA.

## Đã làm

- Chủ phòng: tạo, đổi tên, mời, hủy mời, gỡ, chuyển quyền, xóa phòng khi chỉ còn mình.
- Người được mời: tham gia hoặc từ chối. Thành viên: rời phòng.
- Một hồ sơ vào được nhiều phòng và chuyển qua lại. Mọi thao tác của phòng không đụng tới hồ sơ hay báo thức.
- Công tắc chia sẻ mặc định tắt, áp dụng cho mọi phòng. Đo lại thì tự tắt.
- Hiện số bạn có mức phát thật nhỏ hơn hoặc bằng mức của mình.

## Khi nào không hiện số

Dưới 3 bạn cùng phòng, có người chưa đo, có người chưa đồng ý, khác thiết bị, khác âm lượng máy, hoặc có người không ghi âm lượng máy. Ứng dụng nói lý do, không nêu tên ai. Tên thiết bị so không phân biệt hoa thường và khoảng trắng ở hai đầu.

## Dữ liệu

- `rooms[id]`: `{ id, name, ownerId, members, pending, createdAt }`. T-003 dùng `memberships`, ở đây dùng hai danh sách `members` và `pending` như bộ ca kiểm tra.
- `users[id].share`: `true` hoặc `false`.

## Theo luật phòng của bản demo

Lấy luật, không chép code: ai được làm gì trong phòng, tên phòng tối đa 32 ký tự và không trùng, cần từ 3 bạn, chia sẻ mặc định tắt và tắt lại khi đo mới.

## Kiểm tra

- `node tests/chon-am/run.mjs`: 31/31 ca đạt, mã thoát 0.
- Mọi phòng và hồ sơ nằm trên một trình duyệt, là mô phỏng nhiều người.

## Các file chính

`src/logic/rooms.js`, `src/ui/Rooms.jsx`, `tests/phong/`. Không thêm thư viện. Công cụ AI: như `docs/status-phase-1.md`.
