# Slide, pitch, video và danh sách kiểm tra · Sona V3 (`main`)

Tài liệu chuẩn bị của nhóm. Pitch 5 phút, hỏi đáp 4 phút.

Tài liệu này khớp 100% với bản **`main`** (`sona/` + `api/index.mjs` + Vercel `https://sona-v3-liard.vercel.app`).  
Chỗ ghi **[CHỜ SỐ ĐO]** lấy từ lần đo thật trong phòng. Số khảo sát đã điền, xem bảng ở mục 6. Tới giờ nộp mà chưa có số thì ghi/nói thẳng **"chưa đo"**, tuyệt đối không ước lượng.

## 1. Nội dung 6 slide

Mỗi slide một ý, chữ to, ít chữ. Phần "Người nói nhấn" không đưa lên slide.

### Slide 1. Vấn đề

- **Tiêu đề:** Một người đặt chuông, cả phòng cùng dậy
- **Chữ trên slide:**
  - Chuông to thì phiền cả phòng. Chuông nhỏ thì sợ ngủ quên.
  - 22/28 người ở ghép được hỏi bị chuông của người khác đánh thức trong 7 ngày qua
- **Hình:** đồng hồ 05:30 trong phòng tối, ba giường.
- **Người nói nhấn:** đọc đúng dạng `x/n` người trả lời. Không quy đổi thành phần trăm đại diện chung cho sinh viên.

### Slide 2. Người dùng & vì sao khác báo thức có sẵn

- **Tiêu đề:** Dậy sớm khi bạn cùng phòng ngủ tiếp
- **Chữ trên slide:**
  - Sinh viên ký túc xá, trọ ghép
  - 19/28 người từng vặn nhỏ hoặc tắt chuông vì sợ phiền bạn
  - Cách hay dùng nhất hiện nay: đặt nhiều chuông liên tiếp (17/28 người)
  - Báo thức gốc iOS/Android bắt tự đoán và không kiểm chứng chung với cả phòng
- **Hình:** so sánh ngắn 2 cột: *Tự chỉnh iOS/Android* vs *Sona V3*.
- **Người nói nhấn:** báo thức có sẵn cho phép tự vặn nhỏ và chuông to dần, nhưng không có quy trình đo 22 lượt ẩn tần số + 2 lượt im lặng chống đoán mò, không giữ hồ sơ cũ khi đo hỏng/dừng giữa chừng, và không kiểm chứng chung với bạn cùng phòng mà vẫn bảo vệ không lộ điểm từng người.

### Slide 3. Giải pháp (Sona V3)

- **Tiêu đề:** Đo một lần, dùng lại ở mọi phòng
- **Chữ trên slide:**
  1. Tự nghe thử 22 lượt ẩn tần số (`800 / 1200 / 1800 / 2400 Hz` × 5 + 2 lượt im lặng)
  2. Chỉ chọn âm đạt từ `4/5` lượt; dừng giữa chừng hoặc bấm `2/2` lượt im lặng giữ nguyên hồ sơ cũ
  3. Gợi ý theo phòng chỉ hiện khi có `≥ 3` bạn cùng phòng đều đồng ý chia sẻ — **không lộ điểm từng bạn**
- **Hình:** ảnh chụp màn hình **Hồ sơ âm** và **Báo thức của tôi** của bản `sona/`.

### Slide 4. Trước và sau (đối chứng 5 + 5 lượt)

- **Tiêu đề (chọn sau khi có số):**
  - Đạt: "Người cần dậy vẫn nghe, bạn cùng phòng nghe ít hơn"
  - Không đạt: "Lần đo này âm Sona chọn chưa tốt hơn chuông thường"
- **Bảng:**

| Số lượt nghe thấy | Trước: chuông thường | Sau: âm Sona chọn (`[CHỜ SỐ ĐO] Hz`) |
|---|---|---|
| Người đặt chuông | [CHỜ SỐ ĐO]/5 | [CHỜ SỐ ĐO]/5 |
| Tổng các bạn cùng phòng (`5 × số bạn`) | [CHỜ SỐ ĐO] | [CHỜ SỐ ĐO] |

- **Dòng nhỏ dưới bảng (bắt buộc):** Đo khi mọi người đang thức. [CHỜ SỐ ĐO] người, khoảng cách [CHỜ SỐ ĐO] cm, [CHỜ SỐ ĐO] (thiết bị, loa, âm lượng máy, giờ đo). Khác biệt loa, âm lượng và vị trí có thể làm thay đổi kết quả.
- **Hình:** hai cặp cột, trục từ 0, ghi số trên cột. Đo nhiều lần thì đưa đủ cả lần không đạt.

### Slide 5. Công nghệ, bảo mật và AI

- **Tiêu đề:** Luật xác định, đăng nhập thật, không thu mic
- **Chữ trên slide:**
  - Node.js 24 (`node:sqlite` cục bộ) · Vercel Function `api/index.mjs` + Private Vercel Blob · Vanilla JS + Web Audio API
  - Cookie thật (`HttpOnly; SameSite=Strict; Secure`), mật khẩu băm `scrypt`, 5 security headers gồm `Permissions-Policy: microphone=()`
  - Không dùng AI trong sản phẩm. Nhóm dùng AI hỗ trợ lập kế hoạch, rà soát, test và tài liệu
  - Công cụ: `Claude Code`, `Codex`, `Antigravity` *(phần từng người chờ nhóm xác nhận)*
- **Hình:** sơ đồ `Trình duyệt (public/)` → `POST /api` → `domain.mjs` → `SQLite / Private Blob`.

### Slide 6. Giới hạn và bước tiếp theo

- **Tiêu đề:** Đã kiểm khi thức, chưa thử khi ngủ
- **Chữ trên slide:**
  - Chỉ đo khi đang thức; bản web phải giữ tab mở và máy thức (không dùng làm báo thức duy nhất)
  - Ngưỡng `≥ 3` bạn chỉ giảm suy đoán vô tình (không chống tài khoản giả có chủ đích trên web mở)
  - Khác thiết bị/loa/âm lượng khiến gợi ý đa máy chỉ mang tính tham khảo
  - Tiếp theo: đo đối chứng, khảo sát rộng hơn một lớp, thử qua đêm có báo thức dự phòng, app điện thoại gốc (OS-level alarm)
- **Hình:** không cần.

## 2. Pitch 5 phút

Người nói chính và người bấm máy: [NHÓM TỰ ĐIỀN]. Demo dài 2 phút 30 giây.

| Thời gian | Slide | Nói |
|---|---|---|
| 0:00–0:35 | 1 | "Bạn ở ghép, mai cần dậy sớm hơn cả phòng. Chuông to thì phiền mọi người, chuông nhỏ thì sợ ngủ quên. Nhóm hỏi 28 bạn ở ghép trong một lớp, 22 bạn bị chuông người khác đánh thức trong 7 ngày qua." |
| 0:35–1:00 | 2 | "Tự vặn nhỏ và bật chuông to dần của điện thoại vẫn bắt bạn tự đoán, không có lượt im lặng chống đoán mò và không có bước kiểm chứng chung với cả phòng mà vẫn giữ riêng tư." |
| 1:00–3:30 | Ứng dụng | **Demo trực tiếp** trên `https://sona-v3-liard.vercel.app` (hoặc cục bộ `http://127.0.0.1:4317`) |
| 3:30–4:10 | 4 | "Khi thức, người đặt chuông nghe [CHỜ SỐ ĐO]/5 lượt ở âm Sona chọn, so với [CHỜ SỐ ĐO]/5 ở chuông thường. Các bạn cùng phòng nghe [CHỜ SỐ ĐO] lượt, so với [CHỜ SỐ ĐO]. Kết quả này chỉ phản ánh khi đang thức trong đúng điều kiện loa và khoảng cách đã ghi." |
| 4:10–4:35 | 5 | "Mọi luật tính bằng JavaScript thuần, không có AI trong sản phẩm. Hệ thống dùng đăng nhập cookie thật, chặn mic bằng `Permissions-Policy: microphone=()`, và chỉ xuất 3 file tĩnh trong `public/`. Nhóm dùng Claude Code, Codex và Antigravity để hỗ trợ phát triển và kiểm tra." |
| 4:35–5:00 | 6 | "Nhóm nói thẳng các giới hạn: mới kiểm khi thức, ngưỡng 3 bạn không chống tài khoản giả trên web mở, và web cần giữ tab mở. Bước tiếp theo là đo đối chứng, khảo sát rộng hơn và thử qua đêm có báo thức dự phòng. Cảm ơn mọi người." |

### Kịch bản Demo 2 phút 30 giây

Chuẩn bị sẵn **4 tài khoản demo** đã đăng ký trước (mật khẩu `≥ 12` ký tự, đặt riêng cho demo, **không dùng mật khẩu cá nhân**):
- Tài khoản chủ phòng (đã đo 22 lượt, đã chia sẻ, đã tạo phòng có đủ 4 người).
- 3 tài khoản bạn cùng phòng (đã đo 22 lượt, đã bật chia sẻ).

| Thời gian | Bấm | Nói |
|---|---|---|
| 1:00–1:10 | Màn đăng nhập → đăng nhập tài khoản demo | "Bản này dùng đăng nhập cookie thật (`HttpOnly`, `SameSite=Strict`), mật khẩu băm `scrypt`, không phải tài khoản giả trên một tab." |
| 1:10–1:45 | **Hồ sơ âm** → **Đo lại** → **Bắt đầu đo** → nghe 3–4 lượt ẩn tần số → **Dừng ngay** | "Đo 22 lượt ngẫu nhiên gồm 4 tần số `800 / 1200 / 1800 / 2400 Hz` × 5 và 2 lượt im lặng ẩn. Dừng giữa chừng hoặc bấm 2/2 im lặng thì hồ sơ cũ vẫn được giữ nguyên." |
| 1:45–2:10 | Màn **Báo thức** (cột phải: **Gợi ý theo phòng**) | "Phòng có đủ 3 bạn cùng phòng đồng ý chia sẻ nên Sona gợi ý tần số ít bị nghe hơn mà **không hiện điểm chi tiết của từng bạn**. Nếu người dùng muốn thử 1 lần thì bấm **Dùng lần này**; rời phòng hay thêm người không tự đổi âm mặc định." |
| 2:10–2:35 | **Thử loa** (xung 0,5 giây) → tích **Bật âm lần này** → **Thử sau 5 giây** | "Mặc định chỉ báo bằng hình ảnh. Muốn phát tiếng phải thử loa trước rồi tự tích bật âm cho riêng lần hẹn đó. Nếu đang hẹn thì hệ thống chặn đo lại và chặn xóa hồ sơ." |
| 2:35–2:55 | Chờ reo → bấm **Đã nghe** | "Bấm một thao tác là dừng tức thì; nếu không bấm thì tự dừng sau 60 giây. Trên web luôn nhắc đặt thêm báo thức dự phòng." |
| 2:55–3:30 | Màn **Phòng** (chỉ nhanh **Thử trong phòng**) | "Bạn cùng phòng chỉ thấy nút Nghe thấy / Không nghe thấy — không thấy tần số `Hz` đang phát để tránh đoán theo số." |

**Nếu thiếu giờ:** bỏ phần **Đo lại** trực tiếp, giữ nguyên **Gợi ý theo phòng**, **Thử loa → Hẹn 5 giây → Đã nghe**, và slide **Trước / Sau**.

**Nếu loa không kêu:** kiểm tra nút **Thử loa**; nếu vẫn im thì nói *"Đầu ra loa phòng đang gặp vấn đề, nhóm chuyển sang video dự phòng"* và mở video. Không sửa máy trên sân khấu.

**Không được nói:**
- "Bạn cùng phòng sẽ không bị đánh thức"
- "Đo thính lực" / chẩn đoán y tế
- Số dB ngoài đời
- "Giảm X% tiếng ồn"
- "Ẩn danh tuyệt đối" hoặc "chống giả mạo hoàn toàn"
- Không mở `/demos/sona-profile.html` trên Vercel live (đường dẫn này bị chặn bởi `outputDirectory: "public"`).

## 3. Video dự phòng (1 phút 30 giây)

Lưu ở kênh nội bộ của nhóm (USB / máy trình chiếu), **không đẩy video chứa người thật lên GitHub công khai**.

| Thời gian | Hình | Lời |
|---|---|---|
| 0:00–0:10 | Slide 1 | "Ở ghép mà phải dậy sớm: chuông to thì phiền cả phòng, chuông nhỏ thì sợ ngủ quên." |
| 0:10–0:35 | Đăng nhập → **Hồ sơ âm** → chạy vài lượt đo 22 lượt → bấm **Dừng ngay** | "Sona phát 22 lượt ẩn tần số kèm 2 lượt im lặng. Dừng giữa chừng vẫn giữ hồ sơ cũ." |
| 0:35–0:50 | **Gợi ý theo phòng** (4 người, 3 bạn đồng ý chia sẻ) | "Chỉ gợi ý khi có từ 3 bạn đồng ý chia sẻ, không lộ điểm từng bạn." |
| 0:50–1:10 | **Thử loa** → tích **Bật âm lần này** → **Thử sau 5 giây** → **Đã nghe** | "Mặc định chỉ hiện hình ảnh; thử loa xong mới bật được âm, bấm một chạm là dừng." |
| 1:10–1:22 | Slide 4 | "Khi thức, người đặt chuông nghe [CHỜ SỐ ĐO]/5, các bạn cùng phòng nghe [CHỜ SỐ ĐO] lượt, so với [CHỜ SỐ ĐO] ở chuông thường." |
| 1:22–1:30 | Slide 6 | "Nhóm chưa thử khi ngủ. Bước tiếp theo là đo thật và thử qua đêm có báo thức dự phòng." |

## 4. Checklist trước khi cắm HDMI & tài khoản demo

**Trước 30 phút**
- [ ] Xác nhận bản nào đang demo:
  - Production Vercel: `https://sona-v3-liard.vercel.app` *(lưu ý kiểm tra xem các commit hardening Phase 1 đã được push/re-deploy chưa!)*
  - Dự phòng cục bộ: `node sona/server.mjs` → `http://127.0.0.1:4317` (không cần mạng, không cần `npm install`).
- [ ] Chuẩn bị sẵn **4 tài khoản demo** (tên `a-z0-9_`, 3–24 ký tự; mật khẩu demo riêng `12–128` ký tự), ghi sẵn trên giấy riêng để không gõ nhầm *(tuyệt đối không commit mật khẩu lên repo)*.
- [ ] Kiểm tra trước phòng 4 người đã đủ 3 bạn bật chia sẻ để hiện `suggest` (`Hz`), không lộ điểm.
- [ ] Xác nhận **không có báo thức đang hoạt động** trên tài khoản chính (đang hẹn sẽ khóa nút đo lại và khóa đăng xuất trên phiên đó).
- [ ] Mở sẵn **một** tab Sona duy nhất; tắt thông báo hệ thống, cắm sạc, tắt chế độ ngủ màn hình.
- [ ] Slide PDF và video dự phòng 1–2 phút đã chép sẵn trên máy, mở được khi mất mạng.

**Ngay sau khi cắm HDMI**
- [ ] Kiểm tra thiết bị đầu ra âm thanh của Windows/macOS (HDMI hay tự chuyển sang loa máy chiếu). Chọn lại đúng loa sẽ demo.
- [ ] Đặt âm lượng hệ thống đúng mức đã thử: [CHỜ SỐ ĐO]%.
- [ ] Bấm **Thử loa** (0,5 giây) một lần và nghe xác nhận trước khi bắt đầu pitch.
- [ ] Phóng to chữ trình duyệt (`Ctrl` + `+`) nếu ngồi xa khó đọc.

**Tình huống nhanh**
- Lỡ tải lại trang khi đang hẹn: âm thanh tắt theo thiết kế an toàn — hủy hẹn và hẹn lại nếu muốn có tiếng.
- Thấy thông báo `429 Hãy thử lại sau một phút`: rate-limit bảo vệ đang hoạt động (`auth` 8 lượt/user/phút, 30 lượt/IP/phút; `measure` 6 lượt/user/phút). Chờ hết phút rồi thao tác lại.
- Rớt mạng hoặc Vercel chậm: chuyển sang tab cục bộ `http://127.0.0.1:4317` (khởi chạy trước đó) hoặc mở video dự phòng.

## 5. Ô cần điền trước khi nộp

| Ô | Lấy từ đâu |
|---|---|
| Số người trả lời & kết quả khảo sát | Đã điền, xem mục 6 |
| Số lượt đối chứng trước/sau, số người, loa, khoảng cách, âm lượng máy | Phiếu đo thực tế `docs/qa/phieu-do-22-luot.html` (hiện `CHƯA ĐO`) |
| Đóng góp từng thành viên với Claude Code, Codex, Antigravity | Từng người tự khai và đồng bộ `README.md` + `STATUS.md` |
| Phân vai người nói, người bấm máy, người trả lời Q&A | Nhóm thống nhất |
| Link / xác nhận re-deploy Phase 1 trên Vercel | Sau khi push & deploy |

## 6. Số liệu khảo sát

Lớp IT1, ngày 26/12/2026, trả lời ẩn danh. 37 người trả lời, trong đó **28 người ở ghép**. Mọi số dưới đây tính trên 28 người này. Đây là một lớp, không đại diện cho sinh viên nói chung.

| Câu hỏi | Kết quả |
|---|---|
| Bị chuông của người khác đánh thức trong 7 ngày qua | 0 lần: 6. 1–2 lần: 10. 3–5 lần: 8. Trên 5 lần: 4. **Từ 1 lần trở lên: 22/28** |
| Từng vặn nhỏ hoặc tắt chuông vì sợ phiền bạn cùng phòng | **Rồi: 19/28.** Chưa: 9/28 |
| Cách đang xử lý (chọn nhiều) | Đặt nhiều chuông 17, để máy sát người 12, đồng hồ hoặc điện thoại rung 8, nút bịt tai hoặc tai nghe 7, không làm gì 5, hỏi giờ dậy của nhau 4, khác 1 |
