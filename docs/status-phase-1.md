# Trạng thái Phase 1 và 1C: nghe thử theo mức phát, lưu hồ sơ

Cập nhật 26/12/2026. Trạng thái: code xong, chờ QA. Bản đầu đo theo tần số, đã thay bằng đo theo mức phát vì nhóm nghe được mọi tần số ở mọi mức.

## Đã làm

- Một âm cố định 1200 Hz. Bốn mức M1 (nhỏ nhất) đến M4 (to nhất), mỗi mức 5 lượt, thêm 2 lượt im lặng, tổng 22 lượt, thứ tự ngẫu nhiên.
- Trước khi thử, người dùng kéo tới mức vừa đủ nghe. Bốn mức nằm quanh mức đó, cách đều nhau 6 dB tín hiệu.
- Thang mức phát 1–21, mỗi nấc 3 dB tín hiệu. M1 thấp nhất có thể là nấc 1, nhỏ hơn mức 1 của bản trước 24 dB.
- Mỗi lượt dài 5 giây. Âm dài 1 giây, bắt đầu ở thời điểm ngẫu nhiên trong lượt. Lượt im lặng không tạo tín hiệu nào.
- Mức bắt đầu là mức nhỏ nhất nghe từ 4/5 mà mọi mức to hơn cũng từ 4/5.
- Nhiều hồ sơ trên một laptop, có ghi rõ là mô phỏng.

| Kết quả | Ứng dụng làm gì |
|---|---|
| `ok` | Cho lưu |
| `at-min`: M1 cũng đạt | Mời giảm rồi thử lại, vẫn cho lưu M1 |
| `uneven`: không đều | Khuyên thử lại, vẫn cho lưu |
| `none`: M4 không đạt | Mời tăng rồi thử lại, không lưu, giữ hồ sơ cũ |
| `invalid`: bấm ở cả 2 lượt im lặng | Không tính, không lưu, giữ hồ sơ cũ |

## Lệnh

| Việc | Lệnh |
|---|---|
| Cài | `npm install` |
| Chạy | `npm run dev`, mở http://localhost:5173 |
| Kiểm thử | `npm test` |
| Build | `npm run build` |

## Các file chính

- `src/logic/levels.js`: xếp lượt, đếm, tìm mức bắt đầu. Chạy được bằng Node.
- `src/audio/player.js`: phát âm bằng Web Audio API.
- `src/data/store.js`: đọc, ghi dữ liệu.
- `src/App.jsx`, `src/ui/`: giao diện.
- `tests/`: kiểm thử, dùng số giả lập.

## Nối bộ ca kiểm tra

    export { countSelfTest, findStartLevel } from '../../src/logic/levels.js'

- `countSelfTest({ trials: [{ turn, level }], heardTurns })` trả về `{ counts: { M1, M2, M3, M4 }, silentHeard }`.
- `findStartLevel({ counts, silentHeard })` trả về `{ level, status }`.

## Dữ liệu được lưu thế nào

- localStorage, khóa `sona.app.v3`, phiên bản `4.0-level`. Khung ngoài theo T-003. Hồ sơ khác T-003 vì T-003 còn viết theo tần số.
- `users[id].profile`: `level`, `gain`, `counts`, `silentHeard`, `status`, `levelGains`, `device`, `systemVolume` (số hoặc `null`), `testedAt`, `toneHz`.
- `gain` là độ lớn thật của mức bắt đầu. Mỗi người có thang M1–M4 riêng nên khi so hai người phải so `gain`.
- `calibrationSessions`: thứ tự phát và các lượt đã nghe của những lần thử đã lưu.
- Dữ liệu của bản đo theo tần số: giữ tên hồ sơ, bỏ số đo và báo thức, để lại bản sao ở `sona.app.v3.ban-sao`.

## Chưa làm

- Phòng và so hồ sơ (Phase 2). Thử trong phòng, so với chuông thường (Phase 4). Chưa có nút xóa hồ sơ.

## Cần biết

- Hồ sơ gắn với địa chỉ và cổng. Đổi cổng, đổi trình duyệt thì không thấy hồ sơ cũ.
- Mức phát là độ lớn tín hiệu, không phải độ to ngoài đời. Đổi âm lượng máy, loa hoặc chỗ đặt laptop thì phải đo lại.
- Kết quả chỉ đúng cho lúc đang thức.

## Thư viện, template và AI

- Thư viện: React, React DOM, Vite, @vitejs/plugin-react, Tailwind CSS, @tailwindcss/vite. Phiên bản ghi trong `package.json`.
- Không dùng template có sẵn. Chép từ `demos/sona-profile.html` của nhóm: hình logo, CSS mặt đồng hồ, bảng màu. Bố cục cũng theo demo đó. Lấy ý tưởng, không chép code: hai lượt im lặng.
- Claude Code (Claude Opus 5.6) viết code, test và tài liệu này, rồi tự kiểm tra trong trình duyệt. Nhóm quyết định phạm vi, luật và nghiệm thu.
- Không có AI trong sản phẩm.
